import { copyFile, mkdir, readdir, readFile, stat, writeFile, lstat, rm } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { ErreurGit, git, gitOk, HorsLigne } from './commandes.ts'
import type { Personne } from './config.ts'
import type { Commentaire } from './discussion.ts'
import type { Occupations } from './file.ts'
import { Equipe, lireCommentaire, lireLivraison, lireOccupation, lireRelecture, lireTacheFiche, type Livraison, type Relecture } from './format.ts'
import { base, changerReglages, dossierCoffre, lireReglages } from './reglages.ts'
import type { Fiche } from './taches.ts'
import { tr } from './langue.ts'

export type Document = { nom: string; texte: string }
export type Contenu = { equipe: Equipe; taches: Fiche[]; discussion: Commentaire[]; echanges: Record<number, Commentaire[]>; documents: Document[]; occupations: Occupations; livraisons: Record<number, Livraison>; relectures: Record<number, Relecture> }
/** Un fichier à `null` est supprimé. Git garde ses anciennes versions. */
export type Ecriture<T> = { valeur: T; fichiers: Record<string, string | null> }
export class Refus extends Error {}

type Memoire = {
  chaine: Promise<unknown>; version: number; lu?: { version: number; contenu: Contenu }
  fichiers: Map<string, { cle: string; texte: string }>
  synchro: number; erreur: string | null; alerte?: string; usage: number; essai: number; croise?: number; minuterie?: NodeJS.Timeout
}
// Une seule mémoire pour tout le programme, même si le site est découpé en plusieurs morceaux.
const g = globalThis as { __coffre?: Memoire }
export const memoire = (): Memoire => (g.__coffre ??= { chaine: Promise.resolve(), version: Date.now(), fichiers: new Map(), synchro: 0, erreur: null, usage: 0, essai: 0 })
export const oublier = () => { const m = memoire(); m.version++; m.lu = undefined; m.fichiers.clear(); m.synchro = 0; m.erreur = null }

/** Une seule opération à la fois sur le dossier. */
export function verrou<T>(f: () => Promise<T>): Promise<T> {
  const m = memoire()
  const p = m.chaine.then(f)
  m.chaine = p.catch(() => {})
  return p
}

const NOM_REFUSE = /[<>:"|?*\\\u0000-\u001f]|[. ](\/|$)|(^|\/)(con|prn|aux|nul|com\d|lpt\d)(\.|\/|$)/i
const TROP_GROS = 5e6, LISIBLE = 300_000

// Seuls ces fichiers circulent entre les ordinateurs. Un dossier de réglages (.obsidian, .claude…) venu d'une autre
// personne pourrait lancer un programme, et le nôtre pourrait contenir une clé.
const RACINE = ['equipe.json', 'LISEZ-MOI.md', '.gitignore']
const TYPES_REFUSES = ['pem', 'key', 'tmp', 'ini', 'inf', 'lnk', 'url', 'scf', 'library-ms', 'search-ms', 'searchconnector-ms', 'appref-ms', 'theme', 'exe', 'com', 'scr', 'pif', 'cpl', 'msi', 'msix', 'bat', 'cmd', 'ps1', 'vbs', 'vbe', 'jse', 'wsf', 'wsh', 'hta', 'chm', 'jar', 'reg']
const TYPE_REFUSE = new RegExp(`\\.(${TYPES_REFUSES.join('|')})$`, 'i')
export const partage = (f: string) => RACINE.includes(f) || (/^(taches|discussion|documents)\//.test(f) && !/\/\.|~\d[^/]*\//.test(f) && !TYPE_REFUSE.test(f))
const MOTIFS = ['/equipe.json', '/LISEZ-MOI.md', '/taches/', '/discussion/', '/documents/', '!.*', '!*~[0-9]*/', ...TYPES_REFUSES.map((t) => `!*.${t.replace(/[a-z]/g, (l) => `[${l}${l.toUpperCase()}]`)}`), '/.gitignore', ''].join('\n')
// Sans cela, un fichier .gitattributes reçu pourrait lancer un filtre, comme Git LFS, vers un serveur choisi par quelqu'un d'autre.
const ATTRIBUTS = '* !filter !text !crlf !eol !ident !working-tree-encoding !merge !diff !whitespace\n'

/** Pose les protections du dossier. À appeler avant le premier fichier écrit par Git. */
export async function proteger(d: string) {
  const info = join(d, '.git', 'info'), motifs = join(info, 'sparse-checkout')
  await mkdir(info, { recursive: true })
  await writeFile(join(info, 'attributes'), ATTRIBUTS)
  if (await readFile(motifs, 'utf8').catch(() => '') === MOTIFS) return
  // Un ancien coffre peut contenir d'autres fichiers : une copie reste à côté avant que Git les retire du dossier.
  for (const f of (await git(d, ['ls-files', '-z'])).out.split('\0').filter((f) => f && !partage(f) && !NOM_REFUSE.test(f))) {
    if (!(await lstat(join(d, f)).catch(() => null))?.isFile()) continue
    const copie = join(base(), 'hors-partage', f)
    await mkdir(dirname(copie), { recursive: true })
    await copyFile(join(d, f), copie)
  }
  await writeFile(motifs, MOTIFS)
  if (!(await git(d, ['rev-parse', '--verify', '--quiet', 'HEAD'])).code) await git(d, ['read-tree', '-m', '-u', 'HEAD'])
}
/** Un Git interrompu laisse un verrou qui bloquerait toutes les écritures. Ici, aucune opération ne dure plus d'une minute. */
async function deverrouiller(d: string) {
  const v = join(d, '.git', 'index.lock'), s = await stat(v).catch(() => null)
  if (s && Date.now() - s.mtimeMs > 120_000) await rm(v, { force: true })
}
async function lireTexte(chemin: string) {
  const s = await lstat(chemin).catch(() => null)
  if (!s?.isFile() || s.size > LISIBLE) return null
  const m = memoire().fichiers, cle = `${s.mtimeMs}:${s.size}`, deja = m.get(chemin)
  if (deja?.cle === cle) return deja.texte
  const texte = await readFile(chemin, 'utf8')
  m.set(chemin, { cle, texte })
  return texte
}
const noms = (d: string) => readdir(d).catch(() => [] as string[])
async function lireDossier<T>(d: string, lire: (n: number, texte: string) => T | null) {
  const l = await Promise.all((await noms(d)).flatMap((f) => { const m = /^([1-9]\d{0,15})\.md$/.exec(f); return m ? [Number(m[1])] : [] }).sort((a, b) => a - b)
    .map(async (n) => { const t = await lireTexte(join(d, `${n}.md`)); if (t === null) return null; try { return lire(n, t) } catch { return null } }))
  return l.filter((x) => x !== null) as T[]
}

export async function lireEquipe(d = dossierCoffre()) {
  const t = await lireTexte(join(d, 'equipe.json'))
  if (!t) throw new Refus(tr('Le fichier equipe.json du coffre est introuvable.'))
  try { return Equipe.parse(JSON.parse(t)) } catch { throw new Refus(tr('Le fichier equipe.json du coffre est abîmé.')) }
}
/** Le dépôt du code, sa branche et la personne qui dirige sont retenus sur cet ordinateur : un fichier reçu ne peut pas les changer. */
function fixer(e: Equipe): Equipe {
  const m = memoire(), { projet } = lireReglages(), lu = { code: e.code, branche: e.branche, createur: e.createur }
  m.alerte = undefined
  if (!projet) return e
  if (!projet.fixe) { changerReglages({ projet: { ...projet, fixe: lu } }); return e }
  if (JSON.stringify(projet.fixe) !== JSON.stringify(lu)) m.alerte = projet.fixe.code
    ? tr('Quelqu’un a changé les réglages du projet sans passer par le site. Ce programme garde les vôtres : dépôt {0}, branche {1}.', projet.fixe.code, projet.fixe.branche)
    : tr('Quelqu’un a changé les réglages du projet sans passer par le site. Ce programme garde les vôtres.')
  return { ...e, ...projet.fixe }
}
async function charger(): Promise<Contenu> {
  const m = memoire()
  if (m.lu?.version === m.version) return m.lu.contenu
  const version = m.version, d = dossierCoffre()
  const [equipe, taches, discussion, docs] = await Promise.all([
    lireEquipe(), lireDossier(join(d, 'taches'), lireTacheFiche), lireDossier(join(d, 'discussion'), lireCommentaire), noms(join(d, 'documents'))])
  const echanges = Object.fromEntries(await Promise.all(taches.map(async (t) => [t.numero, await lireDossier(join(d, 'taches', String(t.numero)), lireCommentaire)])))
  const occupations: Occupations = Object.fromEntries((await Promise.all(taches.filter((t) => t.etat === 'ouverte').map(async (t) => {
    const texte = await lireTexte(join(d, 'taches', String(t.numero), 'fichiers.json'))
    return texte === null ? null : [t.numero, lireOccupation(texte)] as const
  }))).filter((x) => x !== null))
  const annexes = async <T>(nom: string, forme: (t: string | null) => T | undefined): Promise<Record<number, T>> => Object.fromEntries((await Promise.all(taches.map(async (t) =>
    [t.numero, forme(await lireTexte(join(d, 'taches', String(t.numero), nom)))] as const))).filter((x): x is readonly [number, T & {}] => x[1] !== undefined))
  const [livraisons, relectures] = await Promise.all([annexes('livraison.json', lireLivraison), annexes('relecture.json', lireRelecture)])
  const documents = (await Promise.all(docs.filter((n) => n.endsWith('.md')).sort().map(async (nom) => ({ nom, texte: await lireTexte(join(d, 'documents', nom)) }))))
    .filter((x): x is Document => x.texte !== null)
  const contenu = { equipe: fixer(equipe), taches, discussion, echanges, documents, occupations, livraisons, relectures }
  m.lu = { version, contenu }
  return contenu
}
/** Contenu du coffre sur cet ordinateur, à jour de la dernière synchronisation. */
export function lire() {
  const m = memoire()
  m.usage = Date.now()
  demarrer()
  return m.lu?.version === m.version ? Promise.resolve(m.lu.contenu) : verrou(charger)
}

const auteur = (p: Personne) => ['-c', `user.name=${p.login}`, '-c', `user.email=${p.id}+${p.login}@users.noreply.github.com`]
const moi = () => { const p = lireReglages().moi; if (!p) throw new Refus(tr('Compte GitHub inconnu.')); return p }
const distant = () => !!lireReglages().projet?.depot
export const enregistrer = (d: string, p: Personne, message: string) => gitOk(d, [...auteur(p), 'commit', '--quiet', '--no-verify', '-m', message])
const tete = async (ref = 'HEAD') => (await git(dossierCoffre(), ['rev-parse', '--verify', '--quiet', ref])).out.trim()

/** Garde ce que la personne a changé à la main dans le dossier, par exemple avec Obsidian. */
async function capturer() {
  const d = dossierCoffre()
  let etat = (await gitOk(d, ['status', '--porcelain', '-z', '--untracked-files=all', '--no-renames'])).split('\0').filter(Boolean).map((l) => l.slice(3))
  // La liste des membres ne se modifie que depuis le site.
  if (etat.includes('equipe.json')) { await git(d, ['checkout', '--quiet', 'HEAD', '--', 'equipe.json']); etat = etat.filter((f) => f !== 'equipe.json') }
  if (!etat.length) return
  const gros: string[] = []
  // Un nom refusé par Windows bloquerait la synchronisation des autres. Les dossiers de réglages sont laissés de côté sans le dire.
  for (const f of etat) if (!partage(f)) { if (!/(^|\/)\./.test(f)) gros.push(f) } else if (NOM_REFUSE.test(f) || ((await stat(join(d, f)).catch(() => null))?.size ?? 0) > TROP_GROS) gros.push(f)
  const garder = etat.filter((f) => partage(f) && !gros.includes(f))
  if (gros.length) memoire().erreur = tr('Fichier non partagé, car hors du dossier documents, trop lourd, mal nommé ou d’un type refusé : {0}', gros[0])
  if (!garder.length) return
  await gitOk(d, ['add', '-A', '-f', '--pathspec-from-file=-', '--pathspec-file-nul'], garder.map((f) => `:(literal)${f}`).join('\0'))
  if ((await git(d, ['diff', '--cached', '--quiet'])).code) { await enregistrer(d, moi(), 'Modifie des fichiers du dossier'); memoire().version++ }
}

async function preparerDossier() {
  await deverrouiller(dossierCoffre())
  await proteger(dossierCoffre())
  await capturer()
}
/** Récupère le travail des autres et le réunit au nôtre. En cas de conflit, notre version est gardée à part. */
async function integrer() {
  const m = memoire(), d = dossierCoffre()
  m.erreur = null
  await preparerDossier()
  if (!distant()) { m.synchro = Date.now(); return }
  await gitOk(d, ['fetch', '--quiet', '--no-tags', 'origin', '+refs/heads/main:refs/remotes/origin/main', '+refs/activite/*:refs/activite/*'])
  const [ici, la] = await Promise.all([tete(), tete('refs/remotes/origin/main')])
  if (ici !== la) {
    if (!(await git(d, ['merge-base', '--is-ancestor', ici, la])).code) await gitOk(d, ['merge', '--quiet', '--ff-only', la])
    else if ((await git(d, ['merge-base', '--is-ancestor', la, ici])).code && (await git(d, [...auteur(moi()), 'rebase', '--quiet', la])).code) {
      await git(d, ['rebase', '--abort'])
      await garderACote(la)
    }
    m.version++
    if (await tete() !== la) await pousser()
  }
  m.synchro = Date.now()
}
async function garderACote(la: string) {
  const d = dossierCoffre(), depart = (await gitOk(d, ['merge-base', 'HEAD', la])).trim()
  const mien = await tete()
  const changes = (await gitOk(d, ['diff', '--name-only', '--no-renames', '--diff-filter=AM', '-z', depart, mien])).split('\0').filter((f) => f && partage(f))
  const copies: [string, string][] = []
  for (const f of changes) {
    const [a, b] = [await git(d, ['show', `${mien}:${f}`]), await git(d, ['show', `${la}:${f}`])]
    if (a.out !== b.out) copies.push([join(dirname(f), `${basename(f, extname(f))} (copie de ${moi().login} ${mien.slice(0, 7)})${extname(f)}`), a.out])
  }
  await gitOk(d, ['update-ref', `refs/sauvegardes/${mien}`, mien])
  await gitOk(d, ['reset', '--quiet', '--hard', la])
  for (const [f, texte] of copies) await deposer(f, texte)
  await capturer()
}
const pousser = () => gitOk(dossierCoffre(), ['push', '--quiet', 'origin', 'HEAD:refs/heads/main'])
async function deposer(chemin: string, texte: string) {
  const f = join(dossierCoffre(), chemin)
  await mkdir(dirname(f), { recursive: true })
  await writeFile(f, texte)
}

const RECENT = 10_000
const DEPASSE = /\[rejected\]|fetch first|non-fast-forward|cannot lock ref|failed to update ref|incorrect old value/i
/**
 * Écrit dans le coffre comme une seule opération : dernière version, décision, envoi.
 * Si quelqu'un a écrit entre-temps, `decider` est rappelé sur la nouvelle version. Une tâche ne peut donc pas être prise deux fois.
 * Juste après une synchronisation, on écrit sans redemander la dernière version : GitHub refuse l'envoi si elle a changé.
 * Un refus, ou une décision qui n'envoie rien, est toujours revérifié sur la dernière version.
 */
export function ecrire<T>(message: string, decider: (c: Contenu) => Ecriture<T>): Promise<T> {
  memoire().usage = Date.now()
  return verrou(async () => {
    const m = memoire(), d = dossierCoffre()
    let rapide = distant() && !m.erreur && Date.now() - m.synchro < RECENT
      // Quelqu'un vient d'écrire en même temps : demander d'abord la dernière version évite un envoi refusé.
      && Date.now() - (m.croise ?? 0) > 60_000
    for (let essai = 0; essai < 8; essai++) {
      try { await (rapide ? preparerDossier() : integrer()) } catch (e) { if (e instanceof ErreurGit && DEPASSE.test(e.message)) continue; m.erreur = expliquer(e); throw e }
      const avant = await tete()
      const contenu = await charger()
      let decision: Ecriture<T>
      try { decision = decider(contenu) } catch (e) { if (!rapide) throw e; rapide = false; continue }
      const { valeur } = decision
      // La personne qui dirige le projet remet les bons réglages en écrivant.
      const fichiers = m.alerte && contenu.equipe.createur === moi().id ? { 'equipe.json': `${JSON.stringify(contenu.equipe, null, 2)}\n`, ...decision.fichiers } : decision.fichiers
      try {
        for (const [f, t] of Object.entries(fichiers)) await (t === null ? rm(join(d, f), { force: true }) : deposer(f, t))
        await gitOk(d, ['add', '-f', '--', ...Object.keys(fichiers)])
        if ((await git(d, ['diff', '--cached', '--quiet'])).code) {
          await enregistrer(d, moi(), message)
          if (distant()) await pousser()
        } else if (rapide) { rapide = false; continue }
        m.version++
        m.synchro = Date.now()
        return valeur
      } catch (e) {
        await git(d, ['reset', '--quiet', '--hard', avant])
        for (const f of Object.keys(fichiers)) if ((await git(d, ['cat-file', '-e', `${avant}:${f}`])).code) await rm(join(d, f), { force: true })
        m.version++
        const direct = rapide
        rapide = false
        if (!(e instanceof ErreurGit && DEPASSE.test(e.message))) throw e
        m.croise = Date.now()
        if (!direct) await new Promise((r) => setTimeout(r, 80 + Math.random() * 250 * (essai + 1)))
      }
    }
    throw new Refus(tr('Beaucoup de personnes écrivent en même temps. Réessayez dans un instant.'))
  })
}
export function expliquer(e: unknown) {
  if (e instanceof HorsLigne) return tr('GitHub est injoignable. Vous voyez la dernière version reçue.')
  const nom = e instanceof ErreurGit && /invalid path '(.{1,200})'/.exec(e.message)?.[1]
  return nom ? tr('Le fichier « {0} » a un nom que cet ordinateur refuse. Supprimez-le sur GitHub, dans le dépôt du projet.', nom) : tr('La synchronisation a échoué. Nouvel essai en cours.')
}

export const synchroniser = () => verrou(integrer).catch((e) => { memoire().erreur = expliquer(e) })

/** Après une pause, Claude lisait une copie ancienne : elle est d'abord mise à jour, sans attendre trop longtemps GitHub. */
export async function rafraichir(patience = 6000) {
  const m = memoire()
  if (!distant() || Date.now() - Math.max(m.synchro, m.essai) < 15_000) return
  m.essai = Date.now()
  let fin: NodeJS.Timeout | undefined
  await Promise.race([synchroniser(), new Promise((f) => { fin = setTimeout(f, patience) })])
  clearTimeout(fin)
}

/** Toutes les 5 secondes quand le site ou Claude est utilisé, sinon toutes les 2 minutes. */
function demarrer() {
  const m = memoire()
  if (m.minuterie) return
  let occupe = false
  m.minuterie = setInterval(async () => {
    const t = Date.now()
    // Sans site ouvert ni Claude au travail, le programme s'arrête. Claude le relance au besoin.
    if (t - m.usage > 4 * 3600_000) process.exit(0)
    if (occupe || !lireReglages().projet || t - m.essai < (t - m.usage < 60_000 ? 4500 : 120_000)) return
    occupe = true
    m.essai = t
    await synchroniser()
    occupe = false
  }, 1000)
  m.minuterie.unref()
}

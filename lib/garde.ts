import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { lire, ecrire, Refus, type Contenu } from './coffre.ts'
import { gitIci } from './commandes.ts'
import type { Personne } from './config.ts'
import { expliquerErreur } from './erreurs.ts'
import { demander, file, meme, prets, tenuPar, type Reponse } from './file.ts'
import { lirePulls } from './depot.ts'
import { lireTableau } from './salon.ts'
import { tr } from './langue.ts'
import { estFranche, noterPreuve } from './livraison.ts'
import { versTaches, type Tache } from './taches.ts'

// Avant chaque modification, Claude Code demande ici si le fichier est libre. Voir declencheurs.json.
type Memoire = { vue: number; frais: Set<string>; dits: Set<string>; signales: Set<string> }
const g = globalThis as { __garde?: Memoire }
const memoire = () => (g.__garde ??= { vue: 0, frais: new Set(), dits: new Set(), signales: new Set() })
export const cheminOccupation = (n: number) => `taches/${n}/fichiers.json`
export const texteOccupation = (o: unknown) => `${JSON.stringify(o, null, 1)}\n`

/** Une session branchée avec le blocage s'est annoncée sur cet ordinateur. */
export const signalerGarde = () => { memoire().vue = Date.now() }
export const gardeActive = () => Date.now() - memoire().vue < 12 * 3600_000

export const actives = (l: Tache[]) => new Set(l.filter((t) => t.etat === 'en-cours' || t.etat === 'a-valider').map((t) => t.numero))
const nomDe = (l: Tache[], n: number) => { const t = l.find((x) => x.numero === n); return t?.responsable ? tr('la tâche #{0}, confiée à {1}', n, t.responsable) : tr('la tâche #{0}', n) }

type Lieu = { racine: string; depotGit: string; branche: string; code: boolean }
const lieux = new Map<string, { t: number; lieu: Omit<Lieu, 'branche'> }>()
async function brancheDe(l: Omit<Lieu, 'branche'>) {
  const m = /^ref: refs\/heads\/(.+)$/m.exec(readFileSync(join(l.depotGit, 'HEAD'), 'utf8'))
  return m && m[1] !== '.invalid' ? m[1].trim() : (await gitIci(l.racine, ['symbolic-ref', '--quiet', '--short', 'HEAD'])).out.trim()
}
/** Le dossier de travail et sa branche, ou null si ce n'est pas le code du projet. */
async function situer(dossier: string, c: Contenu): Promise<Lieu | null> {
  let d = dossier
  while (!existsSync(d) || !statSync(d).isDirectory()) { const p = dirname(d); if (p === d) return null; d = p }
  // Le dossier et son dépôt ne changent presque jamais : une minute de mémoire. La branche est relue à chaque fois.
  const cle = `${c.equipe.code}|${d}`, vu = lieux.get(cle)
  if (vu && Date.now() - vu.t < 60_000 && vu.lieu.code) return { ...vu.lieu, branche: await brancheDe(vu.lieu) }
  const [r, origine] = await Promise.all([gitIci(d, ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir']), gitIci(d, ['remote', 'get-url', 'origin'])])
  const [racine = '', depotGit = ''] = r.code ? [] : r.out.trim().split(/\r?\n/)
  if (!c.equipe.code) return { racine: realpathSync.native(racine || d), depotGit, branche: '', code: false }
  if (!racine || !origine.out.trim().toLowerCase().replace(/\.git$/, '').replace(/[:\\]/g, '/').endsWith(`/${c.equipe.code.toLowerCase()}`)) return null
  const lieu = { racine: realpathSync.native(racine), depotGit, code: true }
  if (lieux.size > 500) lieux.clear()
  lieux.set(cle, { t: Date.now(), lieu })
  return { ...lieu, branche: await brancheDe(lieu) }
}
/** Chemin dans le projet, même si le fichier n'existe pas encore. Vide s'il est ailleurs. */
function dansProjet(racine: string, fichier: string) {
  let d = fichier
  const reste: string[] = []
  while (!existsSync(d)) { const p = dirname(d); if (p === d) return ''; reste.unshift(basename(d)); d = p }
  const r = relative(racine, join(realpathSync.native(d), ...reste)).replaceAll('\\', '/')
  return !r || r.startsWith('../') || r === '..' || isAbsolute(r) || r.startsWith('.git/') ? '' : r
}
/** La tâche de cette session : celle de sa branche. Sans dépôt de code, la première tâche en cours de la personne. */
function maTache(l: Tache[], moi: Personne, lieu: Lieu) {
  const miennes = l.filter((t) => (t.etat === 'en-cours' || t.etat === 'a-valider') && t.responsable?.toLowerCase() === moi.login.toLowerCase())
  if (!lieu.code) return miennes.find((t) => t.etat === 'en-cours') ?? null
  return miennes.find((t) => lieu.branche === `tache/${t.numero}`) ?? null
}

async function reserver(n: number, fichiers: string[]) {
  const { equipe } = await lire(), pulls = await lirePulls(equipe.code)
  return ecrire(`Réserve des fichiers pour la tâche ${n}`, (c) => {
    // Décidé sur la version la plus récente du coffre : une tâche finie ou libérée à l'instant ne tient plus rien.
    const a = actives(versTaches(c.taches, pulls, c.equipe.code, c.equipe.branche))
    if (!a.has(n)) throw new Refus(tr('La tâche #{0} n’est plus en cours. Prenez une tâche avant de modifier des fichiers.', n))
    const { reponses, suite } = demander(c.occupations, a, n, fichiers, Date.now())
    return { valeur: reponses, fichiers: { [cheminOccupation(n)]: texteOccupation(suite) } }
  })
}
const enFusion = (l: Lieu) => ['MERGE_HEAD', 'rebase-merge', 'rebase-apply'].some((f) => existsSync(join(l.depotGit, f)))
// Un seul contrôle à la fois par dossier : deux « git fetch » en même temps se gênent.
const controles = new Map<string, Promise<unknown>>()
/** Vrai si le fichier a changé dans la branche principale depuis le départ de cette branche. */
function depasse(lieu: Lieu, principale: string, f: string): Promise<boolean> {
  const p = (controles.get(lieu.racine) ?? Promise.resolve()).then(async () => {
    const impossible = () => new Refus(tr('Impossible de vérifier la dernière version du fichier sur GitHub. Réessayez dans un instant.'))
    if ((await gitIci(lieu.racine, ['fetch', '--quiet', '--no-tags', 'origin', principale])).code) throw impossible()
    const r = await gitIci(lieu.racine, ['merge-base', 'HEAD', 'FETCH_HEAD']), base = r.out.trim()
    if (r.code > 1) throw impossible()
    return !!base && !!(await gitIci(lieu.racine, ['diff', '--quiet', base, 'FETCH_HEAD', '--', `:(literal)${f}`])).code
  })
  controles.set(lieu.racine, p.catch(() => {}))
  return p
}

const CONSEIL = () => tr('Avancez sur le reste de la tâche, sans toucher à ce fichier, même avec une commande. Ensuite, attendre_fichier attend votre tour.')
const CROISE = () => tr('Attention : cette autre tâche attend aussi un de vos fichiers. Pour ne pas vous bloquer l’une l’autre, livrez votre travail sans ce fichier et proposez la suite dans une nouvelle tâche.')
const expliquerFile = (l: Tache[], r: Exclude<Reponse, { etat: 'a-vous' }>) => [
  r.etat === 'occupe' ? tr('{0} est utilisé par {1}.', r.f, nomDe(l, r.par)) : tr('{0} est libre, mais {1} l’attendait avant vous.', r.f, nomDe(l, r.par)),
  tr('Vous êtes dans la file d’attente, en position {0}.', r.rang), r.croise ? CROISE() : CONSEIL()].join(' ')

export type Decision = Record<string, unknown>
const refuser = (raison: string): Decision => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: raison } })
export const informer = (evenement: string, texte: string): Decision => ({ hookSpecificOutput: { hookEventName: evenement, additionalContext: texte } })
const net = (v?: string) => (!v || v.startsWith('${') ? '' : v)

/** Avant une modification : une seule tâche à la fois peut changer un fichier. */
export async function avantModification(moi: Personne, e: { fichier?: string; dossier?: string }): Promise<Decision> {
  signalerGarde()
  try {
    const dossier = net(e.dossier), donne = net(e.fichier)
    if (!donne) return {}
    const fichier = resolve(dossier || '.', donne), c = await lire(), lieu = await situer(dirname(fichier), c)
    const f = lieu && dansProjet(lieu.racine, fichier)
    if (!lieu || !f) return {}
    const l = await lireTableau(), t = maTache(l, moi, lieu), m = memoire()
    if (!t) {
      const par = tenuPar(c.occupations, actives(l), f)
      if (par !== null) return refuser(tr('{0} est utilisé par {1}. Prenez une tâche avec prendre_tache pour entrer dans sa file d’attente.', f, nomDe(l, par)))
      const oubli = lieu.code && lieu.branche === c.equipe.branche && l.find((x) => x.etat === 'en-cours' && x.responsable?.toLowerCase() === moi.login.toLowerCase())
      return oubli ? refuser(tr('Vous avez réservé la tâche #{0}, mais ce dossier est sur la branche {1}. Passez d’abord sur la branche tache/{2}.', oubli.numero, lieu.branche, oubli.numero)) : {}
    }
    let verification: Promise<boolean> | undefined
    const cle = `${lieu.racine}|${t.numero}|${f.toLowerCase()}`
    if (tenuPar(c.occupations, actives(l), f) !== t.numero) {
      m.frais.delete(cle)
      // Le fichier est libre : sa version est vérifiée pendant la réservation, au lieu d'après.
      if (lieu.code && !enFusion(lieu) && tenuPar(c.occupations, actives(l), f) === null && (file(c.occupations, actives(l), f)[0] ?? t.numero) === t.numero) {
        verification = depasse(lieu, c.equipe.branche, f)
        verification.catch(() => {})
      }
      const [r] = await reserver(t.numero, [f])
      if (r.etat !== 'a-vous') { m.dits.delete(cle.slice(lieu.racine.length)); return refuser(expliquerFile(await lireTableau(), r)) }
    } else if (m.frais.has(cle)) return {}
    // Le fichier est à nous, mais un autre a pu le changer juste avant : il faut partir de sa version.
    if (lieu.code && enFusion(lieu)) return {} // il est justement en train de la reprendre
    if (lieu.code && await (verification ?? depasse(lieu, c.equipe.branche, f))) return refuser(tr('{0} est à vous, mais il a changé dans {1} depuis le début de votre branche. Enregistrez votre travail, lancez « git fetch origin » puis « git merge origin/{2} », relisez le fichier et recommencez.', f, c.equipe.branche, c.equipe.branche))
    m.frais.add(cle)
    return {}
  } catch (err) {
    return refuser(tr('Le fichier n’a pas pu être réservé, il n’est donc pas modifié. {0}', expliquerErreur(err)))
  }
}

/** Après une commande : elle a pu modifier des fichiers sans passer par le contrôle. */
export async function apresCommande(moi: Personne, e: { dossier?: string; commande?: string; fond?: string; sens?: string; coupee?: string }): Promise<Decision> {
  signalerGarde()
  try {
    const dossier = net(e.dossier)
    if (!dossier) return {}
    const c = await lire(), lieu = await situer(dossier, c)
    if (!lieu) return {}
    const l = await lireTableau(), t = maTache(l, moi, lieu), m = memoire()
    if (!t) return {}
    // Une commande laissée en arrière-plan n'a encore rien prouvé. Pour « test » ou « grep », Claude Code ne parle pas d'échec : il en donne le sens.
    const commande = net(e.commande), prouve = !!commande && !net(e.fond) && !net(e.sens) && net(e.coupee) !== 'true' && estFranche(commande)
    if (!lieu.code) { if (prouve) noterPreuve(t.numero, commande, lieu.racine, null); return {} }
    if (enFusion(lieu)) return {}
    const lister = async (...args: string[]) => (await gitIci(lieu.racine, args)).out.split('\0').filter(Boolean)
    const [etat, livres] = await Promise.all([
      lister('status', '--porcelain', '-z', '--untracked-files=all', '--no-renames').then((x) => x.map((y) => y.slice(3))),
      lister('diff', '--name-only', '--no-renames', '-z', `origin/${c.equipe.branche}...HEAD`)])
    const a = actives(l), cle = (f: string) => `${t.numero}|${f.toLowerCase()}`
    const changes = new Set([...etat, ...livres])
    if (prouve) noterPreuve(t.numero, commande, lieu.racine, changes)
    for (const s of m.signales) if (s.startsWith(`${t.numero}|`) && ![...changes].some((f) => cle(f) === s)) m.signales.delete(s)
    const neufs = [...changes].filter((f) => f.length <= 400 && !m.signales.has(cle(f)) && tenuPar(c.occupations, a, f) !== t.numero).slice(0, 200)
    if (!neufs.length) return {}
    const pris = (await reserver(t.numero, neufs)).filter((r) => r.etat !== 'a-vous').slice(0, 10)
    if (!pris.length) return {}
    for (const r of pris) m.signales.add(cle(r.f))
    const frais = await lireTableau()
    return informer('PostToolUse', `${tr('Cette branche modifie un fichier qu’un autre Claude utilise. Ce changement est à annuler, puis à refaire quand le fichier sera libre.')}\n${pris.map((r) => `- ${expliquerFile(frais, r as Exclude<Reponse, { etat: 'a-vous' }>)}`).join('\n')}`)
  } catch { return {} } // la commande est déjà passée : la prochaine sera vérifiée
}

/** Les fichiers attendus qui viennent de se libérer, dits une seule fois. */
export function fichiersLibres(moi: Personne, c: Contenu, l: Tache[]) {
  if (!Object.values(c.occupations).some((o) => o.attend.length)) return []
  const a = actives(l), m = memoire()
  const libres = l.filter((t) => a.has(t.numero) && t.responsable?.toLowerCase() === moi.login.toLowerCase())
    .flatMap((t) => prets(c.occupations, a, t.numero).map((f) => ({ f, n: t.numero, cle: `|${t.numero}|${f.toLowerCase()}` }))).filter((x) => !m.dits.has(x.cle)).slice(0, 10)
  for (const x of libres) m.dits.add(x.cle)
  return libres.map((x) => tr('{0} est maintenant libre pour votre tâche #{1}.', x.f, x.n))
}

/** Attend sans rien consommer que le tour de cette tâche vienne. */
export async function attendre(moi: Personne, n: number, fichier: string, delai = 200_000) {
  const fin = Date.now() + delai
  for (;;) {
    const c = await lire(), l = await lireTableau(), a = actives(l)
    const t = l.find((x) => x.numero === n)
    if (!t || !a.has(n) || t.responsable?.toLowerCase() !== moi.login.toLowerCase()) throw new Refus(tr('Vous n’avez pas réservé cette tâche.'))
    if (tenuPar(c.occupations, a, fichier) === n) return tr('{0} est à vous.', fichier)
    if (!c.occupations[n]?.attend.some((x) => meme(x.f, fichier))) throw new Refus(tr('Votre tâche n’attend pas ce fichier. Essayez de le modifier : il sera réservé, ou vous entrerez dans la file.'))
    if (prets(c.occupations, a, n).some((f) => meme(f, fichier))) return tr('{0} est libre et c’est votre tour. Modifiez-le maintenant : il vous sera réservé.', fichier)
    if (Date.now() >= fin) {
      const par = tenuPar(c.occupations, a, fichier) ?? file(c.occupations, a, fichier)[0]
      const t = l.find((x) => x.numero === par)
      return `${tr('{0} est toujours utilisé par {1}.', fichier, nomDe(l, par))} ${t?.etat === 'a-valider' ? tr('Ce travail attend qu’une personne le valide : dites-le à votre interlocuteur au lieu d’attendre encore.') : tr('Rappelez attendre_fichier une fois au plus, puis prévenez votre interlocuteur.')}`
    }
    await new Promise((r) => setTimeout(r, Math.min(2000, delai)))
  }
}

/** Rend un fichier réservé pour rien, ou quitte sa file d'attente. */
export async function rendreFichier(moi: Personne, n: number, fichier: string) {
  const l = await lireTableau()
  await ecrire(`Rend un fichier de la tâche ${n}`, (c) => {
    const o = c.occupations[n], t = l.find((x) => x.numero === n)
    if (t?.responsable?.toLowerCase() !== moi.login.toLowerCase()) throw new Refus(tr('Vous n’avez pas réservé cette tâche.'))
    if (!o || ![...o.tient, ...o.attend].some((x) => meme(x.f, fichier))) throw new Refus(tr('Votre tâche ne tient pas ce fichier et ne l’attend pas.'))
    return { valeur: null, fichiers: { [cheminOccupation(n)]: texteOccupation({ tient: o.tient.filter((x) => !meme(x.f, fichier)), attend: o.attend.filter((x) => !meme(x.f, fichier)) }) } }
  })
}

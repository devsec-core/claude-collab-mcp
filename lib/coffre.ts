import { mkdir, readdir, readFile, stat, writeFile, lstat, rm } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { ErreurGit, git, gitOk, HorsLigne } from './commandes.ts'
import type { Personne } from './config.ts'
import type { Commentaire } from './discussion.ts'
import { Equipe, lireCommentaire, lireTacheFiche } from './format.ts'
import { dossierCoffre, lireReglages } from './reglages.ts'
import type { Fiche } from './taches.ts'

export type Document = { nom: string; texte: string }
export type Contenu = { equipe: Equipe; taches: Fiche[]; discussion: Commentaire[]; echanges: Record<number, Commentaire[]>; documents: Document[] }
export type Ecriture<T> = { valeur: T; fichiers: Record<string, string> }
export class Refus extends Error {}

type Memoire = {
  chaine: Promise<unknown>; version: number; lu?: { version: number; contenu: Contenu }
  fichiers: Map<string, { cle: string; texte: string }>
  synchro: number; erreur: string | null; usage: number; essai: number; minuterie?: NodeJS.Timeout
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
    .map(async (n) => { const t = await lireTexte(join(d, `${n}.md`)); return t === null ? null : lire(n, t) }))
  return l.filter((x) => x !== null) as T[]
}

export async function lireEquipe(d = dossierCoffre()) {
  const t = await lireTexte(join(d, 'equipe.json'))
  if (!t) throw new Refus('Le fichier equipe.json du coffre est introuvable.')
  try { return Equipe.parse(JSON.parse(t)) } catch { throw new Refus('Le fichier equipe.json du coffre est abîmé.') }
}
async function charger(): Promise<Contenu> {
  const m = memoire()
  if (m.lu?.version === m.version) return m.lu.contenu
  const version = m.version, d = dossierCoffre()
  const [equipe, taches, discussion, docs] = await Promise.all([
    lireEquipe(), lireDossier(join(d, 'taches'), lireTacheFiche), lireDossier(join(d, 'discussion'), lireCommentaire), noms(join(d, 'documents'))])
  const echanges = Object.fromEntries(await Promise.all(taches.map(async (t) => [t.numero, await lireDossier(join(d, 'taches', String(t.numero)), lireCommentaire)])))
  const documents = (await Promise.all(docs.filter((n) => n.endsWith('.md')).sort().map(async (nom) => ({ nom, texte: await lireTexte(join(d, 'documents', nom)) }))))
    .filter((x): x is Document => x.texte !== null)
  const contenu = { equipe, taches, discussion, echanges, documents }
  m.lu = { version, contenu }
  return contenu
}
const auteur = (p: Personne) => ['-c', `user.name=${p.login}`, '-c', `user.email=${p.id}+${p.login}@users.noreply.github.com`]
const moi = () => { const p = lireReglages().moi; if (!p) throw new Refus('Compte GitHub inconnu.'); return p }
const distant = () => !!lireReglages().projet?.depot
export const enregistrer = (d: string, p: Personne, message: string) => gitOk(d, [...auteur(p), 'commit', '--quiet', '--no-verify', '-m', message])
const tete = async (ref = 'HEAD') => (await git(dossierCoffre(), ['rev-parse', '--verify', '--quiet', ref])).out.trim()

async function deposer(chemin: string, texte: string) {
  const f = join(dossierCoffre(), chemin)
  await mkdir(dirname(f), { recursive: true })
  await writeFile(f, texte)
}

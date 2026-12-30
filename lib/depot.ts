import { Refus } from './coffre.ts'
import { ErreurGitHub, gh, ghListe } from './commandes.ts'
import { expliquerErreur } from './erreurs.ts'
import type { Pull } from './taches.ts'
import { tr } from './langue.ts'

// Travaux à relire du dépôt du code, gardés un moment pour ménager GitHub.
type Vu = { t: number; pulls: Pull[]; enCours?: Promise<Pull[]>; erreur?: string }
const g = globalThis as { __pulls?: Map<string, Vu> }
const vus = () => (g.__pulls ??= new Map())

export async function lirePulls(depot: string | null, neuf = false): Promise<Pull[]> {
  if (!depot) return []
  const v = vus().get(depot) ?? { t: 0, pulls: [] }
  vus().set(depot, v)
  if (!neuf && Date.now() - v.t < 15_000) return v.pulls
  const p = neuf || !v.enCours ? ghListe<Pull>(`repos/${depot}/pulls?state=open`)
    .then((l) => { v.pulls = l; v.erreur = undefined; return l }, (e) => { v.erreur = expliquerErreur(e); throw e })
   .finally(() => { v.t = Date.now(); v.enCours = undefined }) : v.enCours
  if (neuf) return p
  v.enCours = p
  // La page n'attend GitHub que la première fois. En cas de coupure, on garde la dernière liste.
  if (v.t) { p.catch(() => {}); return v.pulls }
  return p.catch(() => v.pulls)
}
/** Sans cette liste, l'état des tâches peut être en retard : il faut le dire. */
export const erreurPulls = (depot: string | null) => {
  const e = depot && vus().get(depot)?.erreur
  return e ? tr('Les travaux à valider ne sont peut-être pas à jour. {0}', e) : null
}
/** Les derniers travaux fusionnés, y compris directement sur GitHub. */
export const lireFusionnes = async (depot: string, branche: string) =>
  (await gh<(Pull & { merged_at: string | null })[]>(`repos/${depot}/pulls?state=closed&base=${encodeURIComponent(branche)}&sort=updated&direction=desc&per_page=50`)).filter((p) => p.merged_at)
export const lireFichiers = (depot: string, pull: number) =>
  ghListe<{ filename: string; additions: number; deletions: number }>(`repos/${depot}/pulls/${pull}/files`)

/** Le dernier commit d'une branche, ou null si elle n'est pas sur GitHub. */
export const lireBranche = (depot: string, branche: string) => gh<{ object: { sha: string } }>(`repos/${depot}/git/ref/heads/${branche}`)
  .then((r) => r.object.sha, (e) => { if (e instanceof ErreurGitHub && e.status === 404) return null; throw e })
export async function ouvrirPull(depot: string, vers: string, branche: string, title: string, body: string) {
  const p: Pull = await gh<Pull>(`repos/${depot}/pulls`, 'POST', { title: title.slice(0, 200), body, head: branche, base: vers })
    .catch((e) => { throw e instanceof ErreurGitHub && e.status === 422 ? new Refus(tr('GitHub refuse la pull request. La branche contient-elle un changement par rapport à {0} ?', vers)) : e })
  const v: Vu | undefined = vus().get(depot)
  if (v) v.pulls = [...v.pulls.filter((x) => x.number !== p.number), p]
  return p
}

/** Prépare la branche d'une tâche. Si elle existe déjà, le travail y reprend. */
export async function preparerBranche(depot: string, branche: string, n: number) {
  const { object } = await gh<{ object: { sha: string } }>(`repos/${depot}/git/ref/heads/${branche}`)
  await gh(`repos/${depot}/git/refs`, 'POST', { ref: `refs/heads/tache/${n}`, sha: object.sha })
    .catch((e) => { if (!(e instanceof ErreurGitHub && e.status === 422)) throw e })
}
/** `sha` : GitHub refuse la fusion si le travail a changé depuis la relecture. */
export async function fusionner(depot: string, pull: number, sha: string, n: number) {
  await gh(`repos/${depot}/pulls/${pull}/merge`, 'PUT', { sha, merge_method: 'squash' })
  vus().delete(depot)
  await gh(`repos/${depot}/git/refs/heads/tache/${n}`, 'DELETE').catch(() => {}) // déjà supprimée par GitHub
}

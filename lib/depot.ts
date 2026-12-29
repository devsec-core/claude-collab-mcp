import { ErreurGitHub, gh, ghListe } from './commandes.ts'
import type { Pull } from './taches.ts'

// Travaux à relire du dépôt du code, gardés un moment pour ménager GitHub.
type Vu = { t: number; pulls: Pull[]; enCours?: Promise<Pull[]> }
const g = globalThis as { __pulls?: Map<string, Vu> }
const vus = () => (g.__pulls ??= new Map())

export async function lirePulls(depot: string | null, neuf = false): Promise<Pull[]> {
  if (!depot) return []
  const v = vus().get(depot) ?? { t: 0, pulls: [] }
  vus().set(depot, v)
  if (!neuf && Date.now() - v.t < 15_000) return v.pulls
  const p = neuf || !v.enCours ? ghListe<Pull>(`repos/${depot}/pulls?state=open`)
    .then((l) => { v.pulls = l; return l }).finally(() => { v.t = Date.now(); v.enCours = undefined }) : v.enCours
  if (neuf) return p
  v.enCours = p
  // La page n'attend GitHub que la première fois. En cas de coupure, on garde la dernière liste.
  if (v.t) { p.catch(() => {}); return v.pulls }
  return p.catch(() => v.pulls)
}
export const lireFichiers = (depot: string, pull: number) =>
  ghListe<{ filename: string; additions: number; deletions: number }>(`repos/${depot}/pulls/${pull}/files`)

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

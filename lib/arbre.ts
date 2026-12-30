import { ErreurGitHub, gh } from './commandes.ts'

export const MAX_FICHIERS = 20_000
export type Arbre = { chemins: string[]; coupe: boolean }
type Vu = { t: number; arbre: Promise<Arbre> }
const g = globalThis as { __arbres?: Map<string, Vu> }
const vus = () => (g.__arbres ??= new Map())

/** Fichiers du dépôt du code, tels qu'ils sont sur GitHub. Gardés une minute pour ménager GitHub. */
export function lireArbre(depot: string, branche: string): Promise<Arbre> {
  const cle = `${depot}:${branche}`, v = vus().get(cle)
  if (v && Date.now() - v.t < 60_000) return v.arbre
  const arbre = gh<{ tree: { path: string; type: string }[]; truncated: boolean }>(`repos/${depot}/git/trees/${encodeURIComponent(branche)}?recursive=1`)
    .then(({ tree, truncated }) => {
      const l = tree.filter((x) => x.type === 'blob').map((x) => x.path)
      return { chemins: l.slice(0, MAX_FICHIERS), coupe: truncated || l.length > MAX_FICHIERS }
    })
    .catch((e) => {
      if (e instanceof ErreurGitHub && e.status === 409) return { chemins: [], coupe: false } // dépôt encore vide
      vus().delete(cle)
      throw e
    })
  vus().set(cle, { t: Date.now(), arbre })
  return arbre
}

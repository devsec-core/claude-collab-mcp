/** Une tâche telle qu'elle est écrite dans le coffre. `pris` : la personne dont le Claude l'a réservée. */
export type Fiche = {
  numero: number; titre: string; texte: string; responsable: string | null; pris: string | null
  etat: 'ouverte' | 'finie' | 'abandonnee'; question: boolean
}
export type Pull = {
  number: number; title: string; body: string | null; html_url: string; draft: boolean
  user: { id: number; login: string }
  head: { ref: string; sha: string; repo: { full_name: string } | null }
  base: { ref: string }
}
export type Etat = 'a-faire' | 'en-cours' | 'a-valider' | 'termine'
export type Tache = {
  numero: number; titre: string; texte: string; etat: Etat
  responsable: string | null; question: boolean; pull: Pull | null
}

export function lireNumero(v: unknown): number | null {
  return typeof v === 'string' && /^[1-9]\d{0,8}$/.test(v) ? Number(v) : null
}

import { z } from 'zod'

/** Ce que fait le Claude d'une personne, tel que ses déclencheurs Claude Code l'annoncent. */
export type Agent = { id: string; session: string; type: string; nom: string; parent: string | null; actif: boolean; action: string; debut: number; t: number }
/** `de` et `vers` désignent un agent, une tâche (« #12 »), un fichier (« /chemin »), ou null pour le Claude lui-même. */
export type Fait = { t: number; genre: 'delegue' | 'fini' | 'fichier' | 'projet'; de: string | null; vers: string | null; texte: string }
export type Suivi = {
  sessions: Record<string, { actif: boolean; t: number }>
  action: string; t: number
  agents: Agent[]
  delegues: { session: string; parent: string | null; type: string; nom: string; t: number }[]
  fichiers: { chemin: string; par: string | null; t: number }[]
  faits: Fait[]
}
export const evenements = ['debut', 'delegue', 'lien', 'agent', 'agent_fini', 'outil', 'pause', 'fin'] as const
export type Evenement = {
  evenement: (typeof evenements)[number] | 'projet'
  session?: string; agent?: string; type?: string; outil?: string; fichier?: string; dossier?: string; description?: string
  type_demande?: string; agent_cree?: string; vers?: string[]
}

const MIN = 60_000
export const vide = (): Suivi => ({ sessions: {}, action: '', t: 0, agents: [], delegues: [], fichiers: [], faits: [] })

/** Un champ absent peut arriver vide ou sous la forme « ${champ} ». */
const net = (v: string | undefined, max = 120) => {
  const s = (v ?? '').replace(/\s+/g, ' ').trim()
  return !s || s.startsWith('${') ? '' : s.slice(0, max)
}
/** Chemin dans le projet, ou vide si le fichier est ailleurs sur l'ordinateur. */
export function cheminDansProjet(fichier: string, dossier: string) {
  const f = fichier.replaceAll('\\', '/'), d = dossier.replaceAll('\\', '/').replace(/\/$/, '')
  if (!f || !d || f.split('/').includes('..')) return ''
  if (f.toLowerCase().startsWith(`${d.toLowerCase()}/`)) return f.slice(d.length + 1)
  return /^([a-z]:|\/|~)/i.test(f) ? '' : f
}

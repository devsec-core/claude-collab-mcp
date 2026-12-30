import { agentActif, claudeActif, type Fait, type Suivi } from './activite.ts'
import type { Personne } from './config.ts'
import { direActivite } from './langue.ts'
import { dependances, type Etat, type Tache } from './taches.ts'

export type Noeud = {
  id: string; genre: 'projet' | 'claude' | 'agent' | 'tache' | 'fichier'; nom: string; detail: string; actif: boolean
  personne?: number; etat?: Etat; adresse?: string
  geste?: Geste | ''
  /** Sa dernière action a échoué, et il n'a rien fait d'autre depuis. */
  echec?: boolean
  /** En pause depuis assez longtemps pour ne plus lui garder un atelier. */
  repos?: boolean
}
export type Lien = { a: string; b: string; genre: 'appartient' | 'travaille' | 'confiee' | 'delegue' | 'modifie' | 'attend' }
export type Suivis = Record<string, Suivi>

/** À l'écran seulement : le détail reste en français dans les données, car `gesteDe` le lit. */
export const nomDe = (n: Pick<Noeud, 'genre' | 'nom'>) => (n.genre === 'claude' ? direActivite(n.nom) : n.nom)
export const detailDe = (n: Pick<Noeud, 'genre' | 'detail'>) => (n.genre === 'fichier' ? n.detail : direActivite(n.detail))

const etats: Record<Etat, string> = { 'a-faire': 'À faire', 'en-cours': 'En cours', 'a-valider': 'À valider', termine: 'Terminée' }

/** Au-delà de deux minutes, on dit depuis quand on ne sait plus rien. */
const avecAge = (action: string, vu: number, t: number) =>
  t - vu < 2 * 60_000 ? action : `${action}, sans nouvelle depuis ${Math.floor((t - vu) / 60_000)} min`

export const sansNouvelle = (detail: string) => /sans nouvelle depuis \d+ min$/.test(detail)

/** Identifiant de nœud d'un acteur ou d'une cible d'événement. */
export function noeudDe(p: Personne, cible: string | null) {
  if (cible === null) return `claude:${p.id}`
  if (cible.startsWith('#')) return `tache:${cible.slice(1)}`
  return cible.startsWith('/') ? `fichier:${cible.slice(1)}` : `agent:${p.id}:${cible}`
}

export function construire(projet: { nom: string; code: string | null }, personnes: Personne[], taches: Tache[], suivis: Suivis, t: number) {
  const noeuds: Noeud[] = [{ id: 'projet', genre: 'projet', nom: projet.nom, detail: 'Le projet', actif: false, adresse: projet.code ? `https://github.com/${projet.code}` : undefined }]
  const liens: Lien[] = []
  const finies = taches.filter((x) => x.etat === 'termine').sort((a, b) => b.numero - a.numero)
  const visibles = [...taches.filter((x) => x.etat !== 'termine'), ...finies.slice(0, 12)]
  for (const x of visibles) {
    const id = `tache:${x.numero}`
    noeuds.push({ id, genre: 'tache', nom: x.titre, detail: `${etats[x.etat]}${x.responsable ? `, ${x.responsable}` : ''}`, actif: false, etat: x.etat, adresse: `/tache/${x.numero}` })
    const p = personnes.find((y) => y.login === x.responsable)
    if (!p || x.etat === 'termine') liens.push({ a: 'projet', b: id, genre: 'appartient' })
    else liens.push({ a: `claude:${p.id}`, b: id, genre: x.etat === 'en-cours' ? 'travaille' : 'confiee' })
    if (x.etat !== 'termine') for (const d of dependances(x.texte)) if (visibles.some((y) => y.numero === d)) liens.push({ a: `tache:${d}`, b: id, genre: 'attend' })
  }
  for (const p of personnes) {
    const s = Object.hasOwn(suivis, p.login) ? suivis[p.login] : undefined, moi = `claude:${p.id}`
    const actif = !!s && claudeActif(s, t)
    noeuds.push({ id: moi, genre: 'claude', nom: `Claude de ${p.login}`, detail: !s ? 'Aucune activité reçue' : actif ? avecAge(s.action || 'Travaille', Math.max(s.t, ...Object.values(s.sessions).map((x) => x.t)), t) : 'En pause', actif, personne: p.id, geste: s?.geste, echec: actif && s.echec, repos: !actif && (!s || t - s.t > 2 * 60_000) })
    liens.push({ a: 'projet', b: moi, genre: 'appartient' })
    if (!s) continue
    // Un agent peut continuer seul quand son Claude attend. Au bout de dix minutes de silence, il est considéré comme arrêté.
    const enVie = (a: (typeof s.agents)[number]) => agentActif(a, t) && (actif || t - a.t < 10 * 60_000)
    const agents = s.agents.filter((a) => enVie(a) || (!a.actif && t - a.t < 5 * 60_000))
    const auteur = (id: string | null) => (id && agents.some((a) => a.id === id) ? noeudDe(p, id) : moi)
    for (const a of agents) {
      const vit = enVie(a)
      noeuds.push({ id: noeudDe(p, a.id), genre: 'agent', nom: a.nom || a.type || 'Agent', detail: vit ? avecAge(a.action || 'Démarre', a.t, t) : a.action || 'Arrêté', actif: vit, personne: p.id, geste: a.geste, echec: vit && a.echec })
      liens.push({ a: auteur(a.parent === a.id ? null : a.parent), b: noeudDe(p, a.id), genre: 'delegue' })
    }
    for (const f of s.fichiers.filter((x) => t - x.t < 10 * 60_000)) {
      const id = `fichier:${f.chemin}`
      if (!noeuds.some((n) => n.id === id)) noeuds.push({ id, genre: 'fichier', nom: f.chemin.split('/').pop() ?? f.chemin, detail: f.chemin, actif: false })
      if (!liens.some((l) => l.a === auteur(f.par) && l.b === id)) liens.push({ a: auteur(f.par), b: id, genre: 'modifie' })
    }
  }
  /** `anciennes` : tâches finies qui ne sont pas dessinées, mais qui comptent. */
  return { noeuds, liens, anciennes: Math.max(0, finies.length - 12) }
}

/** Les événements de tous les Claude, du plus récent au plus ancien. */
export function journal(personnes: Personne[], suivis: Suivis) {
  return personnes.flatMap((p) => (suivis[p.login]?.faits ?? []).map((f: Fait) => ({
    cle: `${p.id}:${f.t}:${f.genre}:${f.vers ?? f.de ?? ''}`, t: f.t, personne: p, texte: f.texte,
    de: noeudDe(p, f.de), vers: f.vers === null && f.genre === 'projet' ? 'projet' : noeudDe(p, f.vers),
  }))).sort((a, b) => b.t - a.t)
}

export type Geste = 'ecrire' | 'lire' | 'chercher' | 'web' | 'lancer' | 'confier' | 'attendre'
/** Le geste montré dans l'usine : l'outil utilisé, ou à défaut le texte de la dernière action. */
export function gesteDe(action: string, outil?: Geste | ''): Geste {
  if (sansNouvelle(action)) return 'attendre'
  if (outil) return outil
  if (/^(Démarre|Travaille|Travail rendu|En pause|A terminé sa réponse|Aucune activité reçue|Arrêté)$/.test(action)) return 'attendre'
  if (/^(Modifie|Écrit|Crée|Précise|Pose)/.test(action)) return 'ecrire'
  if (/^Lit /.test(action)) return 'lire'
  if (action === 'Cherche sur le web') return 'web'
  if (/^Cherche/.test(action)) return 'chercher'
  return /^(Confie|Prend)/.test(action) ? 'confier' : 'lancer'
}

/** Les tâches en cours d'un Claude, ou celles du Claude qui a lancé cet agent. */
export function tachesDe(n: Noeud, noeuds: Noeud[], liens: Lien[]) {
  if (n.genre !== 'claude' && n.genre !== 'agent') return []
  const siennes = new Set(liens.filter((l) => l.genre === 'travaille' && l.a === `claude:${n.personne}`).map((l) => l.b))
  return noeuds.filter((x) => siennes.has(x.id))
}

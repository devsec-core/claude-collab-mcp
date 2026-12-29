import { gestes, jourDe, jourVide, type Jour, type Jours } from './activite.ts'
import { langue } from './langue.ts'
import type { Fiche } from './taches.ts'

/** Une tâche réservée par le Claude d'une personne, et ce qu'elle est devenue. */
export type Prise = { numero: number; qui: string; debut: number; fin: number | null; issue: 'finie' | 'rendue' | 'en-cours' }
/** `qui` et `duree` sont vides quand la tâche a été finie sans avoir été réservée par un Claude. */
export type Finie = { numero: number; t: number; qui: string | null; duree: number | null }
export type Donnees = { prises: Prise[]; finies: Finie[]; jours: Record<string, Jours> }

/** `lignes` : l'historique du coffre, du plus ancien au plus récent, « auteur, date, titre » séparés par 0x1f. */
export function suivreTaches(lignes: string, fiches: Pick<Fiche, 'numero' | 'pris' | 'etat'>[]): Pick<Donnees, 'prises' | 'finies'> {
  const prises: Prise[] = [], finies = new Map<number, Finie>(), ouvertes = new Map<number, Prise>()
  const fermer = (n: number, t: number, issue: 'finie' | 'rendue') => {
    const p = ouvertes.get(n)
    if (p) { p.fin = Math.max(t, p.debut); p.issue = issue; ouvertes.delete(n) }
    return p
  }
  for (const l of lignes.split('\n')) {
    const [qui, date, titre = ''] = l.split('\x1f'), m = /^(Prend|Rend|Libère|Valide|Termine) la tâche (\d+)$/.exec(titre), t = Date.parse(date)
    if (!m || Number.isNaN(t)) continue
    const n = Number(m[2])
    if (m[1] === 'Prend') {
      fermer(n, t, 'rendue')
      const p: Prise = { numero: n, qui, debut: t, fin: null, issue: 'en-cours' }
      prises.push(p)
      ouvertes.set(n, p)
    } else if (m[1] === 'Rend' || m[1] === 'Libère') fermer(n, t, 'rendue')
    else { const p = fermer(n, t, 'finie'); finies.set(n, { numero: n, t, qui: p?.qui ?? null, duree: p ? p.fin! - p.debut : null }) }
  }
  // Une tâche changée à la main dans le dossier a perdu sa fin : on ne l'invente pas.
  const vraies = (p: Prise) => p.issue !== 'en-cours' || fiches.some((f) => f.numero === p.numero && f.etat === 'ouverte' && f.pris === p.qui)
  return { prises: prises.filter(vraies), finies: [...finies.values()].filter((x) => fiches.some((f) => f.numero === x.numero && f.etat === 'finie')) }
}

export const mediane = (l: number[]) => {
  if (!l.length) return null
  const s = [...l].sort((a, b) => a - b), i = s.length >> 1
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2
}
const somme = (l: Jour[]) => l.reduce((a, j) => { for (const c of Object.keys(a) as (keyof Jour)[]) a[c] += j[c]; return a }, jourVide())

/** Les `n` derniers jours, aujourd'hui compris. Midi évite les sauts de l'heure d'été. */
export function derniersJours(n: number, maintenant: number) {
  const d = new Date(maintenant)
  return Array.from({ length: n }, (_, i) => jourDe(new Date(d.getFullYear(), d.getMonth(), d.getDate() - n + 1 + i, 12).getTime()))
}

/** Tout ce que montre le tableau, pour une période et une personne, ou toute l'équipe si `qui` est vide. */
export function bilan(d: Donnees, logins: string[], n: number, qui: string, maintenant: number) {
  const jours = derniersJours(n, maintenant), dedans = new Set(jours), dans = (t: number) => dedans.has(jourDe(t))
  const calculer = (l: string[] | null) => {
    const garder = (x: string | null) => !l || (x !== null && l.includes(x))
    const finies = d.finies.filter((f) => dans(f.t) && garder(f.qui)), prises = d.prises.filter((p) => dans(p.debut) && garder(p.qui))
    const total = somme((l ?? logins).flatMap((x) => Object.entries(d.jours[x] ?? {}).filter(([j]) => dedans.has(j)).map(([, j]) => j)))
    return {
      ...total, finies: finies.length, duree: mediane(finies.flatMap((f) => (f.duree === null ? [] : [f.duree]))),
      actions: gestes.reduce((a, g) => a + total[g], 0),
      reussite: total.suivies ? (total.suivies - total.echecs) / total.suivies : null,
      issues: { finie: prises.filter((p) => p.issue === 'finie').length, enCours: prises.filter((p) => p.issue === 'en-cours').length, rendue: prises.filter((p) => p.issue === 'rendue').length },
      parJour: jours.map((j) => ({ jour: j, temps: (l ?? logins).reduce((a, x) => a + (d.jours[x]?.[j]?.temps ?? 0), 0), finies: finies.filter((f) => jourDe(f.t) === j).length })),
    }
  }
  const choisis = qui ? [qui] : logins
  const premier = choisis.flatMap((x) => Object.keys(d.jours[x] ?? {})).sort()[0] ?? null
  return { ...calculer(qui ? [qui] : null), personnes: logins.map((x) => ({ login: x, ...calculer([x]) })), depuis: premier && premier > jours[0] ? premier : null, mesure: premier !== null }
}
export type Bilan = ReturnType<typeof bilan>

/** Au-delà d'un mois, une colonne par semaine. */
export function colonnes(parJour: Bilan['parJour']) {
  if (parJour.length <= 31) return parJour.map((j) => ({ ...j, fin: j.jour }))
  const l: (Bilan['parJour'][number] & { fin: string })[] = []
  for (let i = parJour.length; i > 0; i -= 7) {
    const s = parJour.slice(Math.max(0, i - 7), i)
    l.unshift({ jour: s[0].jour, fin: s.at(-1)!.jour, temps: s.reduce((a, x) => a + x.temps, 0), finies: s.reduce((a, x) => a + x.finies, 0) })
  }
  return l
}

/** `enHeures` : pour un temps de travail, où un jour de 24 heures n'aurait pas de sens. */
export function direDuree(ms: number, enHeures = false) {
  const min = Math.round(ms / 60_000), h = Math.floor(min / 60), j = Math.floor(h / 24)
  if (ms <= 0) return '0 min'
  if (min < 1) return '< 1 min'
  if (langue() === 'en') return j >= 2 && !enHeures ? `${j}d${h % 24 ? ` ${h % 24}h` : ''}` : h ? `${h}h${min % 60 ? ` ${min % 60}m` : ''}` : `${min} min`
  if (j >= 2 && !enHeures) return `${j} j${h % 24 ? ` ${h % 24} h` : ''}`
  return h ? `${h} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}` : `${min} min`
}

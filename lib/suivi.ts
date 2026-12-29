import { appliquer, lireSuivi, vide, type Evenement, type Suivi } from './activite.ts'
import { git, gitOk } from './commandes.ts'
import { memoire } from './coffre.ts'
import type { Personne } from './config.ts'
import { dossierCoffre, lireReglages } from './reglages.ts'
import type { Equipe } from './format.ts'

// Mon activité s'affiche tout de suite chez moi. Elle part aux autres par petits groupes, sur une
// référence Git à mon nom, remplacée à chaque fois : elle ne grossit pas l'historique du projet.
const ECART = 10_000, ECART_URGENT = 4000
type Mien = { suivi?: Suivi; ouverture?: Promise<Suivi>; derniere: number; minuterie?: NodeJS.Timeout; prevue: number; lus: Map<string, Suivi | null>; attente: [number, Evenement][] }
const g = globalThis as { __suivi?: Mien }
const mien = (): Mien => (g.__suivi ??= { derniere: 0, prevue: Infinity, lus: new Map(), attente: [] })
const ref = (id: number) => `refs/activite/${id}`

async function relire(id: number) {
  const r = await git(dossierCoffre(), ['show', `${ref(id)}:suivi.json`])
  return r.code || r.out.length > 1e6 ? null : lireSuivi(r.out)
}
async function charger(id: number) {
  const m = mien()
  m.ouverture ??= relire(id).then((s) => s ?? vide(), () => vide())
  const depart = await m.ouverture
  m.suivi ??= depart
  for (const [t, e] of m.attente.splice(0)) m.suivi = appliquer(m.suivi, e, t)
  return m.suivi
}

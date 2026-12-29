import { lire, memoire } from './coffre.ts'
import { git } from './commandes.ts'
import type { Personne } from './config.ts'
import { dossierCoffre } from './reglages.ts'
import { suivreTaches, type Donnees } from './statistiques.ts'
import { lireSuivis } from './suivi.ts'
import { tr } from './langue.ts'

const g = globalThis as { __bilan?: { version: number; taches: Pick<Donnees, 'prises' | 'finies'> } }
/** Les faits bruts : l'histoire des tâches vient du coffre, l'activité vient des Claude de l'équipe. */
export async function lireBilan(moi: Personne): Promise<Donnees> {
  const { equipe, taches } = await lire(), version = memoire().version
  if (g.__bilan?.version !== version) {
    const r = await git(dossierCoffre(), ['log', '--reverse', '--format=%an%x1f%aI%x1f%s'])
    if (r.code) throw new Error(tr('L’historique du dossier ne peut pas être lu.'))
    g.__bilan = { version, taches: suivreTaches(r.out, taches) }
  }
  const suivis = await lireSuivis(moi, equipe)
  return { ...g.__bilan.taches, jours: Object.fromEntries(Object.entries(suivis).map(([l, s]) => [l, s.jours])) }
}

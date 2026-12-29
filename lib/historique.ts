import { git } from './commandes.ts'
import { dossierCoffre } from './reglages.ts'

/** Chaque écriture du coffre est un commit signé de son auteur : l'histoire d'une tâche s'y lit telle quelle. */
export type Pas = { date: string; texte: string }

const GESTES: [RegExp, (qui: string, m: RegExpExecArray) => string][] = [
  [/^(Crée|Accepte) des tâches$/, (q) => `Créée par ${q}`],
  [/^Confie la tâche \d+(?: à (.+))?$/, (q, m) => `Confiée ${m[1] ? `à ${m[1]} ` : ''}par ${q}`],
  [/^Prend la tâche/, (q) => `Prise par le Claude de ${q}`],
  [/^Rend la tâche/, (q) => `Rendue par le Claude de ${q}`],
  [/^Précise la tâche/, (q) => `Précisée par le Claude de ${q}`],
  [/^Range la tâche \d+ dans « (.+) »$/, (q, m) => `Rangée dans l’objectif « ${m[1]} » par ${q}`],
  [/^Retire l’objectif/, (q) => `Sortie de son objectif par ${q}`],
  [/^Libère la tâche/, (q) => `Libérée par ${q}`],
  [/^Valide la tâche/, (q) => `Travail validé et ajouté au code par ${q}`],
  [/^Termine la tâche/, (q) => `Marquée comme terminée par ${q}`],
  [/^Modifie des fichiers du dossier$/, (q) => `Modifiée dans le dossier par ${q}`],
]

/** `journal` : une ligne « auteur, date, titre » par commit, séparés par le caractère 0x1f. */
export function raconter(journal: string): Pas[] {
  return journal.split('\n').filter(Boolean).flatMap((l) => {
    const [qui, date, titre = ''] = l.split('\x1f')
    if (Number.isNaN(Date.parse(date))) return [] // nom d'auteur piégé
    for (const [forme, phrase] of GESTES) { const m = forme.exec(titre); if (m) return [{ date, texte: phrase(qui, m) }] }
    return [] // les messages sont déjà affichés dans les échanges
  })
}
export async function lireHistorique(n: number) {
  const r = await git(dossierCoffre(), ['log', '--reverse', '--format=%an%x1f%aI%x1f%s', '--', `taches/${n}.md`])
  return r.code ? null : raconter(r.out)
}

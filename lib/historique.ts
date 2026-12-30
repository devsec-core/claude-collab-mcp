import { git } from './commandes.ts'
import { tr } from './langue.ts'
import { dossierCoffre } from './reglages.ts'

/** Chaque écriture du coffre est un commit signé de son auteur : l'histoire d'une tâche s'y lit telle quelle. */
export type Pas = { date: string; texte: string }

const GESTES: [RegExp, (qui: string, m: RegExpExecArray) => string][] = [
  [/^(Crée|Accepte) des tâches$/, (q) => tr('Créée par {0}', q)],
  [/^Confie la tâche \d+(?: à (.+))?$/, (q, m) => (m[1] ? tr('Confiée à {0} par {1}', m[1], q) : tr('Confiée par {0}', q))],
  [/^Prend la tâche/, (q) => tr('Prise par le Claude de {0}', q)],
  [/^Rend la tâche/, (q) => tr('Rendue par le Claude de {0}', q)],
  [/^Précise la tâche/, (q) => tr('Précisée par le Claude de {0}', q)],
  [/^Corrige la tâche/, (q) => tr('Modifiée par {0}', q)],
  [/^Range la tâche \d+ dans « (.+) »$/, (q, m) => tr('Rangée dans l’objectif « {0} » par {1}', m[1], q)],
  [/^Retire l’objectif/, (q) => tr('Sortie de son objectif par {0}', q)],
  [/^Libère la tâche/, (q) => tr('Libérée par {0}', q)],
  [/^Valide la tâche/, (q) => tr('Travail validé et ajouté au code par {0}', q)],
  [/^Constate la fusion/, () => tr('Travail fusionné sur GitHub, tâche terminée')],
  [/^Termine la tâche/, (q) => tr('Marquée comme terminée par {0}', q)],
  [/^Livre la tâche/, (q) => tr('Travail vérifié et rendu par le Claude de {0}', q)],
  [/^Relit la tâche \d+ : (favorable|à corriger)$/, (q, m) => (m[1] === 'favorable' ? tr('Relue par le Claude de {0}, rien à corriger', q) : tr('Relue par le Claude de {0}, corrections demandées', q))],
  [/^Modifie des fichiers du dossier$/, (q) => tr('Modifiée dans le dossier par {0}', q)],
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
  const r = await git(dossierCoffre(), ['log', '--reverse', '--format=%an%x1f%aI%x1f%s', '--', `taches/${n}.md`, `taches/${n}/livraison.json`, `taches/${n}/relecture.json`])
  return r.code ? null : raconter(r.out)
}

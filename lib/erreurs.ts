import { ErreurGitHub, HorsLigne, OutilAbsent } from './commandes.ts'
import { Refus } from './coffre.ts'
import { tr } from './langue.ts'

/** Phrase à montrer, sans détail technique. */
export function expliquerErreur(e: unknown) {
  if (e instanceof Refus) return e.message
  if (e instanceof HorsLigne) return tr('GitHub est injoignable. Vérifiez votre connexion, puis réessayez.')
  if (e instanceof OutilAbsent) return tr('{0} n’est pas installé sur cet ordinateur.', e.message === 'gh' ? 'GitHub CLI' : 'Git')
  if (e instanceof ErreurGitHub) {
    if (e.status === 401) return tr('GitHub n’est plus connecté sur cet ordinateur. Lancez « gh auth login », puis réessayez.')
    if (e.status === 403 || e.status === 404) return tr('GitHub refuse l’accès. Vérifiez votre invitation au dépôt.')
    if (e.status === 405 || e.status === 409) return tr('La fusion est impossible pour le moment, souvent à cause d’un conflit. Demandez à Claude de mettre la branche à jour.')
    return tr('GitHub n’a pas pu traiter la demande (code {0}). Réessayez.', e.status)
  }
  console.error(e instanceof Error ? e.message : 'erreur')
  return tr('La demande a échoué. Réessayez.')
}

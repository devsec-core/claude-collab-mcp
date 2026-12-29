import { ErreurGitHub, HorsLigne, OutilAbsent } from './commandes.ts'
import { Refus } from './coffre.ts'

/** Phrase à montrer, sans détail technique. */
export function expliquerErreur(e: unknown) {
  if (e instanceof Refus) return e.message
  if (e instanceof HorsLigne) return 'GitHub est injoignable. Vérifiez votre connexion, puis réessayez.'
  if (e instanceof OutilAbsent) return `${e.message === 'gh' ? 'GitHub CLI' : 'Git'} n’est pas installé sur cet ordinateur.`
  if (e instanceof ErreurGitHub) {
    if (e.status === 401) return 'GitHub n’est plus connecté sur cet ordinateur. Lancez « gh auth login », puis réessayez.'
    if (e.status === 403 || e.status === 404) return 'GitHub refuse l’accès. Vérifiez votre invitation au dépôt.'
    if (e.status === 405 || e.status === 409) return 'La fusion est impossible pour le moment, souvent à cause d’un conflit. Demandez à Claude de mettre la branche à jour.'
    return `GitHub n’a pas pu traiter la demande (code ${e.status}). Réessayez.`
  }
  console.error(e instanceof Error ? e.message : 'erreur')
  return 'La demande a échoué. Réessayez.'
}

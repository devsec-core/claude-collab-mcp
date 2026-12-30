import { randomBytes } from 'node:crypto'
import { tr } from './langue.ts'

/** Présente à Claude un texte écrit par quelqu'un. Le code change à chaque lecture : un texte ne peut pas faire croire qu'il est terminé. */
export function entourer(texte: string) {
  const code = randomBytes(6).toString('hex')
  return tr('[contenu {0}]\n{1}\n[fin du contenu {2}]', code, texte, code)
}

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { lireReglages } from './reglages.ts'

export const COOKIE = 'claude-collab'
/** Le navigateur reçoit une valeur dérivée : elle ne permet pas de se faire passer pour Claude. */
export const valeurCookie = () => createHash('sha256').update(`navigateur:${lireReglages().cle}`).digest('base64url')

const egal = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => createHash('sha256').update(v).digest())
  return timingSafeEqual(x, y)
}
export const cookieValide = (v: string | undefined) => !!v && egal(v, valeurCookie())
export const cleValide = (entete: string | null) => !!entete?.startsWith('Bearer ') && egal(entete.slice(7), lireReglages().cle)

/** Prouve aux petits programmes de l'ordinateur qu'ils parlent au vrai site, avant qu'ils n'envoient la clé. */
export const preuve = (defi: string) => createHmac('sha256', lireReglages().cle).update(`defi:${defi}`).digest('base64url')

/** `localhost` est refusé : son cookie serait envoyé aux autres sites en développement sur l'ordinateur. Refuse les autres noms de domaine qui mèneraient à cet ordinateur. */
export const hoteLocal = (h: string | null) => !!h && /^127\.0\.0\.1:\d{2,5}$/.test(h)
export const memeOrigine = (origine: string | null, hote: string | null) => hoteLocal(hote) && origine === `http://${hote}`

// Codes d'ouverture : valables une minute et une seule fois.
const g = globalThis as { __codes?: Map<string, number> }
const codes = () => (g.__codes ??= new Map())
export function creerCode() {
  const c = randomBytes(24).toString('base64url')
  codes().set(c, Date.now() + 60_000)
  return c
}
export function utiliserCode(c: string | null) {
  const fin = c ? codes().get(c) : undefined
  if (c) codes().delete(c)
  return !!fin && fin > Date.now()
}

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { changerReglages, lireReglages } from './reglages.ts'

export const COOKIE = 'claude-collab'
/** Le navigateur reçoit une valeur dérivée : elle ne permet pas de se faire passer pour Claude. */
export const valeurCookie = () => createHash('sha256').update(`navigateur:${lireReglages().cle}`).digest('base64url')

const egal = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => createHash('sha256').update(v).digest())
  return timingSafeEqual(x, y)
}
const empreinte = (v: string) => createHash('sha256').update(`telephone:${v}`).digest('base64url')
/** Sur l'ordinateur, le cookie du navigateur ; sur un téléphone, le jeton de ce téléphone. L'un ne remplace jamais l'autre. */
export const cookieValide = (v: string | undefined, hote: string | null) => {
  if (!v) return false
  if (hoteLocal(hote)) return egal(v, valeurCookie())
  return hoteTelephone(hote) && (lireReglages().appareils ?? []).some((a) => egal(empreinte(v), a.empreinte))
}
export const cleValide = (entete: string | null) => !!entete?.startsWith('Bearer ') && egal(entete.slice(7), lireReglages().cle)

/** Prouve aux petits programmes de l'ordinateur qu'ils parlent au vrai site, avant qu'ils n'envoient la clé. */
export const preuve = (defi: string) => createHmac('sha256', lireReglages().cle).update(`defi:${defi}`).digest('base64url')

/** `localhost` est refusé : son cookie serait envoyé aux autres sites en développement sur l'ordinateur. Refuse les autres noms de domaine qui mèneraient à cet ordinateur. */
export const hoteLocal = (h: string | null) => !!h && /^127\.0\.0\.1:\d{2,5}$/.test(h)
/** L'adresse ouverte aux téléphones, si la personne l'a activée. */
export function hoteTelephone(h: string | null) {
  const { telephone, port } = lireReglages()
  return !!h && !!telephone && h === `${telephone.ip}:${port}`
}
export const hoteAccepte = (h: string | null) => hoteLocal(h) || hoteTelephone(h)
export const memeOrigine = (origine: string | null, hote: string | null) => hoteAccepte(hote) && origine === `http://${hote}`

// Codes d'ouverture : valables une seule fois. Un code de téléphone n'ouvre jamais le site de l'ordinateur, ni l'inverse.
type Genre = 'ordinateur' | 'telephone'
const DUREE = { ordinateur: 60_000, telephone: 5 * 60_000 }
const g = globalThis as { __codes?: Map<string, { fin: number; genre: Genre }> }
const codes = () => (g.__codes ??= new Map())
export function creerCode(genre: Genre = 'ordinateur') {
  const c = randomBytes(24).toString('base64url')
  // Un nouveau code de téléphone annule le précédent.
  if (genre === 'telephone') oublierCodes()
  codes().set(c, { genre, fin: Date.now() + DUREE[genre] })
  return c
}
export function oublierCodes() { for (const [c, x] of codes()) if (x.genre === 'telephone') codes().delete(c) }
export function utiliserCode(c: string | null, genre: Genre = 'ordinateur') {
  const x = c ? codes().get(c) : undefined
  if (!c || x?.genre !== genre) return false
  codes().delete(c)
  return x.fin > Date.now()
}

export const MAX_APPAREILS = 5
/** Autorise un téléphone et rend son jeton, qui n'est gardé nulle part sur l'ordinateur. */
export function ajouterAppareil(navigateur: string) {
  const jeton = randomBytes(32).toString('base64url'), l = lireReglages().appareils ?? []
  if (l.length >= MAX_APPAREILS) return null
  const nom = /iPhone/.test(navigateur) ? 'iPhone' : /iPad/.test(navigateur) ? 'iPad' : /Android/.test(navigateur) ? 'Téléphone Android' : 'Autre appareil'
  changerReglages({ appareils: [...l, { id: randomBytes(8).toString('hex'), nom, empreinte: empreinte(jeton), ajoute: new Date().toISOString() }] })
  return jeton
}

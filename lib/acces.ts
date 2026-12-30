import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { changerReglages, lireReglages, type Appareil } from './reglages.ts'
import { tr } from './langue.ts'

export const COOKIE = 'claude-collab'

const egal = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => createHash('sha256').update(v).digest())
  return timingSafeEqual(x, y)
}
const empreinte = (v: string, genre: Genre = 'telephone') => createHash('sha256').update(`${genre}:${v}`).digest('base64url')
const JOUR = 86_400_000
/** Durée d'un accès, en jours. Vérifiée ici : un jeton copié ne vit pas plus longtemps que son cookie. */
export const DUREE_ACCES = { ordinateur: 180, telephone: 90 }
export const finAcces = (a: Appareil) => Date.parse(a.ajoute) + DUREE_ACCES.telephone * JOUR
export const appareilsValides = () => (lireReglages().appareils ?? []).filter((a) => Date.now() < finAcces(a))

// Dernier passage de chaque téléphone : en mémoire, et sur le disque toutes les cinq minutes au plus.
const p = globalThis as { __passages?: Map<string, number> }
const passages = () => (p.__passages ??= new Map())
export const dernierPassage = (a: Appareil) => passages().get(a.id) ?? Date.parse(a.vu ?? a.ajoute)
/** Un téléphone ouvert se signale toutes les dix secondes. */
export const estConnecte = (a: Appareil) => passages().has(a.id) && Date.now() - passages().get(a.id)! < 25_000
function noterPassage(a: Appareil) {
  const t = Date.now()
  passages().set(a.id, t)
  if (t - Date.parse(a.vu ?? a.ajoute) > 5 * 60_000) changerReglages({ appareils: lireReglages().appareils?.map((x) => (x.id === a.id ? { ...x, vu: new Date(t).toISOString() } : x)) })
}
/** Sur l'ordinateur, le cookie du navigateur ; sur un téléphone, le jeton de ce téléphone. L'un ne remplace jamais l'autre. */
export const cookieValide = (v: string | undefined, hote: string | null) => {
  if (!v) return false
  if (hoteLocal(hote)) return (lireReglages().navigateurs ?? []).some((n) => n.fin > Date.now() && egal(empreinte(v, 'ordinateur'), n.empreinte))
  const a = hoteTelephone(hote) && appareilsValides().find((x) => egal(empreinte(v), x.empreinte))
  if (a) noterPassage(a)
  return !!a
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

/** Ouvre un accès pour un navigateur de cet ordinateur. `ancien` : celui que ce même navigateur avait déjà. */
export function ajouterNavigateur(ancien?: string) {
  const jeton = randomBytes(32).toString('base64url'), t = Date.now(), vieux = ancien ? empreinte(ancien, 'ordinateur') : ''
  const l = (lireReglages().navigateurs ?? []).filter((n) => n.fin > t && n.empreinte !== vieux).slice(-7)
  changerReglages({ navigateurs: [...l, { empreinte: empreinte(jeton, 'ordinateur'), fin: t + DUREE_ACCES.ordinateur * JOUR }] })
  return jeton
}

export const MAX_APPAREILS = 5
/** Autorise un téléphone et rend son jeton, qui n'est gardé nulle part sur l'ordinateur. */
export function ajouterAppareil(navigateur: string) {
  const jeton = randomBytes(32).toString('base64url'), l = appareilsValides()
  if (l.length >= MAX_APPAREILS) return null
  const nom = /iPhone/.test(navigateur) ? 'iPhone' : /iPad/.test(navigateur) ? 'iPad' : /Android/.test(navigateur) ? tr('Téléphone Android') : tr('Autre appareil')
  changerReglages({ appareils: [...l, { id: randomBytes(8).toString('hex'), nom, empreinte: empreinte(jeton), ajoute: new Date().toISOString() }] })
  return jeton
}

import { z } from 'zod'
import { estDepot, estLogin, MAX_MEMBRES } from './config.ts'
import type { Commentaire } from './discussion.ts'
import type { Occupation } from './file.ts'
import type { Fiche } from './taches.ts'
import { tr, versFiche } from './langue.ts'

// Le coffre ne contient que du texte lisible : un en-tête « clé: valeur », puis le contenu.
type Valeur = string | number | boolean | null

export const ecrireFiche = (champs: Record<string, Valeur>, corps: string) =>
  `---\n${Object.entries(champs).map(([c, v]) => `${c}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n${corps.trim()}\n`

export function lireFiche(texte: string): { champs: Record<string, unknown>; corps: string } | null {
  const m = /^\uFEFF?---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(texte.replaceAll('\r\n', '\n'))
  if (!m) return null
  const champs: Record<string, unknown> = Object.create(null)
  for (const ligne of m[1].split('\n')) {
    const i = ligne.indexOf(':')
    if (i < 1) continue
    const v = ligne.slice(i + 1).trim()
    // Un éditeur comme Obsidian peut retirer les guillemets.
    try { champs[ligne.slice(0, i).trim()] = JSON.parse(v) } catch { champs[ligne.slice(0, i).trim()] = v }
  }
  return { champs, corps: m[2].trim() }
}

const Personne = z.object({ login: z.string().refine(estLogin), id: z.number().int().positive() })
/** Une seule ligne, sans signe invisible : ce texte est aussi lu par Claude. */
const uneLigne = (v: string) => v.replace(/[\p{C}\p{Zl}\p{Zp}\s]+/gu, ' ').trim()
export const Equipe = z.object({
  version: z.literal(1), nom: z.string().max(60).transform((v) => uneLigne(v.replace(/[«»<>]/g, ' '))).pipe(z.string().min(1)),
  code: z.string().refine(estDepot).nullable(), branche: z.string().regex(/^(?!.*(\.\.|\/\/))\w[\w./-]{0,100}$/).default('main'),
  createur: z.number().int(), ferme: z.boolean().default(false),
  membres: z.array(Personne).max(MAX_MEMBRES),
})
export type Equipe = z.infer<typeof Equipe>

/** Nom d'un objectif sur une seule ligne, ou null. */
export const lireObjectif = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, 80).trim() || null : null)
const ouNul = (v: unknown) => (estLogin(v) ? v : null)
export const texteTache = (t: Fiche) => ecrireFiche({
  titre: t.titre, responsable: t.responsable, pris: t.pris, etat: t.etat, question: t.question, objectif: t.objectif,
}, t.texte)
export function lireTacheFiche(numero: number, texte: string): Fiche | null {
  const f = lireFiche(texte)
  if (!f) return null
  const { titre, responsable, pris, etat, question, objectif } = f.champs
  return {
    numero, titre: (typeof titre === 'string' || typeof titre === 'number' ? uneLigne(String(titre)) : '').slice(0, 200) || tr('Tâche {0}', numero), texte: versFiche(f.corps.slice(0, 40_000)),
    responsable: ouNul(responsable), pris: ouNul(pris),
    etat: etat === 'finie' || etat === 'abandonnee' ? etat : 'ouverte', question: question === true, objectif: lireObjectif(objectif),
  }
}

const Fichier = z.string().min(1).max(400).refine((f) => !/[\p{C}\p{Zl}\p{Zp}]/u.test(f))
const Occupe = z.object({ tient: z.array(z.object({ f: Fichier, t: z.number() })).max(2000), attend: z.array(z.object({ f: Fichier, t: z.number(), libre: z.number().optional() })).max(2000) })
/** Les fichiers d'une tâche. Un texte abîmé compte comme vide : il ne doit pas bloquer le projet. */
export function lireOccupation(texte: string): Occupation {
  try { return Occupe.parse(JSON.parse(texte)) } catch { return { tient: [], attend: [] } }
}

// La fin d'une tâche : ce qui a été vérifié, le résumé pour la suite, et l'avis d'un autre Claude.
const Login = z.string().refine(estLogin), Le = z.string().refine((d) => !Number.isNaN(Date.parse(d)))
const Livraison = z.object({ par: Login, le: Le, sha: z.string().max(64).nullable(), commande: z.string().max(500).nullable(), constat: z.string().max(3000), relais: z.string().max(3000) })
const Relecture = z.object({ par: Login, le: Le, sha: z.string().max(64), avis: z.enum(['favorable', 'corriger']), resume: z.string().max(5000) })
/** `sha` : le travail exact qui a été vérifié, ou null sans dépôt de code. `commande` : vue réussir par ce programme, ou null. */
export type Livraison = z.infer<typeof Livraison>
export type Relecture = z.infer<typeof Relecture>
const lireJson = <T>(forme: z.ZodType<T>, texte: string | null): T | undefined => { try { return texte === null ? undefined : forme.parse(JSON.parse(texte)) } catch { return undefined } }
export const lireLivraison = (t: string | null) => lireJson(Livraison, t)
export const lireRelecture = (t: string | null) => lireJson(Relecture, t)

export const texteCommentaire = (c: Commentaire) =>
  ecrireFiche({ auteur: c.user?.login ?? null, compte: c.user?.id ?? null, date: c.created_at }, c.body)
export function lireCommentaire(id: number, texte: string): Commentaire | null {
  const f = lireFiche(texte)
  const { auteur, compte, date } = f?.champs ?? {}
  // Un numéro venu du futur bloquerait la numérotation des messages suivants.
  if (!f || id > (Date.now() + 86_400_000) * 1000 || !estLogin(auteur) || typeof compte !== 'number' || typeof date !== 'string' || Number.isNaN(Date.parse(date))) return null
  return { id, body: f.corps, created_at: date, user: { id: compte, login: auteur } }
}

/** Numéro croissant, même si l'horloge d'un ordinateur est en retard. */
export const nouvelId = (l: { id: number }[]) =>
  Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), ...l.slice(-1).map((c) => c.id + 1))

export const nomDeFichier = (v: string) =>
  v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)

/** Nom d'un document, gardé comme il est écrit. Seuls les signes refusés par un système de fichiers sont retirés. */
export function nomDeDocument(v: string) {
  const net = v.normalize('NFC').replace(/\.md$/i, '').replace(/[<>:"/\\|?*[\]#%\p{C}]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s.-]+/, '')
  const nom = [...net].slice(0, 60).join('').replace(/[\s.]+$/, '')
  return /[\p{L}\p{N}]/u.test(nom) && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(nom) ? `${nom}.md` : null
}
/** Titre à afficher. Un ancien nom comme « regles-du-site.md » devient « Regles du site ». */
export function titreDocument(nom: string) {
  const t = nom.replace(/\.md$/, '')
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(t) ? t[0].toUpperCase() + t.slice(1).replaceAll('-', ' ') : t
}
/** Deux noms trop proches pour cohabiter : même nom aux accents, espaces et majuscules près. */
export function memeDocument(a: string, b: string) {
  const [x, y] = [a, b].map((n) => nomDeFichier(n.replace(/\.md$/i, '')))
  return a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase() || (!!x && x === y && !/[^\p{Script=Latin}\p{N}\p{P}\p{Z}\p{M}\p{S}]/u.test(a + b))
}

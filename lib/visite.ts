import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { memoire } from './coffre.ts'
import { git } from './commandes.ts'
import type { Personne } from './config.ts'
import type { Message } from './discussion.ts'
import { base, dossierCoffre } from './reglages.ts'

// Ce que la personne a déjà vu, gardé sur son ordinateur : le dernier commit affiché et l'heure.
const Repere = z.object({ tete: z.string().regex(/^[0-9a-f]{40,64}$/), t: z.number() })
const Visite = Repere.extend({ depuis: Repere.optional() })
type Visite = z.infer<typeof Visite>
/** `messages` : ceux des autres et des Claude. `finies` : numéros des tâches finies par les autres. */
export type Resume = { depuis: string; messages: number[]; finies: number[] }

export const PAUSE = 30 * 60_000
const chemin = () => join(base(), 'visite.json')
const g = globalThis as { __visite?: { v?: Visite; version?: number; lecture?: Promise<string>; tete: string; ecrit: number; cle?: string; resume?: Resume | null } }
const mien = () => (g.__visite ??= { tete: '', ecrit: 0, v: relire() })
function relire() {
  try { return Visite.parse(JSON.parse(readFileSync(chemin(), 'utf8'))) } catch { return undefined }
}
function garder(v: Visite, t: number) {
  const m = mien()
  m.v = v
  m.ecrit = t
  writeFileSync(chemin(), JSON.stringify(v), { mode: 0o600 })
}

/** Une nouvelle visite commence quand le site n'a pas été regardé pendant une demi-heure. */
export function avancer(avant: Visite | undefined, tete: string, t: number): Visite {
  if (!avant) return { tete, t }
  return { tete, t, depuis: t - avant.t > PAUSE ? { tete: avant.tete, t: avant.t } : avant.depuis }
}
/** À appeler quand une page est réellement affichée. */
export async function visiter(t = Date.now()) {
  const m = mien(), version = memoire().version
  if (m.version !== version || !m.tete) {
    // Une seule lecture, partagée par les demandes qui arrivent en même temps.
    m.lecture = git(dossierCoffre(), ['rev-parse', '--verify', '--quiet', 'HEAD']).then((r) => r.out.trim())
    m.version = version
    m.tete = '?'
  }
  const tete = await m.lecture!
  if (m.version === version) m.tete = tete
  if (!tete) return undefined
  const v = avancer(m.v, tete, t)
  if (v.depuis?.t !== m.v?.depuis?.t || v.tete !== m.v?.tete || t - m.ecrit > 60_000) garder(v, t)
  else m.v = v
  return v.depuis
}
export function fermerResume() {
  const { v } = mien()
  if (v) garder({ tete: v.tete, t: v.t }, Date.now())
}

/** Ce qui est arrivé depuis un commit, ou null s'il n'y a rien à dire. */
export async function resumer(moi: Personne, depuis: z.infer<typeof Repere>, messages: Message[]): Promise<Resume | null> {
  const d = dossierCoffre(), plage = `${depuis.tete}..HEAD`
  const [ajouts, journal] = await Promise.all([
    git(d, ['diff', '--name-only', '--no-renames', '--diff-filter=A', depuis.tete, 'HEAD', '--', 'discussion']), git(d, ['log', '--format=%an%x1f%s', plage])])
  if (ajouts.code || journal.code) return null // ce commit vient d'un ancien projet
  const neufs = new Set(ajouts.out.split('\n').map((f) => Number(/^discussion\/(\d+)\.md$/.exec(f)?.[1])))
  const finies = journal.out.split('\n').flatMap((l) => {
    const [qui, titre = ''] = l.split('\x1f'), n = /^(?:Valide|Termine) la tâche (\d+)$/.exec(titre)?.[1]
    return n && qui !== moi.login ? [Number(n)] : []
  })
  const r = {
    depuis: new Date(depuis.t).toISOString(), finies: [...new Set(finies)].reverse(),
    messages: messages.filter((m) => neufs.has(m.id) && (m.genre === 'gerant' || (m.genre === 'humain' && m.auteur !== moi.login))).map((m) => m.id),
  }
  return r.finies.length || r.messages.length ? r : null
}
/** Ajoute le résumé à l'état du site. Il n'est recalculé que si quelque chose a changé. */
export async function avecResume<T extends { version: string; messages: Message[] }>(moi: Personne, etat: T) {
  const m = mien(), depuis = await visiter(), version = `${etat.version}|${depuis?.t ?? ''}`
  if (m.cle !== version) { m.resume = depuis ? await resumer(moi, depuis, etat.messages) : null; m.cle = version }
  return { ...etat, version, resume: m.resume ?? null }
}

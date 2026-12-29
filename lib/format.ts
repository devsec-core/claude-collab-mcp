import { z } from 'zod'
import { estDepot, estLogin, MAX_MEMBRES } from './config.ts'
import type { Commentaire } from './discussion.ts'
import type { Fiche } from './taches.ts'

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

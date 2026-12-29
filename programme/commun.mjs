// Partagé par l'installation et par la liaison avec Claude. Aucune dépendance.
import { spawn } from 'node:child_process'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const base = process.env.COLLAB_DOSSIER || join(homedir(), 'ClaudeCollab')
export const application = join(base, 'application')
const chemin = join(base, 'reglages.json')

export function reglages(plus) {
  let r = {}
  try { r = JSON.parse(readFileSync(chemin, 'utf8')) } catch (e) { if (e.code !== 'ENOENT') throw new Error(`Le fichier ${chemin} est illisible.`) }
  if (r.cle && !plus) return r
  r = { cle: randomBytes(32).toString('base64url'), ...r, ...plus }
  mkdirSync(base, { recursive: true, mode: 0o700 })
  const neuf = `${chemin}.${process.pid}`
  writeFileSync(neuf, JSON.stringify(r, null, 2), { mode: 0o600 })
  chmodSync(neuf, 0o600)
  renameSync(neuf, chemin)
  return r
}

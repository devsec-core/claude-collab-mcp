import { randomBytes } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Personne } from './config.ts'

/** Dossier de l'ordinateur où tout est rangé. */
export const base = () => process.env.COLLAB_DOSSIER || join(homedir(), 'ClaudeCollab')
export const dossierCoffre = () => join(base(), 'coffre')

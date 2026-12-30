import { randomBytes } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Personne } from './config.ts'
import type { Equipe } from './format.ts'
import { langueSysteme, parler, type Langue } from './langue.ts'

/** Dossier de l'ordinateur où tout est rangé. */
export const base = () => process.env.COLLAB_DOSSIER || join(homedir(), 'ClaudeCollab')
export const dossierCoffre = () => join(base(), 'coffre')

/** Un téléphone autorisé. Seule l'empreinte de son jeton est gardée. */
export type Appareil = { id: string; nom: string; empreinte: string; ajoute: string; vu?: string }
/** Réglages de cet ordinateur, jamais partagés. `cle` protège le site local des autres programmes et des autres sites. */
export type Reglages = { cle: string; moi?: Personne; projet?: { depot: string | null; fixe?: Pick<Equipe, 'code' | 'branche' | 'createur'> }; guide?: string; theme?: 'clair' | 'sombre'; langue?: Langue; port?: number; vus?: string[]
  /** Combien de tâches Claude peut enchaîner seul après une demande. Absent : il s'arrête après chacune. */
  continu?: number
  /** Projet dont cet ordinateur est déconnecté. Son dossier attend sous un autre nom. */
  pause?: { moi: Personne; nom: string; dossier: string; projet: NonNullable<Reglages['projet']> }
  /** Adresse de cet ordinateur sur le réseau où les téléphones sont acceptés. Absente : aucun accès. */
  telephone?: { ip: string }; appareils?: Appareil[]
  /** Navigateurs de cet ordinateur. Seule l'empreinte de leur jeton est gardée. */
  navigateurs?: { empreinte: string; fin: number }[] }
const chemin = () => join(base(), 'reglages.json')

export function lireReglages(): Reglages {
  try {
    const r = JSON.parse(readFileSync(chemin(), 'utf8'))
    if (typeof r.cle === 'string' && r.cle.length >= 40) { parler(r.langue); return r }
  } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT' && !(e instanceof SyntaxError)) throw e }
  return garder({ cle: randomBytes(32).toString('base64url'), langue: langueSysteme() })
}
function garder(r: Reglages) {
  mkdirSync(base(), { recursive: true, mode: 0o700 })
  const neuf = `${chemin()}.${process.pid}`
  writeFileSync(neuf, JSON.stringify(r, null, 2), { mode: 0o600 })
  chmodSync(neuf, 0o600)
  renameSync(neuf, chemin())
  parler(r.langue)
  return r
}
export const changerReglages = (plus: Partial<Reglages>) => garder({ ...lireReglages(), ...plus })

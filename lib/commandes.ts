import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { base } from './reglages.ts'

// Git et GitHub CLI utilisent la connexion déjà présente sur l'ordinateur. Aucun jeton ne passe par ce programme.
// Jamais d'option `cwd` : Windows y chercherait git.exe avant le vrai, et le coffre contient des fichiers venus d'autres personnes.

export class HorsLigne extends Error { constructor() { super('Connexion à GitHub impossible.') } }
export class OutilAbsent extends Error {}
export class ErreurGitHub extends Error {
  status: number
  constructor(status: number) { super(`GitHub a répondu ${status}`); this.status = status }
}
export class ErreurGit extends Error {}

type Sortie = { code: number; out: string; err: string }
function lancer(prog: string, args: string[], entree?: string, delai = 60_000): Promise<Sortie> {
  return new Promise((ok, ko) => {
    const p = execFile(prog, args, {
      timeout: delai, maxBuffer: 64e6, windowsHide: true,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GH_PROMPT_DISABLED: '1', NO_COLOR: '1', LC_ALL: 'C', NoDefaultCurrentDirectoryInExePath: '1' },
    }, (e, out, err) => {
      if (e && (e as NodeJS.ErrnoException).code === 'ENOENT') ko(new OutilAbsent(prog))
      else ok({ code: e ? (typeof e.code === 'number' ? e.code : 1) : 0, out, err })
    })
    p.stdin?.on('error', () => {})
    p.stdin?.end(entree ?? '')
  })
}

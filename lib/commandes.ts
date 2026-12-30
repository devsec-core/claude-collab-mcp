import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { base } from './reglages.ts'
import { tr } from './langue.ts'

// Git et GitHub CLI utilisent la connexion déjà présente sur l'ordinateur. Aucun jeton ne passe par ce programme.
// Jamais d'option `cwd` : Windows y chercherait git.exe avant le vrai, et le coffre contient des fichiers venus d'autres personnes.

export class HorsLigne extends Error { constructor() { super(tr('Connexion à GitHub impossible.')) } }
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

// Remplaçables pour les tests seulement.
const faux = () => process.env.COLLAB_GH
export const adresseGit = (depot: string) => `${process.env.COLLAB_GIT_URL || 'https://github.com'}/${depot}.git`

export async function gh<T>(chemin: string, method = 'GET', corps?: unknown): Promise<T> {
  const args = ['api', chemin, '--method', method, '-H', 'Accept: application/vnd.github+json', ...(corps === undefined ? [] : ['--input', '-'])]
  const f = faux()
  const r = await (f ? lancer(process.execPath, [f, ...args], corps === undefined ? undefined : JSON.stringify(corps)) : lancer('gh', args, corps === undefined ? undefined : JSON.stringify(corps)))
  if (r.code) {
    const m = /HTTP (\d{3})/.exec(r.err)
    if (m) throw new ErreurGitHub(Number(m[1]))
    if (/gh auth login|not logged/i.test(r.err)) throw new ErreurGitHub(401)
    throw new HorsLigne()
  }
  return (r.out.trim() ? JSON.parse(r.out) : null) as T
}
/** Droits accordés à GitHub CLI. `null` si GitHub ne les dit pas. */
export async function droitsGitHub() {
  const args = ['api', 'user', '--method', 'GET', '--include'], f = faux()
  const r = await (f ? lancer(process.execPath, [f, ...args]) : lancer('gh', args)), l = /^x-oauth-scopes:(.*)$/im.exec(r.out)
  return l ? l[1].split(',').map((x) => x.trim()).filter(Boolean) : null
}
export async function ghListe<T>(chemin: string): Promise<T[]> {
  const tout: T[] = []
  for (let page = 1; page <= 10; page++) {
    const lot = await gh<T[]>(`${chemin}${chemin.includes('?') ? '&' : '?'}per_page=100&page=${page}`)
    tout.push(...lot)
    if (lot.length < 100) break
  }
  return tout
}

export async function git(dossier: string | null, args: string[], entree?: string) {
  const reglages = {
    'core.hooksPath': join(base(), 'aucun-declencheur'), 'core.symlinks': 'false', 'core.autocrlf': 'false', 'core.fsmonitor': 'false',
    'core.longpaths': 'true', 'core.quotePath': 'false', 'commit.gpgSign': 'false', 'gc.autoDetach': 'false', 'protocol.ext.allow': 'never', 'submodule.recurse': 'false',
    // Les fichiers autorisés sont listés par « proteger », dans coffre.ts.
    'core.sparseCheckout': 'true', 'core.sparseCheckoutCone': 'false', 'sparse.expectFilesOutsideOfPatterns': 'true',
  }
  return lancer('git', [
    ...(dossier ? ['-C', dossier] : []), ...Object.entries(reglages).flatMap(([c, v]) => ['-c', `${c}=${v}`]),
    ...(process.env.COLLAB_GIT_URL ? [] : ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential']), ...args,
  ], entree)
}
/** Git dans le dossier de travail de la personne, avec ses propres réglages. */
export const gitIci = (dossier: string, args: string[]) => lancer('git', ['-C', dossier, '-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false', '-c', `core.hooksPath=${join(base(), 'aucun-declencheur')}`, ...args], undefined, 20_000)
export async function gitOk(dossier: string | null, args: string[], entree?: string) {
  const r = await git(dossier, args, entree)
  if (!r.code) return r.out
  if (/could not resolve|unable to access|timed out|connection|early EOF|Couldn't connect/i.test(r.err)) throw new HorsLigne()
  throw new ErreurGit(r.err.trim() || 'git')
}

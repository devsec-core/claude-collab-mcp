// Partagé par l'installation et par la liaison avec Claude. Aucune dépendance.
import { spawn } from 'node:child_process'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Windows cherche un programme d'abord dans le dossier courant : un « git.exe » déposé dans un projet serait lancé.
process.env.NoDefaultCurrentDirectoryInExePath = '1'

export const base = process.env.COLLAB_DOSSIER || join(homedir(), 'ClaudeCollab')
export const application = join(base, 'application')
const chemin = join(base, 'reglages.json')

const systeme = () => ((process.env.COLLAB_LANGUE || Intl.DateTimeFormat().resolvedOptions().locale).startsWith('fr') ? 'fr' : 'en')
/** Le texte dans la langue choisie sur cet ordinateur, ou dans celle du système avant la première installation. */
export function dire(fr, en) {
  let l = systeme()
  try { l = JSON.parse(readFileSync(chemin, 'utf8')).langue ?? 'fr' } catch { /* pas encore installé */ }
  return l === 'en' ? en : fr
}

export function reglages(plus) {
  let r = {}
  try { r = JSON.parse(readFileSync(chemin, 'utf8')) } catch (e) { if (e.code !== 'ENOENT') throw new Error(dire(`Le fichier ${chemin} est illisible.`, `The file ${chemin} can’t be read.`)) }
  if (r.cle && !plus) return r
  r = { cle: randomBytes(32).toString('base64url'), ...(!r.cle && { langue: systeme() }), ...r, ...plus }
  mkdirSync(base, { recursive: true, mode: 0o700 })
  const neuf = `${chemin}.${process.pid}`
  writeFileSync(neuf, JSON.stringify(r, null, 2), { mode: 0o600 })
  chmodSync(neuf, 0o600)
  renameSync(neuf, chemin)
  return r
}

const adresse = (port, suite) => `http://127.0.0.1:${port}${suite}`
/** Vrai si le site sur ce port est bien le nôtre. La clé n'est envoyée qu'après cette preuve. */
async function estNous(port, cle) {
  const defi = randomBytes(32).toString('base64url')
  try {
    const { preuve } = await (await fetch(adresse(port, `/api/preuve?defi=${defi}`), { signal: AbortSignal.timeout(15_000), redirect: 'error' })).json()
    const a = Buffer.from(String(preuve)), b = Buffer.from(createHmac('sha256', cle).update(`defi:${defi}`).digest('base64url'))
    return a.length === b.length && timingSafeEqual(a, b)
  } catch { return false }
}
export async function siteOuvert() {
  const { port, cle } = reglages()
  return port && await estNous(port, cle) ? port : null
}
export const appeler = (port, suite, corps, entetes = {}) => fetch(adresse(port, suite), {
  method: corps === undefined ? 'GET' : 'POST', body: corps, redirect: 'error',
  headers: { authorization: `Bearer ${reglages().cle}`, 'content-type': 'application/json', ...entetes },
})

const libre = (port) => new Promise((ok) => {
  const s = createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true)))
  s.listen(port, '127.0.0.1')
})
/** Lance le site s'il ne tourne pas, et rend son port. */
export async function assurerSite() {
  const deja = await siteOuvert()
  if (deja) return deja
  const { port: prefere = 4823, cle } = reglages()
  let port = 0
  for (const p of [prefere, ...Array.from({ length: 20 }, (_, i) => 4823 + i)]) if (await libre(p)) { port = p; break }
  if (!port) throw new Error(dire('Aucun port libre sur cet ordinateur.', 'No free port on this computer.'))
  if (port !== prefere || !reglages().port) reglages({ port })
  const journal = openSync(join(base, 'journal.txt'), 'w', 0o600)
  spawn(process.execPath, [join(application, 'site', 'server.js')], {
    detached: true, windowsHide: true, stdio: ['ignore', journal, journal], cwd: base,
    env: { ...process.env, NODE_ENV: 'production', PORT: String(port), HOSTNAME: '127.0.0.1', NEXT_TELEMETRY_DISABLED: '1' },
  }).unref()
  for (let i = 0; i < 100; i++) {
    await new Promise((r) => setTimeout(r, 200))
    // Un autre Claude a pu lancer le site au même moment.
    const p = await siteOuvert()
    if (p) return p
  }
  throw new Error(dire(`Le site ne démarre pas. Voir ${join(base, 'journal.txt')}`, `The site does not start. See ${join(base, 'journal.txt')}`))
}
export async function arreterSite() {
  const port = await siteOuvert()
  if (!port) return
  await appeler(port, '/api/systeme', '{"action":"arreter"}').catch(() => {})
  for (let i = 0; i < 50 && await siteOuvert(); i++) await new Promise((r) => setTimeout(r, 100))
}
export async function lienOuverture(port) {
  const { code } = await (await appeler(port, '/api/systeme', '{"action":"ouvrir"}')).json()
  return adresse(port, `/ouvrir?code=${code}`)
}

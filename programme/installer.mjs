#!/usr/bin/env node
// Installe ou met à jour le programme sur cet ordinateur, puis ouvre le site. Ne demande aucun mot de passe.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { application, arreterSite, assurerSite, base, dire, lienOuverture, reglages } from './commun.mjs'

const ici = dirname(fileURLToPath(import.meta.url))
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

if (Number(process.versions.node.split('.')[0]) < 22) { console.error(dire('Node.js 22 ou plus récent est nécessaire : https://nodejs.org', 'Node.js 22 or newer is required: https://nodejs.org')); process.exit(1) }
if (process.argv[2] === 'arreter') { await arreterSite(); console.log(dire('Le site est arrêté.', 'The site is stopped.')); process.exit(0) }

/** npm retire les dossiers node_modules d'un paquet : ils voyagent sous un autre nom. */
async function remettre(d) {
  for (const f of await readdir(d, { withFileTypes: true })) {
    if (!f.isDirectory()) continue
    const nom = f.name === '_modules_' ? 'node_modules' : f.name
    if (nom !== f.name) await rename(join(d, f.name), join(d, nom))
    await remettre(join(d, nom))
  }
}
/** Next met des clés internes dans le paquet, que tout le monde peut télécharger. Chaque ordinateur reçoit les siennes. */
async function renouveler(d) {
  const { preview } = JSON.parse(await readFile(join(d, 'prerender-manifest.json'), 'utf8'))
  const cles = Object.values(preview).map((v) => [v, randomBytes(v.length).toString('hex').slice(0, v.length)])
  const parcourir = (x) => readdir(x, { withFileTypes: true }).then((l) => Promise.all(l.map(async (f) => {
    const c = join(x, f.name)
    if (f.isDirectory()) return f.name === 'static' ? undefined : parcourir(c)
    if (!/\.(js|json)$/.test(f.name)) return
    const t = await readFile(c, 'utf8')
    if (cles.some(([v]) => t.includes(v))) await writeFile(c, cles.reduce((a, [v, n]) => a.replaceAll(v, n), t))
  })))
  await parcourir(d)
}
/** Ailleurs que sous Windows, tout le monde voit les commandes lancées : le lien passe par un fichier privé. */
async function page(lien) {
  const f = join(base, 'ouvrir.html')
  await rm(f, { force: true })
  await writeFile(f, `<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="refresh" content="0;url=${lien}">`, { mode: 0o600 })
  return f
}
try {
  console.log(dire('Installation de Claude Collab Mcp...', 'Installing Claude Collab Mcp...'))
  reglages()
  await mkdir(base, { recursive: true })
  const neuf = `${application}-neuf`, vieux = `${application}-ancien`
  for (const d of [neuf, vieux]) await rm(d, { recursive: true, force: true })
  await cp(join(ici, 'site'), join(neuf, 'site'), { recursive: true })
  await remettre(join(neuf, 'site'))
  await renouveler(join(neuf, 'site', '.next'))
  for (const f of ['commun.mjs', 'mcp.mjs', 'brancher.mjs', 'declencheurs.json']) await cp(join(ici, f), join(neuf, f))
  for (let i = 0; ; i++) {
    await arreterSite()
    try { if (existsSync(application)) await rename(application, vieux); await rename(neuf, application); break }
    catch (e) { if (existsSync(vieux) && !existsSync(application)) await rename(vieux, application); if (i > 20) throw e; await pause(300) }
  }
  await rm(vieux, { recursive: true, force: true })
  const lien = await lienOuverture(await assurerSite())
  console.log(dire(`Le site s'ouvre dans votre navigateur. Sinon, ouvrez ce lien dans la minute :\n${lien}`, `The site is opening in your browser. If not, open this link within a minute:\n${lien}`))
  if (!process.env.COLLAB_SANS_NAVIGATEUR) {
    const [prog, ...a] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', lien] : [process.platform === 'darwin' ? 'open' : 'xdg-open', await page(lien)]
    spawn(prog, a, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref()
  }
} catch (e) { console.error(dire(`L'installation a échoué : ${e.message}`, `The installation failed: ${e.message}`)); process.exit(1) }

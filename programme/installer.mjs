#!/usr/bin/env node
// Installe ou met à jour le programme sur cet ordinateur, puis ouvre le site. Ne demande aucun mot de passe.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { application, arreterSite, assurerSite, base, lienOuverture, reglages } from './commun.mjs'

const ici = dirname(fileURLToPath(import.meta.url))
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

if (Number(process.versions.node.split('.')[0]) < 22) { console.error('Node.js 22 ou plus récent est nécessaire : https://nodejs.org'); process.exit(1) }
if (process.argv[2] === 'arreter') { await arreterSite(); console.log('Le site est arrêté.'); process.exit(0) }

/** npm retire les dossiers node_modules d'un paquet : ils voyagent sous un autre nom. */
async function remettre(d) {
  for (const f of await readdir(d, { withFileTypes: true })) {
    if (!f.isDirectory()) continue
    const nom = f.name === '_modules_' ? 'node_modules' : f.name
    if (nom !== f.name) await rename(join(d, f.name), join(d, nom))
    await remettre(join(d, nom))
  }
}
try {
  console.log('Installation de Claude Collab Mcp...')
  reglages()
  await mkdir(base, { recursive: true })
  const neuf = `${application}-neuf`, vieux = `${application}-ancien`
  for (const d of [neuf, vieux]) await rm(d, { recursive: true, force: true })
  await cp(join(ici, 'site'), join(neuf, 'site'), { recursive: true })
  await remettre(join(neuf, 'site'))
  for (const f of ['commun.mjs', 'mcp.mjs', 'brancher.mjs', 'declencheurs.json']) await cp(join(ici, f), join(neuf, f))
  for (let i = 0; ; i++) {
    await arreterSite()
    try { if (existsSync(application)) await rename(application, vieux); await rename(neuf, application); break }
    catch (e) { if (existsSync(vieux) && !existsSync(application)) await rename(vieux, application); if (i > 20) throw e; await pause(300) }
  }
  await rm(vieux, { recursive: true, force: true })
  const lien = await lienOuverture(await assurerSite())
  console.log(`Le site s'ouvre dans votre navigateur. Sinon, ouvrez ce lien dans la minute :\n${lien}`)
  if (!process.env.COLLAB_SANS_NAVIGATEUR) {
    const [prog, ...a] = process.platform === 'win32' ? ['rundll32', 'url.dll,FileProtocolHandler', lien] : [process.platform === 'darwin' ? 'open' : 'xdg-open', lien]
    spawn(prog, a, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref()
  }
} catch (e) { console.error(`L'installation a échoué : ${e.message}`); process.exit(1) }

// Prépare le paquet servi par le site public, après « next build ».
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { VERSION } from '../lib/config.ts'
import { licences } from './licences.mjs'

const racine = join(import.meta.dirname, '..'), next = join(racine, '.next'), sortie = join(next, 'paquet'), p = join(sortie, 'package')
if (!existsSync(join(next, 'standalone', 'server.js'))) throw new Error('Lancez « npm run build » avant.')
rmSync(sortie, { recursive: true, force: true })
mkdirSync(p, { recursive: true })
cpSync(join(next, 'standalone'), join(p, 'site'), { recursive: true, dereference: true })
cpSync(join(next, 'static'), join(p, 'site', '.next', 'static'), { recursive: true })
// Rien d'autre que le programme ne doit partir avec le paquet.
for (const f of readdirSync(join(p, 'site'))) if (!['.next', 'node_modules', 'package.json', 'server.js'].includes(f)) rmSync(join(p, 'site', f), { recursive: true, force: true })
// Next écrit le chemin du dossier de construction dans ses fichiers : il ne regarde personne.
const chemins = [racine, racine.replaceAll('\\', '/'), racine.replaceAll('\\', '\\\\')]
const parcourir = (d) => { for (const f of readdirSync(d)) {
  const c = join(d, f)
  if (/^\.env|\.(pem|key)$|\.map$/.test(f)) { rmSync(c, { recursive: true }); continue }
  if (!lstatSync(c).isDirectory()) {
    const avant = readFileSync(c, 'utf8')
    const apres = chemins.reduce((t, x) => t.replaceAll(x, '.'), avant)
    if (apres !== avant) writeFileSync(c, apres)
    if (apres.includes(homedir().split(/[\\/]/).at(-1) + '\\') || /ghp_|gho_|github_pat_/.test(apres)) throw new Error(`Information personnelle dans ${c}`)
    continue
  }
  parcourir(c)
  if (f === 'node_modules') renameSync(c, join(d, '_modules_'))
} }
parcourir(join(p, 'site'))
for (const f of ['installer.mjs', 'commun.mjs', 'mcp.mjs', 'brancher.mjs']) cpSync(join(import.meta.dirname, f), join(p, f))
cpSync(join(racine, 'lib', 'declencheurs.json'), join(p, 'declencheurs.json'))
for (const f of ['LICENSE', 'NOTICE']) cpSync(join(racine, f), join(p, f))
writeFileSync(join(p, 'THIRD-PARTY-LICENSES.txt'), licences(racine))
writeFileSync(join(p, 'package.json'), JSON.stringify({ name: 'claude-collab-mcp', version: VERSION, license: 'Apache-2.0', type: 'module', bin: { 'claude-collab-mcp': 'installer.mjs' }, engines: { node: '>=22' } }, null, 2))
const site = join(racine, 'site')
for (const f of readdirSync(site)) if (f.endsWith('.tgz')) rmSync(join(site, f))
const nom = `claude-collab-mcp-${VERSION}.tgz`
// Chemins relatifs : tar de Git Bash prend « C: » pour le nom d'un ordinateur.
const t = spawnSync('tar', ['-czf', nom, 'package'], { cwd: sortie, stdio: 'inherit' })
if (t.status) process.exit(1)
cpSync(join(sortie, nom), join(site, nom))
// La commande télécharge le fichier joint à la version sur GitHub : créer cette version avant de mettre le site en ligne.
for (const page of [join(site, 'index.html'), join(site, 'en', 'index.html'), join(racine, 'README.md')])
  writeFileSync(page, readFileSync(page, 'utf8').replace(/v\d+\.\d+\.\d+\/claude-collab-mcp-\d+\.\d+\.\d+\.tgz/g, `v${VERSION}/${nom}`))
console.log(`${nom} : ${(statSync(join(site, nom)).size / 1e6).toFixed(1)} Mo`)

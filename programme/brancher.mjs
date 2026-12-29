// À lancer dans le dossier de travail : y branche Claude Code, sans rien ajouter au dépôt Git.
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { application, appeler, assurerSite, dire } from './commun.mjs'

const NOM = 'claude-collab-mcp', ANCIENS = ['saas-collab-mcp', NOM]
const fin = (t) => { console.error(t); process.exit(1) }
const git = (...a) => spawnSync('git', a, { encoding: 'utf8' })

const racine = resolve(git('rev-parse', '--show-toplevel').stdout?.trim() || process.cwd())
if (racine === resolve(homedir())) fin(dire('Lancez cette commande dans le dossier de votre projet, pas dans votre dossier personnel.', 'Run this command in your project folder, not in your home folder.'))
const { code } = await (await appeler(await assurerSite(), '/api/systeme')).json()
const origine = git('-C', racine, 'remote', 'get-url', 'origin').stdout?.trim() ?? ''
if (code && !origine.toLowerCase().replace(/\.git$/, '').endsWith(code.toLowerCase())) fin(dire(`Ce dossier n'est pas une copie du dépôt ${code}. Placez-vous dans le bon dossier, puis recommencez.`, `This folder is not a copy of the repository ${code}. Go to the right folder, then try again.`))

// Déclencheurs du graphique, sans toucher aux réglages déjà présents.
const cible = join(racine, '.claude', 'settings.local.json')
let reglages = {}
if (existsSync(cible)) try { reglages = JSON.parse(readFileSync(cible, 'utf8')) } catch { fin(dire(`${cible} est illisible. Corrigez-le, puis recommencez.`, `${cible} can’t be read. Fix it, then try again.`)) }
const hooks = reglages.hooks ??= {}, ajouts = JSON.parse(readFileSync(join(application, 'declencheurs.json'), 'utf8')).hooks
for (const [nom, groupes] of Object.entries(ajouts))
  hooks[nom] = [...(hooks[nom] ?? []).filter((g) => !g.hooks?.some((h) => ANCIENS.includes(h.server))), ...groupes]
mkdirSync(dirname(cible), { recursive: true })
writeFileSync(cible, `${JSON.stringify(reglages, null, 2)}\n`)
const exclus = git('-C', racine, 'rev-parse', '--path-format=absolute', '--git-path', 'info/exclude').stdout?.trim()
if (exclus && git('-C', racine, 'check-ignore', '-q', '.claude/settings.local.json').status === 1) {
  mkdirSync(dirname(exclus), { recursive: true })
  appendFileSync(exclus, '\n/.claude/settings.local.json\n')
}

// Claude Code donne son propre programme à ses commandes. Sinon, celui du terminal, ou le paquet officiel.
const direct = process.env.CLAUDE_CODE_EXECPATH, win = process.platform === 'win32'
const [prog, debut, shell] = direct && existsSync(direct) ? [direct, [], false]
  : spawnSync('claude', ['--version'], { shell: win }).status === 0 ? ['claude', [], win] : ['npx', ['--yes', '@anthropic-ai/claude-code'], win]
const claude = (...a) => spawnSync(prog, [...debut, ...(shell ? a.map((x) => `"${x}"`) : a)], { cwd: racine, encoding: 'utf8', shell })
claude('mcp', 'remove', '--scope', 'local', NOM)
const r = claude('mcp', 'add', '--scope', 'local', NOM, '--', process.execPath, join(application, 'mcp.mjs'))
if (r.status !== 0) fin(`${dire("Claude Code n'a pas pu être branché.", 'Claude Code could not be connected.')}\n${r.stderr || r.stdout || ''}`)
console.log(dire(`Claude est branché dans ${racine}. Ouvrez une nouvelle session Claude Code dans ce dossier.`, `Claude is connected in ${racine}. Open a new Claude Code session in this folder.`))

// Faux « gh » pour les tests : un fichier d'état partagé et de vrais dépôts Git locaux.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const { COLLAB_FAUX_DOSSIER: D, COLLAB_FAUX_MOI: MOI } = process.env
const [, , , chemin, , methode] = process.argv
if (existsSync(join(D, `coupure-${MOI}`))) { console.error('error connecting to api.github.com'); process.exit(1) }
const verrou = join(D, 'verrou')
for (;;) try { mkdirSync(verrou); break } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10) }
const sortir = (code, v) => { rmdirSync(verrou); if (code >= 400) { console.error(`gh: erreur (HTTP ${code})`); process.exit(1) } if (v !== undefined) console.log(JSON.stringify(v)); process.exit(0) }
const f = join(D, 'etat.json'), e = existsSync(f) ? JSON.parse(readFileSync(f)) : { comptes: { alice: 1, bob: 2, carla: 3 }, depots: {}, invitations: [], pulls: {}, n: 100 }
const garder = () => writeFileSync(f, JSON.stringify(e))
const corps = ['POST', 'PUT', 'PATCH'].includes(methode) ? JSON.parse(readFileSync(0, 'utf8') || 'null') : null
const [route, q = ''] = chemin.split('?'), page = Number(new URLSearchParams(q).get('page') ?? 1), git = (d, ...a) => spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' })
const id = (l) => (e.comptes[l] ??= ++e.n), vue = (d) => ({ full_name: d.nom, owner: { id: id(d.nom.split('/')[0]) }, topics: d.sujets, default_branch: 'main', archived: false, permissions: { push: true } })
const bare = (nom) => join(D, `${nom}.git`)
if (page > 1) sortir(200, [])
if (route === 'repos/devsec-core/claude-collab-mcp/releases/latest' && process.env.COLLAB_FAUX_VERSION) sortir(200, { tag_name: process.env.COLLAB_FAUX_VERSION })
if (route === 'user' && process.argv.includes('--include')) { console.log(`HTTP/2.0 200 OK\nX-Oauth-Scopes: ${existsSync(join(D, 'sans-droit')) ? 'repo' : 'delete_repo, repo'}\n`); sortir(200, {}) }
if (route === 'user') sortir(200, { login: MOI, id: id(MOI) })
if (route === 'user/repos' && methode === 'GET') sortir(200, Object.values(e.depots).filter((d) => d.acces.includes(MOI)).map(vue))
if (route === 'user/repos') {
  const nom = `${MOI}/${corps.name}`
  if (e.depots[nom]) sortir(422)
  if (!corps.private) sortir(500)
  mkdirSync(join(D, MOI), { recursive: true }); spawnSync('git', ['init', '-q', '--bare', '-b', 'main', bare(nom)])
  if (corps.auto_init) { const t = git(bare(nom), 'mktree').stdout.trim(); git(bare(nom), 'update-ref', 'refs/heads/main', git(bare(nom), '-c', 'user.name=x', '-c', 'user.email=x@x', 'commit-tree', t, '-m', 'x').stdout.trim()) }
  e.depots[nom] = { nom, sujets: [], acces: [MOI] }; garder(); sortir(201, vue(e.depots[nom]))
}
if (route === 'user/repository_invitations') sortir(200, e.invitations.filter((i) => i.pour === MOI).map((i) => ({ id: i.id, repository: { full_name: i.depot }, inviter: { login: i.par } })))
let m
if ((m = /^user\/(\d+)$/.exec(route))) { const l = Object.keys(e.comptes).find((c) => e.comptes[c] === Number(m[1])); l ? sortir(200, { login: l, id: Number(m[1]) }) : sortir(404) }
if ((m = /^user\/repository_invitations\/(\d+)$/.exec(route))) {
  const i = e.invitations.find((x) => x.id === Number(m[1]) && x.pour === MOI)
  if (!i) sortir(404)
  e.depots[i.depot].acces.push(MOI); e.invitations = e.invitations.filter((x) => x !== i); garder(); sortir(204)
}
m = /^repos\/([^/]+\/[^/]+)(?:\/(.*))?$/.exec(route)
const d = m && e.depots[m[1]], suite = m?.[2]
if (!d || !d.acces.includes(MOI)) sortir(404)
if (!suite && methode === 'DELETE') { if (!d.nom.startsWith(`${MOI}/`) || existsSync(join(D, 'sans-droit'))) sortir(403); delete e.depots[d.nom]; rmSync(bare(d.nom), { recursive: true, force: true }); garder(); sortir(204) }
if (!suite) sortir(200, vue(d))
if (suite === 'topics') { d.sujets = corps.names; garder(); sortir(200, {}) }
if (suite === 'contents/equipe.json') { const r = git(bare(d.nom), 'show', 'main:equipe.json'); if (r.status) sortir(404); sortir(200, { content: Buffer.from(r.stdout).toString('base64') }) }
if (suite === 'invitations') sortir(200, e.invitations.filter((i) => i.depot === d.nom).map((i) => ({ id: i.id, invitee: { login: i.pour } })))
if (suite.startsWith('invitations/')) { e.invitations = e.invitations.filter((i) => i.id !== Number(suite.split('/')[1])); garder(); sortir(204) }
if (suite === 'collaborators') sortir(200, d.acces.map((l) => ({ id: id(l), login: l })))
if (suite.startsWith('collaborators/')) {
  if (!d.nom.startsWith(`${MOI}/`)) sortir(403)
  const l = suite.split('/')[1]
  if (methode === 'DELETE') d.acces = d.acces.filter((x) => x !== l)
  else { if (l === 'inconnu') sortir(404); if (!d.acces.includes(l)) e.invitations.push({ id: ++e.n, depot: d.nom, pour: l, par: MOI }) }
  garder(); sortir(204)
}
if (suite === 'pulls' && q.includes('state=closed')) sortir(200, e.fusionnes?.[d.nom] ?? [])
if (suite === 'pulls' && methode === 'POST') {
  const l = (e.pulls[d.nom] ??= []), r = git(bare(d.nom), 'rev-parse', `refs/heads/${corps.head}`), sha = r.stdout.trim()
  if (r.status || sha === git(bare(d.nom), 'rev-parse', `refs/heads/${corps.base}`).stdout.trim() || l.some((p) => p.head.ref === corps.head)) sortir(422)
  const p = { number: ++e.n, title: corps.title, body: corps.body, html_url: `https://github.com/${d.nom}/pull/${e.n}`, draft: false, user: { id: id(MOI), login: MOI }, head: { ref: corps.head, sha, repo: { full_name: d.nom } }, base: { ref: corps.base } }
  l.push(p); garder(); sortir(201, p)
}
if (suite === 'pulls') sortir(200, e.pulls[d.nom] ?? [])
if (/^pulls\/\d+\/files$/.test(suite)) sortir(200, [{ filename: 'app/page.tsx', additions: 3, deletions: 1 }])
if (/^pulls\/\d+\/merge$/.test(suite)) { const n = Number(suite.split('/')[1]); if (e.pulls[d.nom].find((p) => p.number === n).head.sha !== corps.sha) sortir(409); e.pulls[d.nom] = e.pulls[d.nom].filter((p) => p.number !== n); garder(); sortir(200, {}) }
if (suite.startsWith('git/ref/heads/')) { const r = git(bare(d.nom), 'rev-parse', suite.replace('git/ref/', 'refs/')); r.status ? sortir(404) : sortir(200, { object: { sha: r.stdout.trim() } }) }
if (suite.startsWith('git/trees/')) { const r = git(bare(d.nom), 'ls-tree', '-r', '-z', decodeURIComponent(suite.slice(10))); if (r.status) sortir(409); sortir(200, { truncated: false, tree: r.stdout.split('\0').filter(Boolean).map((l) => ({ type: l.split(' ')[1], path: l.split('\t')[1] })) }) }
if (suite === 'git/refs') { const r = git(bare(d.nom), 'update-ref', corps.ref, corps.sha, '0'.repeat(40)); r.status ? sortir(422) : sortir(201, {}) }
if (suite.startsWith('git/refs/')) { git(bare(d.nom), 'update-ref', '-d', suite.replace('git/', '')); sortir(204) }
sortir(404)

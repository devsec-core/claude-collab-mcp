import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { createServer, request, type IncomingHttpHeaders } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
process.env.COLLAB_DOSSIER = mkdtempSync(join(tmpdir(), 'collab-'))
process.env.COLLAB_LANGUE = 'fr'
const { dernierPassage, estConnecte, ajouterNavigateur, cleValide, ajouterAppareil, cookieValide, creerCode, hoteAccepte, hoteLocal, MAX_APPAREILS, oublierCodes, memeOrigine, utiliserCode } = await import('../lib/acces.ts')
const { estDepot, estLogin } = await import('../lib/config.ts')
const { Equipe, lireCommentaire, lireFiche, lireTacheFiche, nomDeFichier, texteTache } = await import('../lib/format.ts')
const { changerReglages, lireReglages } = await import('../lib/reglages.ts')
const { adressesPrivees, estPrivee, relayer } = await import('../lib/telephone.ts')
const { lireNumero, refusValidation, versTaches } = await import('../lib/taches.ts')
type Pull = import('../lib/taches.ts').Pull
type Fiche = import('../lib/taches.ts').Fiche

const pull = (n: number, plus = {}): Pull => ({
  number: 50 + n, title: '', body: '', html_url: '', draft: false, user: { id: 1, login: 'a' },
  head: { ref: `tache/${n}`, sha: 'abc', repo: { full_name: 'o/r' } }, base: { ref: 'main' }, ...plus,
})
const fiche = (numero: number, plus = {}): Fiche => ({ numero, titre: 't', texte: 'x', responsable: null, pris: null, etat: 'ouverte', question: false, objectif: null, ...plus })

test('seul le site de cet ordinateur est accepté comme hôte et origine', () => {
  assert.ok(hoteLocal('127.0.0.1:4823'))
  for (const h of ['pirate.fr:4823', 'localhost:4823', '127.0.0.1.pirate.fr:4823', '127.0.0.1', '', null]) assert.ok(!hoteLocal(h))
  assert.ok(memeOrigine('http://127.0.0.1:4823', '127.0.0.1:4823'))
  for (const o of ['http://127.0.0.1:3000', 'https://127.0.0.1:4823', 'null', null]) assert.ok(!memeOrigine(o, '127.0.0.1:4823'))
})
test('la clé, le cookie et le code d’ouverture ne se remplacent pas', () => {
  const { cle } = lireReglages(), pc = '127.0.0.1:4823', nav = ajouterNavigateur()
  assert.ok(cleValide(`Bearer ${cle}`)); assert.ok(cookieValide(nav, pc))
  assert.ok(!cleValide(`Bearer ${nav}`)); assert.ok(!cleValide(cle)); assert.ok(!cookieValide(cle, pc)); assert.ok(!cookieValide(undefined, pc))
  const c = creerCode()
  assert.ok(utiliserCode(c)); assert.ok(!utiliserCode(c)); assert.ok(!utiliserCode('faux')); assert.ok(!utiliserCode(null))
})
test('les noms venus de l’extérieur ne deviennent ni option ni chemin', () => {
  for (const v of ['--upload-pack=x/y', 'a/..', 'a/b/c', '../b', 'a b/c', 5]) assert.ok(!estDepot(v), String(v))
  assert.ok(estDepot('alice/site-de-recettes'))
  for (const v of ['-a', 'a/b', 'a..', '']) assert.ok(!estLogin(v))
  assert.equal(nomDeFichier('../../Règles du Projet.md'), 'regles-du-projet-md')
})
test('une tâche se relit à l’identique et un en-tête piégé reste du texte', () => {
  const f = fiche(3, { titre: 'a"\n---\npris: "pirate"', texte: 'Résultat : ok\n---\nautre', question: true })
  assert.deepEqual(lireTacheFiche(3, texteTache(f)), { ...f, titre: 'a" --- pris: "pirate"' })
  assert.equal(lireTacheFiche(3, 'sans en-tête'), null)
  assert.equal(lireFiche('---\n__proto__: {"x":1}\n---\n')!.champs.x, undefined)
  assert.equal(lireTacheFiche(1, '---\ntitre: libre\npris: ../x\n---\ncorps')!.pris, null)
  assert.equal(lireCommentaire(1, '---\nauteur: "a"\n---\nx'), null)
})
test('une équipe a dix personnes au plus', () => {
  const e = (n: number) => ({ version: 1, nom: 'x', code: null, createur: 1, membres: Array.from({ length: n }, (_, i) => ({ id: i + 1, login: `p${i}` })) })
  assert.ok(Equipe.safeParse(e(10)).success); assert.ok(!Equipe.safeParse(e(11)).success)
})
test('l’état d’une tâche suit sa réservation et son travail à relire', () => {
  const t = versTaches([fiche(1), fiche(2, { pris: 'a' }), fiche(3, { pris: 'a' }), fiche(4, { etat: 'finie' }), fiche(5, { etat: 'abandonnee' }), fiche(6)],
    [pull(3), pull(6, { head: { ref: 'tache/6', sha: 'z', repo: { full_name: 'intrus/r' } } })], 'o/r')
  assert.deepEqual(t.map((x) => x.etat), ['a-faire', 'en-cours', 'a-valider', 'termine', 'a-faire'])
})
test('on ne valide ni une version non relue, ni son propre travail, sauf si l’on est seul', () => {
  assert.equal(refusValidation(pull(1), 2, 'abc'), null)
  assert.match(refusValidation(pull(1), 1, 'abc')!, /propre travail/)
  assert.equal(refusValidation(pull(1), 1, 'abc', true), null)
  assert.match(refusValidation(pull(1), 2, 'vieux')!, /a changé/)
  assert.ok(refusValidation(pull(1, { draft: true }), 2, 'abc')); assert.ok(refusValidation(null, 2, 'abc'))
})
test('un numéro de tâche ne peut pas modifier le chemin appelé', () => {
  assert.equal(lireNumero('12'), 12)
  for (const v of ['0', '1/../2', '-1', '1e3', '', null]) assert.equal(lireNumero(v), null)
})

const PC = '127.0.0.1:4823', TEL = '192.168.1.20:4823'
test('aucun téléphone n’est accepté tant que l’accès n’est pas activé', () => {
  changerReglages({ port: 4823, telephone: undefined, appareils: [] })
  assert.ok(!hoteAccepte(TEL)); assert.ok(!memeOrigine(`http://${TEL}`, TEL)); assert.ok(!cookieValide(ajouterNavigateur(), TEL))
})
test('un téléphone a son propre jeton, limité à son adresse et retirable', () => {
  changerReglages({ port: 4823, telephone: { ip: '192.168.1.20' }, appareils: [] })
  assert.ok(hoteAccepte(TEL)); assert.ok(memeOrigine(`http://${TEL}`, TEL))
  for (const h of ['192.168.1.21:4823', '192.168.1.20:4824', '192.168.1.20', 'pirate.fr:4823']) assert.ok(!hoteAccepte(h), h)
  assert.ok(!memeOrigine(`http://${PC}`, TEL)); assert.ok(!memeOrigine(`http://${TEL}`, PC))
  const jeton = ajouterAppareil('iPhone')!
  assert.ok(cookieValide(jeton, TEL)); assert.ok(!cookieValide(jeton, PC)); assert.ok(!cookieValide(ajouterNavigateur(), TEL)); assert.ok(!cleValide(`Bearer ${jeton}`))
  const [a] = lireReglages().appareils!
  assert.ok(estConnecte(a)); assert.ok(Date.now() - dernierPassage(a) < 5000)
  changerReglages({ appareils: [{ ...a, vu: new Date(Date.now() - 9 * 60_000).toISOString() }] })
  assert.ok(cookieValide(jeton, TEL)); assert.ok(Date.now() - Date.parse(lireReglages().appareils![0].vu!) < 5000, 'le passage est gardé sur le disque')
  const inconnu = { ...a, id: 'autre', vu: '2026-01-02T03:04:05.000Z' }
  assert.ok(!estConnecte(inconnu)); assert.equal(dernierPassage(inconnu), Date.parse(inconnu.vu))
  assert.equal(a.nom, 'iPhone'); assert.ok(!JSON.stringify(lireReglages()).includes(jeton)); assert.ok(!cookieValide(a.empreinte, TEL))
  while (ajouterAppareil('x'));
  assert.equal(lireReglages().appareils!.length, MAX_APPAREILS)
  changerReglages({ appareils: lireReglages().appareils!.filter((x) => x.id !== a.id) })
  assert.ok(!cookieValide(jeton, TEL))
})
test('un code de téléphone sert une fois et n’ouvre pas l’ordinateur', () => {
  const vieux = creerCode('telephone'), c = creerCode('telephone'), pc = creerCode()
  assert.ok(!utiliserCode(vieux, 'telephone')); assert.ok(!utiliserCode(c)); assert.ok(!utiliserCode(pc, 'telephone'))
  assert.ok(utiliserCode(c, 'telephone')); assert.ok(!utiliserCode(c, 'telephone'))
  const d = creerCode('telephone')
  oublierCodes()
  assert.ok(!utiliserCode(d, 'telephone')); assert.ok(utiliserCode(pc))
})
test('seule une vraie adresse de réseau privé est ouverte', () => {
  for (const ip of ['192.168.1.20', '10.0.0.4', '172.16.0.9', '172.31.2.2']) assert.ok(estPrivee(ip), ip)
  for (const ip of ['8.8.8.8', '172.32.0.1', '169.254.1.1', '127.0.0.1', '0.0.0.0', '192.168.1.20.pirate.fr', '100.64.0.1', '']) assert.ok(!estPrivee(ip), ip)
  const carte = (address: string) => [{ address, family: 'IPv4' as const, internal: false, netmask: '', mac: '', cidr: null }]
  assert.deepEqual(adressesPrivees({ 'Wi-Fi': carte('192.168.1.20'), 'vEthernet (WSL)': carte('172.29.192.1'), Tailscale: carte('169.254.83.107') }), ['192.168.1.20'])
})
test('le relais refuse les visiteurs et les adresses inconnus, et retire les en-têtes de confiance', async () => {
  let recu: IncomingHttpHeaders | undefined
  const site = createServer((q, r) => { recu = q.headers; r.end('ok') })
  await new Promise<void>((ok) => site.listen(0, '127.0.0.1', ok))
  const vers = (site.address() as { port: number }).port, relais = relayer('192.168.1.20', 4823, vers)
  let visiteur = '192.168.1.50'
  relais.prependListener('connection', (s) => Object.defineProperty(s, 'remoteAddress', { get: () => visiteur }))
  await new Promise<void>((ok) => relais.listen(0, '127.0.0.1', ok))
  const appel = (host: string) => new Promise<number>((ok, non) => request({ port: (relais.address() as { port: number }).port, host: '127.0.0.1', agent: false,
    headers: { host, authorization: 'Bearer x', 'x-forwarded-host': PC, 'x-middleware-subrequest': 'proxy', 'next-action': 'a' } }, (r) => { r.resume(); ok(r.statusCode!) }).on('error', non).end())
  try {
    assert.equal(await appel(TEL), 200)
    assert.equal(recu!.host, TEL); assert.equal(recu!['next-action'], 'a')
    for (const n of ['authorization', 'x-forwarded-host', 'x-middleware-subrequest']) assert.equal(recu![n], undefined, n)
    recu = undefined
    assert.equal(await appel(PC), 421); assert.equal(await appel('pirate.fr:4823'), 421)
    visiteur = '8.8.8.8'
    assert.equal(await appel(TEL), 421); assert.equal(recu, undefined)
  } finally { relais.close(); site.close() }
})

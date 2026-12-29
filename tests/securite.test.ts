import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
process.env.COLLAB_DOSSIER = mkdtempSync(join(tmpdir(), 'collab-'))
const { cleValide, cookieValide, creerCode, hoteLocal, memeOrigine, utiliserCode, valeurCookie } = await import('../lib/acces.ts')
const { estDepot, estLogin } = await import('../lib/config.ts')
const { Equipe, lireCommentaire, lireFiche, lireTacheFiche, nomDeFichier, texteTache } = await import('../lib/format.ts')
const { lireReglages } = await import('../lib/reglages.ts')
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
  const { cle } = lireReglages()
  assert.ok(cleValide(`Bearer ${cle}`)); assert.ok(cookieValide(valeurCookie()))
  assert.ok(!cleValide(`Bearer ${valeurCookie()}`)); assert.ok(!cleValide(cle)); assert.ok(!cookieValide(cle)); assert.ok(!cookieValide(undefined))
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
  assert.deepEqual(lireTacheFiche(3, texteTache(f)), f)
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

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { VERSION } from '../lib/config.ts'
import { astuces, dejaLues, etapesDepuis, guide } from '../lib/guide.ts'

const lire = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
test('chaque outil de Claude et chaque écran est expliqué dans le guide', () => {
  const outils = [...lire('lib/mcp.ts').matchAll(/registerTool\('(\w+)'/g)].map((m) => m[1]).sort()
  assert.deepEqual(guide.flatMap((e) => e.outils).sort(), outils)
  const vues = /type Vue = ([^\n]+)/.exec(lire('app/entete.tsx'))![1].match(/\w+/g)!.sort()
  assert.deepEqual(guide.flatMap((e) => e.vues).sort(), vues)
})
test('la version suit la dernière nouveauté du guide', () => {
  // Le dernier chiffre est celui des corrections, qui n'ont pas d'étape dans le guide.
  const serie = (v: string) => v.split('.').slice(0, 2).join('.')
  assert.equal(serie(guide.map((e) => e.version).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)!), serie(VERSION))
})
test('quatre étapes la première fois, puis seulement les nouveautés', () => {
  assert.deepEqual(etapesDepuis(undefined).map((e) => e.id), ['coffre', 'claude', 'discussion', 'taches'])
  assert.ok(guide.every((e) => e.depart || e.page), 'chaque étape est montrée quelque part')
  assert.equal(etapesDepuis('0.9.0').length, guide.length)
  assert.equal(etapesDepuis(VERSION).length, 0)
})
test('chaque page explique une chose à la fois, et jamais deux fois', () => {
  assert.deepEqual(astuces({}), {})
  const debut = { guide: VERSION, vus: ['coffre', 'claude', 'discussion', 'taches'] }
  assert.equal(astuces(debut).taches?.id, 'objectifs')
  assert.equal(astuces({ ...debut, vus: [...debut.vus, 'objectifs'] }).taches?.id, 'tableau')
  assert.equal(astuces({ guide: '1.2.0' }).taches?.id, 'corriger', 'seulement ce qui est arrivé depuis')
  assert.equal(astuces({ guide: VERSION }).taches, undefined)
  assert.ok(dejaLues({ guide: '1.2.0' }).includes('confort') && !dejaLues({ guide: '1.2.0' }).includes('telephone'))
})

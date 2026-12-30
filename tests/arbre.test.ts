import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ranger } from '../lib/arbre-forme.ts'

test('les fichiers sont rangés par dossier et comptés', () => {
  const r = ranger(['README.md', 'app/page.tsx', 'app/api/b.ts', 'app/api/a10.ts', 'app/api/a2.ts', 'lib/x.ts'])
  assert.equal(r.total, 6)
  assert.deepEqual(r.dossiers.map((d) => [d.nom, d.total]), [['app', 4], ['lib', 1]])
  assert.deepEqual(r.dossiers[0].dossiers[0].fichiers.map((f) => f.nom), ['a2.ts', 'a10.ts', 'b.ts'])
  assert.equal(r.dossiers[0].fichiers[0].chemin, 'app/page.tsx')
  assert.deepEqual(ranger([]).dossiers, [])
})
test('un grand projet, ou un nom piégé, ne pose pas de problème', () => {
  assert.equal(ranger(Array.from({ length: 20_000 }, (_, i) => `d${i % 200}/e${i % 7}/f${i}.ts`)).total, 20_000)
  assert.deepEqual(ranger(['__proto__/constructor', 'toString']).dossiers.map((d) => d.nom), ['__proto__'])
})

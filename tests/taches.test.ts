import assert from 'node:assert/strict'
import test from 'node:test'
import { dependances, rubriques, zoneInconnue, zonesCroisees } from '../lib/taches.ts'

const z = (s: string) => `Résultat : ok\n\nZone : ${s}\n\nDépend de : #3, #14`

test('deux zones qui se recoupent sont détectées', () => {
  assert.ok(zonesCroisees(z('app/profil/'), z('lib/, app/profil/page.tsx')))
  assert.ok(zonesCroisees(z('app/**'), z('app/a')))
  assert.ok(!zonesCroisees(z('app/profil/'), z('app/profils/')))
  assert.ok(zoneInconnue(z('à préciser par Claude')))
  assert.deepEqual(dependances(z('a')), [3, 14])
})
test('le texte d’une tâche se découpe en rubriques, sauf s’il est libre', () => {
  assert.deepEqual(rubriques('Résultat : une page\navec deux lignes\n\nZone : app/'), [{ nom: 'Résultat', valeur: 'une page\navec deux lignes' }, { nom: 'Zone', valeur: 'app/' }])
  assert.equal(rubriques('Bonjour\nZone : app/'), null)
})

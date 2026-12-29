import assert from 'node:assert/strict'
import { test } from 'node:test'
import { modele, modeleChef, type Modele } from '../lib/personnages.ts'

const traits = ['coiffure', 'peau', 'cheveux', 'couleur', 'tenue', 'lunettes', 'barbe', 'accessoire', 'pantalon', 'chaussures'] as const
const ecarts = (a: Modele, b: Modele) => traits.filter((t) => a[t] !== b[t])

test('dix Claude avec 24 agents chacun : 240 personnages différents', () => {
  const tous = Array.from({ length: 10 }, (_, s) => Array.from({ length: 24 }, (_, n) => modele(s, n)))
  for (const l of tous) assert.equal(new Set(l.map((m) => m.coiffure)).size, 24, 'une coiffure chacun dans un atelier')
  const plat = tous.flat()
  plat.forEach((a, i) => plat.slice(i + 1).forEach((b) => {
    assert.ok(ecarts(a, b).length >= 3, `trop proches : ${JSON.stringify([a, b])}`)
    if (a.coiffure === b.coiffure) assert.ok(a.peau !== b.peau && a.cheveux !== b.cheveux && a.couleur !== b.couleur)
  }))
})

test('au-delà de 24 agents, personne n’est en double', () => {
  const visible = (m: Modele) => traits.map((t) => m[t]).join()
  assert.equal(new Set(Array.from({ length: 10 }, (_, s) => Array.from({ length: 200 }, (_, n) => visible(modele(s, n)))).flat()).size, 2000)
})

test('l’apparence ne change pas d’un affichage à l’autre, et chaque Claude a la sienne', () => {
  assert.deepEqual(modele(3, 11), modele(3, 11))
  assert.equal(new Set(Array.from({ length: 10 }, (_, s) => modeleChef(s).coiffure)).size, 10)
  for (let s = 0; s < 10; s++) for (let n = 0; n < 24; n++) {
    const a = modeleChef(s), b = modele(s, n)
    assert.ok(a.coiffure !== b.coiffure || (a.peau !== b.peau && a.cheveux !== b.cheveux))
  }
})

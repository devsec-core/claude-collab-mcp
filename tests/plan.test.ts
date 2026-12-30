import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LISIBLE, MARGE, BORD, planifier, type Besoin, type Carre } from '../lib/plan.ts'

const besoin = (n: number, agents: number, large = 790, haut = 768, plus: Partial<Besoin> = {}): Besoin =>
  ({ monde: Array(n).fill(agents), occupees: Array(n).fill(0), reduits: Array(n).fill(false), colonnes: 3, large, haut, ...plus })
const separes = (l: Carre[]) => l.every((a, i) => l.slice(i + 1).every((b) => a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y))

test('de 1 à 10 Claude, rien ne se recouvre et le plan tient en largeur à une taille lisible', () => {
  for (const [large, haut] of [[790, 768], [1300, 1080], [375, 812], [790, 390]]) for (let n = 1; n <= 10; n++) for (const agents of [0, 1, 5, 24]) {
    const p = planifier(besoin(n, agents, large, haut)), ou = `${n} Claude, ${agents} agents, ${large} px`
    assert.ok(separes(p.ateliers), ou)
    assert.ok(p.ateliers.every((z) => z.x >= 0 && z.y >= 0 && z.x + z.l <= p.l + 0.01 && z.y + z.h <= p.h + 0.01), ou)
    assert.ok((p.l + 2 * MARGE) * LISIBLE <= large - 2 * BORD, `${ou} : trop large`)
    assert.ok(p.rangees.every((r) => r * p.colonnes >= agents), ou)
  }
})
test('dix Claude sur un petit écran se rangent en plusieurs colonnes', () => assert.ok(planifier(besoin(10, 0)).grille >= 2))
test('un atelier qui grandit ne change personne de colonne, et un Claude en pause ne garde qu’une ligne', () => {
  const b = besoin(6, 2), avant = planifier(b), apres = planifier({ ...b, monde: [3, 2, 2, 2, 2, 2] }, avant)
  assert.deepEqual(apres.ou, avant.ou)
  const p = planifier({ ...b, reduits: [true, false, false, false, false, false] }, avant)
  assert.equal(p.ateliers[0].h, 60)
  assert.ok(p.h <= avant.h)
})

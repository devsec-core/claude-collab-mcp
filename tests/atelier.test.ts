import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Atelier, MARCHEURS, siege, type Ouvrier } from '../lib/atelier.ts'

const infos = (parent = 'claude:1') => ({ nom: 'Agent', detail: 'Lit un fichier', parent })
/** Un hasard qui se répète, pour pouvoir rejouer un échec. */
const hasard = (g: number) => () => ((g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
/** Le plan le plus petit qui contient tout le monde, comme dans l'usine. */
function agrandir(a: Atelier, colonnes: number, enPlus = 0) {
  const p = a.places(), marche = a.bouge()
  const c = Math.max(colonnes, a.colonnes), r = Math.max(1, Math.ceil((p.length + enPlus) / c), marche ? a.rangees : 0, ...p.map((x) => x.r + 1))
  a.prevoir(c, r, !a.l)
}
function verifier(a: Atelier) {
  const vus = [...a.gens.values()].filter((o) => o.etat !== 'dehors' && o.visible > 0.1)
  vus.forEach((o, i) => vus.slice(i + 1).forEach((p) => {
    const d = Math.hypot(o.x - p.x, o.y - p.y)
    assert.ok(d >= 32, `${o.id} et ${p.id} se touchent : ${d.toFixed(1)}`)
  }))
  for (const o of vus) if (o.etat === 'marche') for (let c = 0; c < a.colonnes; c++) for (let r = 0; r < a.rangees; r++) {
    if (!a.bati({ c, r })) continue
    const s = siege({ c, r })
    assert.ok(Math.abs(o.x - s.x) > 42 || o.y < s.y - 47 || o.y > s.y - 13, `${o.id} traverse un établi`)
  }
  assert.ok(vus.filter((o) => o.etat === 'marche').length <= MARCHEURS)
}
const fini = (a: Atelier) => [...a.gens.values()].every((o) => o.etat === 'assis' && !o.buts.length && !o.sort)

test('douze agents arrivent ensemble, s’assoient et repartent sans se toucher', () => {
  const a = new Atelier()
  agrandir(a, 3, 12)
  for (let i = 0; i < 12; i++) a.accueillir(`a${i}`, infos(), false)
  let t = 0
  while (!fini(a) && t++ < 9000) { a.avancer(); verifier(a) }
  assert.ok(fini(a), 'tout le monde est assis')
  assert.equal(new Set(a.places().map((p) => `${p.c}:${p.r}`)).size, 12)
  for (const o of [...a.gens.values()]) a.renvoyer(o)
  while (a.gens.size && t++ < 20000) { a.avancer(); verifier(a) }
  assert.equal(a.gens.size, 0, 'tout le monde est parti')
})

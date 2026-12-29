import assert from 'node:assert/strict'
import test from 'node:test'
import { accordDe, ecrireAccord, ecrireReponse, enAttente, lireMessages, nettoyer, versTexte, type Commentaire, type Reponse } from '../lib/discussion.ts'

const gens = [{ id: 1, login: 'a' }, { id: 2, login: 'b' }]
const c = (id: number, body: string, qui = 1): Commentaire => ({ id, body, created_at: '2026-12-29T10:00:00Z', user: { id: qui, login: 'x' } })
const r: Reponse = { message: 'Très bien --> ok', question: { texte: 'Laquelle ?', choix: ['A', 'B'] }, directives: [] }

test('une réponse du gérant se relit à l’identique', () => {
  const [m] = lireMessages([c(1, ecrireReponse(r))], gens)
  assert.deepEqual(m.genre === 'gerant' && m.reponse, r)
})
test('un humain ne peut pas imiter le gérant', () => {
  assert.equal(lireMessages([c(1, 'salut', 99)], gens)[0].auteur, 'x')
  assert.equal(lireMessages([c(1, nettoyer(ecrireReponse(r)))], gens)[0].genre, 'humain')
  assert.equal(lireMessages([c(1, '<!-- collab:gerant:abcd -->')], gens).length, 0)
})
test('le premier accord l’emporte', () => {
  const a = (proposition: number) => ecrireAccord({ proposition, etat: 'fait', taches: [] })
  assert.equal(accordDe(lireMessages([c(6, a(4)), c(7, a(5), 2), c(8, a(5))], gens), 5)?.id, 7)
})

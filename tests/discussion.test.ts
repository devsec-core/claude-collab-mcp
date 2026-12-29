import assert from 'node:assert/strict'
import test from 'node:test'
import { accordDe, ecrireAccord, ecrireChoix, ecrireReponse, enAttente, enSuspens, lireMessages, nettoyer, suiteDe, versTexte, type Commentaire, type Reponse } from '../lib/discussion.ts'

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
test('le dernier message humain attend une réponse et l’auteur de chaque message est clair', () => {
  const ms = lireMessages([c(1, 'un'), c(2, ecrireReponse(r)), c(3, 'deux', 2)], gens)
  assert.equal(enAttente(ms)?.id, 3)
  assert.equal(enAttente(ms.slice(0, 2)), null)
  assert.match(versTexte(ms), /a : un[\s\S]*Claude de a : Très bien[\s\S]*b : deux/)
})
test('une question reste ouverte jusqu’à une vraie réponse', () => {
  const debut = [c(1, ecrireReponse(r)), c(2, 'au fait, bonjour')]
  assert.equal(suiteDe(lireMessages(debut, gens), 1).etat, 'ouverte')
  assert.deepEqual(enSuspens(lireMessages(debut, gens)), [{ id: 1, quoi: 'question', titre: 'Laquelle ?' }])
  const apres = lireMessages([...debut, c(3, ecrireChoix('Plutôt C', 1), 2)], gens)
  assert.deepEqual(suiteDe(apres, 1), { etat: 'repondue', texte: 'Plutôt C' })
  assert.deepEqual(enSuspens(apres), [])
  assert.match(versTexte(apres), /répond à « Laquelle \? » : Plutôt C/)
  assert.deepEqual(suiteDe(lireMessages([...debut, c(3, 'B')], gens), 1), { etat: 'repondue', texte: 'B' })
  assert.equal(suiteDe(lireMessages([...debut, c(3, ecrireReponse({ ...r, question: null }))], gens), 1).etat, 'passee')
  assert.equal(suiteDe(lireMessages([...debut, c(3, ecrireReponse({ ...r, question: null }), 2)], gens), 1).etat, 'ouverte')
})

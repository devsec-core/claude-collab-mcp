import assert from 'node:assert/strict'
import test from 'node:test'
import { appliquer, cheminDansProjet, claudeActif, lireSuivi, vide, type Evenement } from '../lib/activite.ts'
import { construire, gesteDe, journal, sansNouvelle } from '../lib/graphe.ts'

const jouer = (es: Evenement[], t = 1000) => es.reduce((s, e, i) => appliquer(s, { session: 's', ...e }, t + i), vide())
const gens = [{ id: 1, login: 'a' }, { id: 2, login: 'b' }]

test('un agent lancé reçoit son nom et son parent, puis rend son travail', () => {
  let s = jouer([
    { evenement: 'debut', agent: '${agent_id}' },
    { evenement: 'delegue', type_demande: 'Explore', description: 'Chercher les pages' },
    { evenement: 'agent', agent: 'x1', type: 'Explore' },
    { evenement: 'delegue', agent: 'x1', type: 'Explore', type_demande: 'Plan', description: 'Prévoir' },
    { evenement: 'agent', agent: 'x2', type: 'Plan' },
  ])
  assert.deepEqual(s.agents.map((a) => [a.id, a.nom, a.parent, a.actif]), [['x1', 'Chercher les pages', null, true], ['x2', 'Prévoir', 'x1', true]])
  const g = construire({ nom: 'Projet', code: 'o/p' }, gens, [], { a: s }, 1010)
  assert.ok(g.liens.some((l) => l.a === 'agent:1:x1' && l.b === 'agent:1:x2'))
  s = appliquer(s, { evenement: 'agent_fini', session: 's', agent: 'x2' }, 1020)
  assert.equal(s.agents[1].actif, false)
  assert.equal(journal(gens, { a: s })[0].vers, 'agent:1:x1')
})
test('le lien exact corrige deux agents du même type lancés ensemble', () => {
  const d = (description: string): Evenement => ({ evenement: 'delegue', type_demande: 'Explore', description })
  const s = jouer([d('A'), d('B'), { evenement: 'agent', agent: 'b', type: 'Explore' }, { evenement: 'agent', agent: 'a', type: 'Explore' },
    { evenement: 'lien', agent_cree: 'a', description: 'A' }, { evenement: 'lien', agent_cree: 'b', description: 'B' }])
  assert.deepEqual(s.agents.map((a) => [a.id, a.nom]), [['b', 'B'], ['a', 'A']])
})
test('un fichier hors du projet n’est jamais nommé', () => {
  assert.equal(cheminDansProjet('C:\\p\\app\\page.tsx', 'c:\\p'), 'app/page.tsx')
  assert.equal(cheminDansProjet('C:\\prive\\notes.txt', 'C:\\p'), '')
  const s = jouer([{ evenement: 'outil', outil: 'Write', fichier: 'C:\\prive\\notes.txt', dossier: 'C:\\p' }])
  assert.equal(s.fichiers.length, 0)
  assert.doesNotMatch(JSON.stringify(s), /notes/)
})
test('sans nouvelle, un Claude n’est plus montré au travail', () => {
  const s = jouer([{ evenement: 'debut' }])
  assert.equal(claudeActif(s, 2000), true)
  assert.equal(claudeActif(s, 11 * 60_000), false)
  const vu = (t: number) => construire({ nom: 'p', code: null }, gens, [], { a: s }, t).noeuds.find((n) => n.id === 'claude:1')!.detail
  assert.equal(vu(60_000), 'Lit la demande')
  assert.equal(vu(5 * 60_000 + 1000), 'Lit la demande, sans nouvelle depuis 5 min')
  assert.equal(gesteDe(vu(5 * 60_000 + 1000)), 'attendre')
  assert.equal(claudeActif(appliquer(s, { evenement: 'pause', session: 's' }, 2000), 2001), false)
})
test('un agent silencieux n’est pas montré au travail quand son Claude est en pause', () => {
  const MIN = 60_000, s = jouer([{ evenement: 'debut' }, { evenement: 'agent', agent: 'x', type: 'Explore' }, { evenement: 'pause' }], 0)
  const agent = (x: typeof s, t: number) => construire({ nom: 'p', code: null }, gens, [], { a: x }, t).noeuds.find((n) => n.genre === 'agent')
  assert.equal(agent(s, 30_000)?.actif, true, 'un agent peut continuer seul')
  assert.ok(sansNouvelle(agent(s, 5 * MIN)!.detail), 'le site n’écrit alors plus « Actif »')
  assert.equal(agent(s, 17 * MIN), undefined)
  const suite = appliquer(s, { session: 's', evenement: 'debut' }, 16 * MIN)
  assert.ok(agent(suite, 17 * MIN), 'son Claude travaille encore : l’agent reste, sans nouvelle')
})
test('le suivi se relit et reste léger', () => {
  const es = Array.from({ length: 200 }, (_, i): Evenement => ({ evenement: 'outil', agent: `agent-${i}`, type: 'é'.repeat(60), outil: 'Edit', dossier: '/p', fichier: `/p/${'d'.repeat(150)}${i}` }))
  const s = jouer(es), corps = JSON.stringify(s)
  assert.ok(lireSuivi(corps)!.agents.length > 60)
  assert.ok(corps.length < 200_000)
  assert.equal(lireSuivi('{"sessions":{}}'), null)
})
test('cent agents au travail restent tous visibles', () => {
  const s = jouer(Array.from({ length: 100 }, (_, i): Evenement[] => [
    { evenement: 'delegue', type_demande: 'Explore', description: `Vérifier la page numéro ${i}` }, { evenement: 'agent', agent: `a4d2c8f1e0b3a${i}`, type: 'Explore' }]).flat())
  const corps = JSON.stringify(s)
  assert.ok(corps.length < 200_000)
  assert.equal(construire({ nom: 'P', code: null }, gens, [], { a: lireSuivi(corps)! }, 1300).noeuds.filter((n) => n.genre === 'agent' && n.actif).length, 100)
})
test('chaque geste de l’usine vient de l’action signalée', () => {
  const geste = (outil: string, o = {}) => gesteDe(jouer([{ evenement: 'outil', outil, dossier: '/p', ...o }]).action)
  assert.deepEqual(['Edit', 'Read', 'Grep', 'WebSearch', 'Bash'].map((x) => geste(x, { fichier: '/p/a.ts' })), ['ecrire', 'lire', 'chercher', 'web', 'lancer'])
  assert.equal(gesteDe(jouer([{ evenement: 'debut' }, { evenement: 'pause' }]).action), 'attendre')
})
test('une commande est un geste de machine, quel que soit son nom', () => {
  for (const description of ['Démarre le serveur', 'Lit les journaux', 'Travaille sur la base', 'Modifie les droits']) {
    const s = jouer([{ evenement: 'outil', outil: 'Bash', description }])
    assert.equal(gesteDe(s.action, s.geste), 'lancer', description)
  }
})
test('une erreur se voit jusqu’à l’action suivante', () => {
  const noeud = (es: Evenement[], id: string) => construire({ nom: 'p', code: null }, gens, [], { a: jouer(es, 0) }, 1000).noeuds.find((n) => n.id === id)!
  const rate: Evenement[] = [{ evenement: 'debut' }, { evenement: 'agent', agent: 'x', type: 'Explore' }, { evenement: 'echec', agent: 'x', type: 'Explore', outil: 'Bash', description: 'Lance les tests' }]
  assert.equal(noeud(rate, 'agent:1:x').echec, true)
  assert.equal(noeud(rate, 'claude:1').echec, false, 'pas celle de son Claude')
  assert.equal(noeud([...rate, { evenement: 'outil', agent: 'x', type: 'Explore', outil: 'Read' }], 'agent:1:x').echec, false)
  assert.equal(noeud([...rate, { evenement: 'agent_fini', agent: 'x', type: 'Explore' }], 'agent:1:x').echec, false)
})
test('une activité envoyée par une ancienne version se lit encore', () => {
  const s = JSON.parse(JSON.stringify(jouer([{ evenement: 'debut' }, { evenement: 'agent', agent: 'x', type: 'Explore' }])))
  for (const x of [s, ...s.agents]) { delete x.geste; delete x.echec }
  assert.equal(lireSuivi(JSON.stringify(s))?.agents[0].echec, false)
})

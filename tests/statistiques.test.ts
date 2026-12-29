import assert from 'node:assert/strict'
import test from 'node:test'
import { appliquer, jourDe, lireSuivi, vide, type Evenement } from '../lib/activite.ts'
import { bilan, colonnes, derniersJours, direDuree, mediane, suivreTaches } from '../lib/statistiques.ts'

const MIN = 60_000, H = 60 * MIN, T = new Date(2026, 5, 15, 12).getTime()
const jouer = (es: [number, Evenement][]) => es.reduce((s, [t, e]) => appliquer(s, { session: 's', ...e }, T + t), vide())

test('le temps de travail court de la demande à la réponse, sans les pauses', () => {
  const s = jouer([[0, { evenement: 'debut' }], [2 * MIN, { evenement: 'outil', outil: 'Read', mesure: 'oui' }], [5 * MIN, { evenement: 'pause' }],
    [50 * MIN, { evenement: 'debut' }], [51 * MIN, { evenement: 'pause' }]])
  const j = s.jours[jourDe(T)]
  assert.equal(j.temps, 6 * MIN)
  assert.equal(j.demandes, 2)
})
test('une demande interrompue ou une longue attente ne gonfle pas le temps', () => {
  assert.equal(jouer([[0, { evenement: 'debut' }], [30 * MIN, { evenement: 'debut' }]]).jours[jourDe(T)].temps, 0)
  assert.equal(jouer([[0, { evenement: 'debut' }], [45 * MIN, { evenement: 'pause' }]]).jours[jourDe(T)].temps, 10 * MIN)
})
test('les actions, les échecs et les agents sont comptés une fois', () => {
  const s = jouer([[0, { evenement: 'debut' }], [1, { evenement: 'outil', outil: 'Edit', mesure: 'oui' }], [2, { evenement: 'echec', outil: 'Bash' }],
    [3, { evenement: 'outil', outil: 'Grep' }], [4, { evenement: 'agent', agent: 'x' }], [5, { evenement: 'outil', agent: 'x', outil: 'WebFetch', mesure: 'oui' }]])
  const { ecrire, lancer, chercher, web, lire, suivies, echecs, agents } = s.jours[jourDe(T)]
  assert.deepEqual({ ecrire, lancer, chercher, web, lire, suivies, echecs, agents }, { ecrire: 1, lancer: 1, chercher: 1, web: 1, lire: 0, suivies: 3, echecs: 1, agents: 1 })
  assert.deepEqual(lireSuivi(JSON.stringify(s))?.jours, s.jours)
})
test('l’activité d’une ancienne version se lit toujours', () => {
  const { jours, ...ancien } = vide()
  assert.deepEqual(lireSuivi(JSON.stringify(ancien))?.jours, jours)
})

const ligne = (qui: string, t: number, titre: string) => [qui, new Date(T + t).toISOString(), titre].join('\x1f')
const histoire = [
  ligne('a', -9 * H, 'Prend la tâche 1'), ligne('b', -7 * H, 'Valide la tâche 1'),
  ligne('b', -6 * H, 'Prend la tâche 2'), ligne('b', -5 * H, 'Rend la tâche 2'),
  ligne('b', -4 * H, 'Prend la tâche 2'), ligne('a', -3 * H, 'Prend la tâche 3'),
  ligne('a', -2 * H, 'Termine la tâche 4'), ligne('a', -2 * H, 'Écrit sur la tâche 1'), '',
].join('\n')
const fiche = (numero: number, etat: 'ouverte' | 'finie', pris: string | null = null) => ({ numero, etat, pris })
const taches = suivreTaches(histoire, [fiche(1, 'finie'), fiche(2, 'ouverte', 'b'), fiche(3, 'ouverte'), fiche(4, 'finie')])

test('une tâche finie revient à celui qui l’a faite, pas à celui qui l’a validée', () => {
  assert.deepEqual(taches.finies.map((f) => [f.numero, f.qui, f.duree]), [[1, 'a', 2 * H], [4, null, null]])
  // La tâche 3 a été changée à la main : sa fin est inconnue, elle n'est pas comptée.
  assert.deepEqual(taches.prises.map((p) => [p.numero, p.qui, p.issue]), [[1, 'a', 'finie'], [2, 'b', 'rendue'], [2, 'b', 'en-cours']])
})
test('le bilan suit la période et la personne', () => {
  const s = jouer([[0, { evenement: 'debut' }], [MIN, { evenement: 'echec', outil: 'Bash' }], [2 * MIN, { evenement: 'outil', outil: 'Bash', mesure: 'oui' }]])
  const d = { ...taches, jours: { b: s.jours } }
  const tous = bilan(d, ['a', 'b'], 7, '', T + H)
  assert.deepEqual([tous.finies, tous.duree, tous.temps, tous.reussite, tous.actions], [2, 2 * H, 2 * MIN, 0.5, 2])
  assert.deepEqual(tous.issues, { finie: 1, enCours: 1, rendue: 1 })
  assert.equal(tous.depuis, jourDe(T))
  const a = bilan(d, ['a', 'b'], 7, 'a', T + H)
  assert.deepEqual([a.finies, a.temps, a.reussite, a.mesure], [1, 0, null, false])
  assert.equal(bilan(d, ['a', 'b'], 7, '', T + 30 * 24 * H).finies, 0)
})
test('les jours et les semaines se suivent sans trou', () => {
  const l = derniersJours(90, T)
  assert.equal(new Set(l).size, 90)
  assert.equal(l.at(-1), jourDe(T))
  const c = colonnes(l.map((jour) => ({ jour, temps: 1, finies: 1 })))
  assert.equal(c.reduce((n, x) => n + x.temps, 0), 90)
  assert.equal(c.at(-1)!.fin, l.at(-1))
})
test('les durées se lisent en français', () => {
  assert.deepEqual([0, 20_000, 45 * MIN, 125 * MIN, 2 * H, 51 * H].map((x) => direDuree(x)), ['0 min', '< 1 min', '45 min', '2 h 05', '2 h', '2 j 3 h'])
  assert.equal(direDuree(52 * H, true), '52 h')
  assert.equal(mediane([3, 1, 10]), 3)
  assert.equal(mediane([]), null)
})

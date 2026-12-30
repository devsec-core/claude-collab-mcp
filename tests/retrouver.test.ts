import assert from 'node:assert/strict'
import test from 'node:test'
import type { Contenu } from '../lib/coffre.ts'
import { chercher, extraire } from '../lib/recherche.ts'
import { avancements, versTaches, type Fiche } from '../lib/taches.ts'
import { blocs, morceaux } from '../lib/texte.ts'
import { avancer, PAUSE } from '../lib/visite.ts'

const alice = { id: 1, login: 'alice' }
const fiche = (numero: number, plus: Partial<Fiche> = {}): Fiche => ({ numero, titre: `Tâche ${numero}`, texte: '', responsable: null, pris: null, etat: 'ouverte', question: false, objectif: null, ...plus })
const contenu = (plus: Partial<Contenu>): Contenu => ({ equipe: { version: 1, nom: 'x', code: null, branche: 'main', createur: 1, ferme: false, membres: [alice] }, taches: [], discussion: [], echanges: {}, documents: [], occupations: {}, livraisons: {}, relectures: {}, ...plus })

test('la recherche ignore les accents, exige tous les mots et couvre tout le projet', () => {
  const c = contenu({
    taches: [fiche(1, { titre: 'Écran d’été' }), fiche(2, { titre: 'Écran', etat: 'abandonnee' }), fiche(3)],
    echanges: { 3: [{ id: 1, body: 'Un écran plus clair', created_at: '2027-01-01T10:00:00Z', user: alice }] },
    documents: [{ nom: 'notes é.md', texte: 'Rien' }, { nom: 'b.md', texte: 'e\u0301cran\u0020noir' }],
    discussion: [{ id: 9, body: 'Quel ECRAN ?', created_at: '2027-01-01T10:00:00Z', user: alice }],
  })
  assert.deepEqual(chercher(c, 'ecran').map((r) => r.adresse), ['/tache/3', '/tache/1', '/documents/b.md', '/?vue=discussion#m-9'])
  assert.deepEqual(chercher(c, 'ÉCRAN ete').map((r) => r.adresse), ['/tache/1'])
  assert.equal(chercher(c, '   ').length, 0)
  assert.equal(chercher(c, 'écran.*').length, 0)
})
test('l’extrait garde le texte exact et montre les mots trouvés', () => {
  const l = extraire(`${'a '.repeat(100)}Le Café İstanbul fermé${' b'.repeat(200)}`, ['cafe', 'ferme'])
  assert.deepEqual(l.filter(([, v]) => v).map(([t]) => t), ['Café', 'fermé'])
  assert.equal(l[0][0], '…'); assert.equal(l.at(-1)![0], '…')
})
test('l’avancement compte les tâches de l’objectif, sans les tâches retirées', () => {
  const t = versTaches([fiche(1, { objectif: 'B', etat: 'finie' }), fiche(2, { objectif: 'B' }), fiche(3, { objectif: 'B', etat: 'abandonnee' }), fiche(4, { objectif: 'A', etat: 'finie' }), fiche(5)], [], null)
  assert.deepEqual(avancements(t), [{ nom: 'B', finies: 1, total: 2 }, { nom: 'A', finies: 1, total: 1 }])
})
test('une visite commence après une demi-heure d’absence', () => {
  const un = avancer(undefined, 'a', 1000)
  assert.equal(un.depuis, undefined)
  assert.equal(avancer(un, 'b', 1000 + PAUSE).depuis, undefined)
  const deux = avancer(un, 'b', 1001 + PAUSE)
  assert.deepEqual(deux.depuis, { tete: 'a', t: 1000 })
  assert.deepEqual(avancer(deux, 'c', 2000 + PAUSE).depuis, { tete: 'a', t: 1000 })
})
test('un document se met en forme sans jamais perdre de texte', () => {
  assert.deepEqual(blocs('# Titre\nun\ndeux\n\n- a\n- b\n1. c\n```\n# code\n```'), [
    { genre: 'titre', niveau: 2, texte: 'Titre' }, { genre: 'texte', texte: 'un\ndeux' },
    { genre: 'liste', ordre: false, lignes: ['a', 'b'] }, { genre: 'liste', ordre: true, lignes: ['c'] }, { genre: 'code', texte: '# code' }])
  assert.deepEqual(blocs('<b>x</b>'), [{ genre: 'texte', texte: '<b>x</b>' }])
  assert.deepEqual(morceaux('a **b** `c`').map((x) => x.genre), ['simple', 'gras', 'simple', 'code'])
})
test('l’extrait d’une tâche montre une seule partie, pas toute la fiche', () => {
  const texte = 'Résultat : La page s’affiche\nZone : app/recettes/\nDépend de : rien\nVérification : Regarder'
  const c = contenu({ taches: [fiche(1, { titre: 'Liste des recettes', texte })] }), de = (q: string) => chercher(c, q)[0].extrait.map(([t]) => t).join('')
  assert.equal(de('recettes'), 'La page s’affiche')
  assert.equal(de('app/recettes'), 'app/recettes/')
})

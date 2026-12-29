import assert from 'node:assert/strict'
import test from 'node:test'
import { styler, type Style } from '../lib/edition.ts'
import { memeDocument, nomDeDocument, titreDocument } from '../lib/format.ts'
import { construire, tachesDe } from '../lib/graphe.ts'
import type { Tache } from '../lib/taches.ts'

/** « [ » et « ] » marquent la sélection. */
const essai = (t: string, s: Style) => {
  const a = t.indexOf('['), b = t.indexOf(']') - 1, net = t.replace(/[[\]]/g, ''), r = styler(net, a, b, s), n = net.slice(0, r.debut) + r.par + net.slice(r.fin)
  return `${n.slice(0, r.selection[0])}[${n.slice(...r.selection)}]${n.slice(r.selection[1])}`
}
test('le gras s’ajoute puis se retire sans rien perdre', () => {
  assert.equal(essai('un [mot] ici', 'gras'), 'un **[mot]** ici')
  assert.equal(essai('un **[mot]** ici', 'gras'), 'un [mot] ici')
  assert.equal(essai('[]', 'gras'), '**[]**')
})
test('titre et liste s’appliquent aux lignes entières', () => {
  assert.equal(essai('a\nb[]c\nd', 'titre'), 'a\n## bc[]\nd')
  assert.equal(essai('a\n[## bc]\nd', 'titre'), 'a\n[bc]\nd')
  assert.equal(essai('[un\n\ndeux]', 'liste'), '[- un\n\n- deux]')
  assert.equal(essai('[- un\n- deux]', 'liste'), '[un\ndeux]')
  assert.equal(essai('x\n[]', 'liste'), 'x\n- []')
  assert.equal(essai('# T[]', 'titre'), '## T[]')
})
test('le nom d’un document reste lisible et sans danger', () => {
  assert.equal(nomDeDocument('Règles du site'), 'Règles du site.md')
  assert.equal(nomDeDocument('../../.git/config.md'), 'git config.md')
  assert.equal(nomDeDocument(':(top)*[a]'), '(top) a.md')
  assert.equal(nomDeDocument('a\u202e\nb. .'), 'a b.md')
  for (const n of ['', '...', 'CON', 'nul.md', 'com1.x', '???']) assert.equal(nomDeDocument(n), null, n)
  assert.ok(Array.from(nomDeDocument('😀a'.repeat(80))!).length <= 63)
  assert.equal(titreDocument('regles-du-site.md'), 'Regles du site')
  assert.equal(titreDocument('Choix-1.md'), 'Choix-1')
  assert.ok(memeDocument('regles-du-site.md', 'Règles du site.md'))
  assert.ok(!memeDocument('Règles.md', 'Règles 2.md'))
  assert.ok(!memeDocument('日本 1.md', '中国 1.md'))
})
const tache = (numero: number, responsable: string, etat: Tache['etat']): Tache => ({ numero, titre: `T${numero}`, texte: '', etat, responsable, question: false, pull: null, objectif: null })
test('un employé mène à la tâche en cours de son Claude, jamais à celle d’un autre', () => {
  const { noeuds, liens } = construire({ nom: 'x', code: null }, [{ id: 1, login: 'alice' }, { id: 2, login: 'bob' }], [tache(1, 'alice', 'en-cours'), tache(2, 'alice', 'a-faire'), tache(3, 'bob', 'a-faire')], {}, 0)
  const de = (id: string) => tachesDe(noeuds.find((n) => n.id === id)!, noeuds, liens).map((n) => n.nom)
  assert.deepEqual(de('claude:1'), ['T1'])
  assert.deepEqual(de('claude:2'), [])
  assert.deepEqual(de('tache:1'), [])
  assert.deepEqual(tachesDe({ id: 'agent:1:x', genre: 'agent', nom: '', detail: '', actif: true, personne: 1 }, noeuds, liens).map((n) => n.nom), ['T1'])
})

test('les tâches finies non dessinées restent comptées', () => {
  const taches = Array.from({ length: 31 }, (_, i) => tache(i + 1, 'alice', 'termine'))
  const { noeuds, anciennes } = construire({ nom: 'x', code: null }, [{ id: 1, login: 'alice' }], taches, {}, 0)
  assert.equal(noeuds.filter((n) => n.genre === 'tache').length, 12)
  assert.equal(anciennes, 19)
})

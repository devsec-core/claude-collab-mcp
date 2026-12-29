import assert from 'node:assert/strict'
import test from 'node:test'
import { anglais } from '../lib/anglais.ts'
import { gesteDe } from '../lib/graphe.ts'
import { guide } from '../lib/guide.ts'
import { raconter } from '../lib/historique.ts'
import { dire, direActivite, parler, tr, versFiche, versLangue } from '../lib/langue.ts'
import { direDuree } from '../lib/statistiques.ts'
import { dependances, ecrireDirective, rubriques, zoneInconnue, zonesCroisees } from '../lib/taches.ts'

const enAnglais = (f: () => void) => { parler('en'); try { f() } finally { parler('fr') } }

test('chaque traduction garde les mêmes valeurs, et le guide est traduit en entier', () => {
  const valeurs = (t: string) => [...new Set(t.match(/\{\d\}/g))].sort()
  for (const [fr, en] of Object.entries(anglais)) {
    assert.deepEqual(valeurs(en), valeurs(fr), fr)
    assert.ok(en.trim() && !/[«»]|\b(les|des|une|dans|avec|vous|votre)\b/i.test(en), en)
  }
  for (const e of guide) for (const t of [e.titre, ...e.texte, ...(e.lien ? [e.lien.nom] : [])]) assert.ok(Object.hasOwn(anglais, t), t)
})
test('la langue change les textes, pas ce que les personnes ont écrit', () => {
  assert.equal(tr('Tâche {0}', 4), 'Tâche 4')
  enAnglais(() => {
    assert.equal(tr('Tâche {0}', 4), 'Task 4')
    assert.equal(tr('Rien ne contient « {0} ».', '{1} $&'), 'Nothing contains “{1} $&”.')
    assert.equal(dire('Refaire la page d’accueil'), 'Refaire la page d’accueil')
    assert.equal(dire('constructor'), 'constructor')
    assert.equal(direDuree(65 * 60_000), '1h 5m')
  })
})
test('une fiche écrite en anglais reste lisible par une ancienne version', () => {
  const fiche = ecrireDirective({ resultat: 'A search box', zone: 'app/search/', depend: '#2, #3', verification: '', consignes: 'Keep it: simple' })
  enAnglais(() => {
    const vue = versLangue(fiche)
    assert.match(vue, /^Result: A search box\n\nArea: app\/search\/\n\nDepends on: #2, #3\n\nCheck: to be detailed by Claude\n\nInstructions: Keep it: simple$/)
    assert.equal(versFiche(vue), fiche)
  })
  assert.equal(versFiche(fiche), fiche)
  const neuve = versFiche('Result: It works\nArea: app/search/\nDepends on: #7\nCheck: npm test')
  assert.deepEqual(rubriques(neuve)?.map((r) => r.nom), ['Résultat', 'Zone', 'Dépend de', 'Vérification'])
  assert.deepEqual(dependances(neuve), [7])
  assert.ok(!zoneInconnue(neuve) && zonesCroisees(neuve, fiche))
  assert.ok(zoneInconnue(versFiche('Area: to be detailed by Claude')))
})
test('l’activité partagée est traduite à l’écran, sans changer les données', () => {
  enAnglais(() => {
    assert.equal(direActivite('Claude de alice'), 'alice’s Claude')
    assert.equal(direActivite('Lit app/page.tsx'), 'Reading app/page.tsx')
    assert.equal(direActivite('lance un agent : Lit les tests'), 'starts an agent: Lit les tests')
    assert.equal(direActivite('Prend la tâche : Search'), 'Takes the task: Search')
    assert.equal(direActivite('Lance une commande, sans nouvelle depuis 4 min'), 'Running a command, no news for 4 min')
    assert.equal(direActivite('En cours, alice'), 'In progress, alice')
    assert.equal(direActivite('Run the tests'), 'Run the tests')
    assert.equal(gesteDe('Lit app/page.tsx'), 'lire')
    assert.equal(raconter('alice\x1f2026-12-01T10:00:00Z\x1fConfie la tâche 3 à bob')[0].texte, 'Assigned to bob by alice')
  })
  assert.equal(direActivite('Lit app/page.tsx'), 'Lit app/page.tsx')
})

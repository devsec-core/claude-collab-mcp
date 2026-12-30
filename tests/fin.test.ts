import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { estFranche } from '../lib/livraison.ts'
import { monde, ok, type R } from './monde.ts'

const g = (d: string, ...a: string[]) => { const r = spawnSync('git', ['-C', d, '-c', 'user.name=x', '-c', 'user.email=x@x', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout }
type Pc = (...args: string[]) => Promise<R>
/** Plusieurs gestes dans le même programme. */
const suite = async (p: Pc, ...l: string[][]) => ok(await p('suite', JSON.stringify(l))) as R[]
const outil = (nom: string, x: object) => ['outil', nom, JSON.stringify(x)]
const contexte = (r: R) => (ok(r).hookSpecificOutput?.additionalContext ?? '') as string
const fin = { numero: 1, commande: 'npm test', titre: 'Page', description: 'Une page', relais: 'La page est dans app/.' }

test('une commande qui peut cacher un échec ne prouve rien', () => {
  for (const c of ['npm test', 'npm run types && npm test', 'node --test "a|b;c"', "grep 'x & y' f", 'npm test 2>&1', 'npm test > sortie.txt']) assert.ok(estFranche(c), c)
  for (const c of ['npm test | tail', 'npm test; echo ok', 'npm test || true', 'npm test &', 'npm test\necho ok']) assert.ok(!estFranche(c), c)
})

test('fin vérifiée, relecture croisée, relais et nouvelles entre deux ordinateurs', async () => {
  const m = monde(), alice = m.pc('alice'), bob = m.pc('bob'), bare = join(m.D, 'alice', 'site.git')
  ok(await alice('depot', 'site'))
  const copie = (q: string) => { const d = join(m.D, `code-${q}`); g(m.D, 'clone', '-q', bare, d); return d }
  const A = copie('alice'); writeFileSync(join(A, 'page.txt'), 'un\n'); g(A, 'add', '.'); g(A, 'commit', '-qm', 'x'); g(A, 'push', '-q', 'origin', 'HEAD:main')
  ok(await alice('creer', 'Site', 'alice/site', 'equipe')); ok(await alice('inviter', 'bob')); ok(await bob('rejoindre'))
  ok(await alice('taches', 'page.txt', 'alice'))
  ok(await alice('outil', 'creer_taches', JSON.stringify({ taches: [{ titre: 'Suite', resultat: 'x', zone: 'autre/', verification: '', consignes: '', responsable: 'bob', objectif: '', apresDirectives: [], apresTaches: [1] }] })))
  ok(await alice('outil', 'prendre_tache', '{"numero":1}'))
  g(A, 'fetch', '-q', 'origin'); g(A, 'switch', '-q', 'tache/1')
  // La première fois, l'état du projet n'est pas une nouvelle.
  assert.equal(contexte(await alice('nouvelles')), ''); assert.equal(contexte(await bob('nouvelles')), '')

  // Sans trace de la commande, avec un tuyau, en arrière-plan, sans enregistrer, ou sans pousser : refusé.
  appendFileSync(join(A, 'page.txt'), 'deux\n')
  const r = await suite(alice, outil('finir_tache', fin), outil('finir_tache', { ...fin, commande: 'npm test | tail' }), outil('finir_tache', { numero: 1, relais: 'x' }),
    ['apres', A, 'npm test', 'fond-1'], ['apres', A, 'npm test', '', 'Condition is false'], ['apres', A, 'npm test', '', '', 'true'], outil('finir_tache', fin), ['apres', A, 'npm test'], outil('finir_tache', fin))
  assert.match(r[0].refus!, /Aucune trace/); assert.match(r[1].refus!, /seule/); assert.match(r[2].refus!, /commande de vérification/); assert.match(r[6].refus!, /Aucune trace/); assert.match(r[8].refus!, /page\.txt/)
  g(A, 'commit', '-qam', 'x')
  assert.match((await suite(alice, ['apres', A, 'npm test'], outil('finir_tache', fin)))[1].refus!, /Poussez/)
  g(A, 'push', '-q', 'origin', 'HEAD')
  // Un fichier retouché après la vérification l'annule, même s'il est ensuite enregistré et poussé.
  const [, attente] = await Promise.all([new Promise<void>((f) => setTimeout(() => { appendFileSync(join(A, 'page.txt'), 'trois\n'); g(A, 'commit', '-qam', 'y'); g(A, 'push', '-q', 'origin', 'HEAD'); f() }, 6000)),
    suite(alice, ['apres', A, 'npm test'], ['attends', '9000'], outil('finir_tache', fin))])
  assert.match(attente[2].refus!, /a changé depuis/)
  // Vérifié, enregistré, poussé : accepté, et la pull request est ouverte.
  const bon = await suite(alice, ['apres', A, 'npm test'], outil('finir_tache', fin))
  assert.match(ok(bon[1]), /confirmée.*pull/s)
  const pulls = () => JSON.parse(readFileSync(join(m.D, 'etat.json'), 'utf8')).pulls['alice/site']
  assert.equal(pulls().length, 1); assert.equal(pulls()[0].body, 'Une page')

  // Le Claude de bob est prévenu une seule fois, relit la version exacte, et alice reçoit ses corrections.
  assert.match(contexte(await bob('nouvelles')), /#1 de alice attend votre relecture/); assert.equal(contexte(await bob('nouvelles')), '')
  const lue = ok(await bob('outil', 'lire_tache', '{"numero":1}')) as string, version = /Version à relire : (\w+)/.exec(lue)![1]
  assert.match(lue, /Vérification réussie : npm test/)
  assert.match((await alice('outil', 'relire_tache', JSON.stringify({ numero: 1, version, avis: 'favorable', resume: 'x' }))).refus!, /propre travail/)
  assert.match((await bob('outil', 'relire_tache', JSON.stringify({ numero: 1, version: 'abcdef0', avis: 'favorable', resume: 'x' }))).refus!, /a changé/)
  ok(await bob('outil', 'relire_tache', JSON.stringify({ numero: 1, version, avis: 'corriger', resume: 'Il manque quatre.' })))
  assert.match(contexte(await alice('nouvelles')), /corrections[\s\S]*Il manque quatre/)
  assert.match(ok(await alice('historique', '1')).join('\n'), /rendu par le Claude de alice\nRelue par le Claude de bob, corrections demandées/)

  // La correction change le travail : l'ancienne vérification et l'ancien avis ne comptent plus.
  appendFileSync(join(A, 'page.txt'), 'quatre\n'); g(A, 'commit', '-qam', 'z'); g(A, 'push', '-q', 'origin', 'HEAD')
  const e = JSON.parse(readFileSync(join(m.D, 'etat.json'), 'utf8')); e.pulls['alice/site'][0].head.sha = g(A, 'rev-parse', 'HEAD').trim(); writeFileSync(join(m.D, 'etat.json'), JSON.stringify(e))
  assert.match(contexte(await alice('nouvelles')), /sans preuve/)
  ok((await suite(alice, ['apres', A, 'npm test'], outil('finir_tache', fin)))[1])
  assert.match(contexte(await bob('nouvelles')), /attend votre relecture/)

  // Une réponse arrive pendant le travail ; ce que Claude écrit lui-même n'est pas une nouvelle.
  ok(await alice('outil', 'commenter_tache', '{"numero":1,"texte":"Bleu ou vert ?","question":true}'))
  assert.equal(contexte(await alice('nouvelles')), '')
  ok(await bob('repondre', '1', 'Plutôt vert.'))
  assert.match(contexte(await alice('nouvelles')), /Message de bob sur la tâche #1[\s\S]*Plutôt vert/)

  // La tâche finie débloque la suivante, qui reçoit le résumé.
  const f = JSON.parse(readFileSync(join(m.D, 'etat.json'), 'utf8')); f.pulls['alice/site'] = []; writeFileSync(join(m.D, 'etat.json'), JSON.stringify(f))
  ok(await alice('terminer', '1'))
  assert.match(contexte(await bob('nouvelles')), /#2 « Suite » est prête/)
  assert.match(contexte(await alice('nouvelles')), /#1 est validée/)
  assert.match(ok(await bob('outil', 'prendre_tache', '{"numero":2}')), /La page est dans app\//)
  // Une règle changée par quelqu'un d'autre est signalée, pas celle qu'on vient d'écrire.
  ok(await bob('outil', 'ecrire_document', '{"nom":"Règles","texte":"Du vert"}'))
  assert.equal(contexte(await bob('nouvelles')), ''); assert.match(contexte(await alice('nouvelles')), /Règles\.md/)
})

test('le mode continu enchaîne seulement après une tâche finie, jusqu’à la limite', async () => {
  const m = monde(), alice = m.pc('alice')
  ok(await alice('creer', 'Notes', '', 'seul'))
  ok(await alice('taches', 'a,b,c,d', 'alice'))
  const d = m.D, ev = (evenement: string, x = {}) => outil('suivi', { evenement, session: 's1', garde: 'oui', ...x })
  const finir = (n: number) => [outil('prendre_tache', { numero: n }), outil('finir_tache', { numero: n, constat: 'Lu en entier.', relais: 'Fait.' }), ev('etape')]
  const pause = ev('pause', { fond: '[]' }), vide = '{}'
  const r = await suite(alice, ...finir(1), pause, ['continu', '2'], ev('debut'), pause, ...finir(2), ev('pause', { session: 'autre' }), ev('pause', { fond: '[{"id":"x"}]' }), pause, pause, ...finir(3), pause, ...finir(4), pause)
  const v = r.map(ok)
  assert.equal(v[3], vide, 'éteint au départ')
  assert.equal(v[6], vide, 'rien de fini depuis la demande')
  assert.equal(v[10], vide, 'une autre session n’est pas entraînée'); assert.equal(v[11], vide, 'un travail en arrière-plan passe avant')
  assert.match(v[12], /"decision":"block".*1 sur 2.*#3/); assert.equal(v[13], vide, 'jamais deux fois de suite sans avancer')
  assert.match(v[17], /2 sur 2.*#4/); assert.equal(v[21], vide, 'la limite est atteinte')
  assert.ok(d)
})

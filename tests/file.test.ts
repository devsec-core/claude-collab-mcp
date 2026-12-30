import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { demander, file, PATIENCE, prets, tenuPar, type Occupations } from '../lib/file.ts'
import { duo, monde, ok, type R } from './monde.ts'

const jeu = () => {
  const o: Occupations = {}, a = new Set([1, 2, 3])
  const veut = (n: number, f: string, t: number) => { const r = demander(o, a, n, [f], t); o[n] = r.suite; return r.reponses[0] }
  return { o, a, veut }
}
test('un fichier à la fois, puis chacun son tour dans l’ordre d’arrivée', () => {
  const { o, a, veut } = jeu()
  assert.equal(veut(1, 'app/a.ts', 1).etat, 'a-vous')
  assert.deepEqual(veut(2, 'app/A.ts', 2), { f: 'app/A.ts', etat: 'occupe', par: 1, rang: 1, croise: false })
  assert.equal((veut(3, 'app/a.ts', 3) as { rang: number }).rang, 2)
  assert.equal((veut(2, 'app/a.ts', 4) as { rang: number }).rang, 1, 'redemander ne fait pas perdre sa place')
  assert.equal(veut(1, 'app/a.ts', 5).etat, 'a-vous')
  assert.deepEqual(prets(o, a, 2), [])
  a.delete(1) // la tâche 1 est finie
  assert.deepEqual([prets(o, a, 2), prets(o, a, 3)], [['app/A.ts'], []])
  assert.equal(veut(3, 'app/a.ts', 6).etat, 'pas-votre-tour')
  assert.equal(veut(2, 'app/a.ts', 7).etat, 'a-vous')
  assert.deepEqual([tenuPar(o, a, 'app/a.ts'), file(o, a, 'app/a.ts')], [2, [3]])
})
test('une tâche qui ne revient pas ne bloque pas la file sans fin', () => {
  const { a, veut } = jeu()
  veut(1, 'x', 1); veut(2, 'x', 2); veut(3, 'x', 3); a.delete(1)
  assert.equal(veut(3, 'x', 10).etat, 'pas-votre-tour')
  assert.equal(veut(3, 'x', 10 + PATIENCE - 1).etat, 'pas-votre-tour')
  assert.equal(veut(3, 'x', 10 + PATIENCE).etat, 'a-vous')
  assert.equal(veut(2, 'x', 11 + PATIENCE).etat, 'occupe')
})
test('deux tâches qui s’attendent l’une l’autre sont prévenues', () => {
  const { veut } = jeu()
  veut(1, 'x', 1); veut(2, 'y', 2); veut(3, 'z', 3)
  assert.equal((veut(1, 'y', 4) as { croise: boolean }).croise, false)
  assert.equal((veut(3, 'x', 5) as { croise: boolean }).croise, false)
  assert.equal((veut(2, 'z', 6) as { croise: boolean }).croise, true, 'même par une troisième tâche')
})

const refus = (r: R) => ok(r).hookSpecificOutput?.permissionDecision === 'deny' ? ok(r).hookSpecificOutput.permissionDecisionReason as string : null
const g = (d: string, ...a: string[]) => { const r = spawnSync('git', ['-C', d, '-c', 'user.name=x', '-c', 'user.email=x@x', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout }

test('plusieurs ordinateurs : blocage, file, dernière version et commandes', async () => {
  const m = monde(), bare = join(m.D, 'alice', 'site.git')
  // Le dépôt du code, avec un premier fichier.
  ok(await m.pc('alice')('depot', 'site'))
  const copie = (qui: string) => { const d = join(m.D, `code-${qui}`); g(m.D, 'clone', '-q', bare, d); return d }
  const A = copie('alice')
  mkdirSync(join(A, 'app')); for (const f of ['a', 'b', 'c']) writeFileSync(join(A, 'app', `${f}.ts`), 'un\n')
  g(A, 'add', '.'); g(A, 'commit', '-qm', 'x'); g(A, 'push', '-q', 'origin', 'HEAD:main')
  const alice = m.pc('alice'), bob = m.pc('bob'), carla = m.pc('carla')
  ok(await alice('creer', 'Site', 'alice/site', 'equipe'))
  for (const q of ['bob', 'carla']) { ok(await alice('inviter', q)); ok(await m.pc(q)('rejoindre')) }
  const B = copie('bob'), C = copie('carla')
  ok(await alice('taches', 'app', 'alice')); ok(await alice('taches', 'app', 'bob')); ok(await alice('taches', 'app', 'carla'))
  for (const [i, p, d] of [[1, alice, A], [2, bob, B], [3, carla, C]] as const) {
    const t = ok(await p('outil', 'prendre_tache', `{"numero":${i}}`)) as string
    assert.equal(/Zone partagée/.test(t), i > 1)
    g(d, 'fetch', '-q', 'origin'); g(d, 'switch', '-q', `tache/${i}`)
  }
  const a = (d: string) => join(d, 'app', 'a.ts')

  // Trois Claude veulent le même fichier au même instant : un seul l'obtient.
  const trois = await Promise.all([alice('avant', A, a(A)), bob('avant', B, a(B)), carla('avant', C, a(C))])
  assert.equal(trois.filter((r) => refus(r) === null).length, 1, JSON.stringify(trois))
  const gagnant = trois.findIndex((r) => refus(r) === null), tous = [{ p: alice, d: A, n: 1 }, { p: bob, d: B, n: 2 }, { p: carla, d: C, n: 3 }]
  const un = tous[gagnant], rang = (r: R) => Number(/position (\d)/.exec(refus(r)!)![1])
  const reste = tous.filter((x) => x !== un)
  const rangs = await Promise.all(reste.map(async (x) => ({ x, r: rang(await x.p('avant', x.d, a(x.d))) })))
  assert.deepEqual(rangs.map((x) => x.r).sort(), [1, 2])
  const [deux, troisieme] = rangs.sort((x, y) => x.r - y.r).map((x) => x.x)

  // Un autre fichier de la même zone reste libre.
  assert.equal(refus(await deux.p('avant', deux.d, join(deux.d, 'app', 'b.ts'))), null)
  // Un nouveau fichier, un chemin relatif, un fichier hors du projet.
  assert.equal(refus(await deux.p('avant', deux.d, 'app/neuf/x.ts')), null)
  assert.match(refus(await troisieme.p('avant', troisieme.d, 'app/neuf/x.ts'))!, /app\/neuf\/x\.ts/)
  assert.deepEqual(ok(await deux.p('avant', deux.d, join(m.D, 'ailleurs.txt'))), {})

  // Une commande qui contourne le contrôle est signalée une fois au Claude.
  appendFileSync(a(troisieme.d), 'triche\n')
  assert.match(ok(await troisieme.p('apres', troisieme.d)).hookSpecificOutput.additionalContext, /app\/a\.ts/)
  g(troisieme.d, 'checkout', '-q', '--', 'app/a.ts')
  assert.deepEqual(ok(await troisieme.p('apres', troisieme.d)), {})
  // Et un fichier libre modifié par une commande est réservé.
  appendFileSync(join(un.d, 'app', 'c.ts'), 'commande\n')
  assert.deepEqual(ok(await un.p('apres', un.d)), {})
  assert.match(refus(await deux.p('avant', deux.d, join(deux.d, 'app', 'c.ts')))!, /position 1/)
  assert.deepEqual(ok(await deux.p('nouvelles')), {})
  assert.match(ok(await deux.p('attendre', String(deux.n), 'app/a.ts')), /toujours utilisé/)

  // Le premier livre son travail : le suivant est prévenu, et doit partir de la nouvelle version.
  appendFileSync(a(un.d), 'premier\n'); g(un.d, 'add', '.'); g(un.d, 'commit', '-qm', 'x'); g(un.d, 'push', '-q', 'origin', 'HEAD:main')
  ok(await un.p('terminer', String(un.n)))
  assert.match(ok(await deux.p('nouvelles')).hookSpecificOutput.additionalContext, /app\/a\.ts est maintenant libre/)
  assert.match(refus(await troisieme.p('avant', troisieme.d, a(troisieme.d)))!, /l’attendait avant vous/)
  assert.match(ok(await deux.p('attendre', String(deux.n), 'app/a.ts')), /votre tour/)
  assert.match(refus(await deux.p('avant', deux.d, a(deux.d)))!, /git merge origin\/main/)
  g(deux.d, 'fetch', '-q', 'origin'); g(deux.d, 'merge', '-q', 'origin/main')
  assert.equal(refus(await deux.p('avant', deux.d, a(deux.d))), null)
  assert.match(readFileSync(a(deux.d), 'utf8'), /premier/)

  // Rendre un fichier, ou libérer la tâche, laisse passer le suivant.
  assert.match(refus(await troisieme.p('avant', troisieme.d, a(troisieme.d)))!, /position 1/)
  ok(await deux.p('rendreFichier', String(deux.n), 'app/a.ts'))
  assert.match(ok(await troisieme.p('attendre', String(troisieme.n), 'app/a.ts')), /votre tour/)

  assert.match(ok(await troisieme.p('outil', 'etat_du_projet', '{}')), /attend : app\/a\.ts/)
  // Sans réseau, un fichier qui n'est pas déjà réservé n'est pas modifié.
  const coffre = join(m.D, 'alice', 'claude-collab-site.git')
  renameSync(coffre, `${coffre}.coupe`)
  assert.match(refus(await troisieme.p('avant', troisieme.d, join(troisieme.d, 'app', 'encore.ts')))!, /n’a pas pu être réservé/)
  renameSync(`${coffre}.coupe`, coffre)
  assert.equal(refus(await troisieme.p('avant', troisieme.d, join(troisieme.d, 'app', 'encore.ts'))), null)
})

test('sans le contrôle, une zone partagée reste refusée', async () => {
  const m = monde(), alice = await duo(m), bob = m.pc('bob')
  ok(await alice('taches', 'app', 'alice')); ok(await alice('taches', 'app', 'bob'))
  ok(await alice('outil', 'prendre_tache', '{"numero":1}'))
  assert.match((await bob('outil', 'prendre_tache', '{"numero":2}', 'sans')).refus!, /mêmes fichiers/)
  ok(await bob('outil', 'prendre_tache', '{"numero":2}'))
})

test('un travail fusionné sur GitHub termine sa tâche et libère ses fichiers, sauf s’il date d’un ancien projet', async () => {
  const m = monde(), alice = m.pc('alice')
  ok(await alice('depot', 'site')); ok(await alice('creer', 'Site', 'alice/site', 'seul'))
  ok(await alice('taches', 'a', 'alice')); ok(await alice('taches', 'b', 'alice'))
  for (const n of [1, 2]) ok(await alice('outil', 'prendre_tache', `{"numero":${n}}`))
  const f = join(m.D, 'etat.json'), e = JSON.parse(readFileSync(f, 'utf8'))
  const pr = (n: number, merged_at: string | null) => ({ number: n, title: 'x', body: '', html_url: 'x', draft: false, merged_at, user: { id: 1, login: 'alice' }, head: { ref: `tache/${n}`, sha: 'a', repo: { full_name: 'alice/site' } }, base: { ref: 'main' } })
  e.fusionnes = { 'alice/site': [pr(1, new Date(Date.now() + 1000).toISOString()), pr(2, '2020-01-01T00:00:00Z')] }
  writeFileSync(f, JSON.stringify(e))
  ok(await alice('constater'))
  const etats = Object.fromEntries((ok(await alice('lire')).taches as { numero: number; etat: string }[]).map((t) => [t.numero, t.etat]))
  assert.deepEqual(etats, { 1: 'finie', 2: 'ouverte' })
  assert.match(JSON.stringify(ok(await alice('historique', '1'))), /fusionné sur GitHub/)
})

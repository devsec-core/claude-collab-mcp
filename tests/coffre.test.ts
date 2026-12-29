import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'

// Chaque personne a son dossier et son processus ; les dépôts « GitHub » sont de vrais dépôts Git locaux.
type R = { ok?: any; refus?: string }
function monde() {
  const D = mkdtempSync(join(tmpdir(), 'collab-monde-'))
  const pc = (qui: string, poste = qui) => (...args: string[]) => new Promise<R>((fin, ko) => execFile(process.execPath, [join(import.meta.dirname, 'ouvrier.ts'), ...args], {
    env: { ...process.env, COLLAB_DOSSIER: join(D, `pc-${poste}`), COLLAB_GH: join(import.meta.dirname, 'faux-gh.mjs'), COLLAB_GIT_URL: D.replaceAll('\\', '/'), COLLAB_FAUX_DOSSIER: D, COLLAB_FAUX_MOI: qui },
  }, (e, out, err) => { try { fin(JSON.parse(out)) } catch { ko(new Error(err || String(e))) } }))
  const couper = (qui: string, oui: boolean) => (oui ? writeFileSync(join(D, `coupure-${qui}`), '') : rmSync(join(D, `coupure-${qui}`)))
  return { D, pc, couper, coffre: (p: string) => join(D, `pc-${p}`, 'coffre') }
}
const ok = (r: R) => { assert.equal(r.refus, undefined); return r.ok }
async function duo(m: ReturnType<typeof monde>, qui = ['bob']) {
  const alice = m.pc('alice')
  ok(await alice('creer', 'Équipe Rouge', '', 'equipe'))
  for (const q of qui) { ok(await alice('inviter', q)); ok(await m.pc(q)('rejoindre')) }
  return alice
}

describe('coffre partagé', { concurrency: true }, () => {
test('au même instant, une seule personne prend la tâche et aucun message n’est perdu', async () => {
  const m = monde(), alice = await duo(m, ['bob', 'carla']), bob = m.pc('bob'), carla = m.pc('carla')
  assert.deepEqual(ok(await alice('taches', 'un,deux')).map((t: any) => t.numero), [1, 2])
  const prises = await Promise.all([alice, bob, carla].map((p) => p('prendre', '1')))
  assert.equal(prises.filter((r) => r.ok === 1).length, 1, JSON.stringify(prises))
  assert.equal(prises.filter((r) => r.refus === 'prise').length, 2)
  await Promise.all([alice('publier', 'a1,a2'), bob('publier', 'b1,b2'), carla('taches', 'trois,quatre'), alice('noter', 'essaie')])
  const [a, b] = await Promise.all([alice('lire'), bob('lire')])
  assert.deepEqual([...ok(a).textes].sort(), ['a1', 'a2', 'b1', 'b2'])
  assert.deepEqual(ok(b).textes, ok(a).textes)
  assert.deepEqual(ok(b).taches.map((t: any) => t.numero), [1, 2, 3, 4])
  assert.deepEqual(ok(await bob('suivis')), [['alice', 'Essaie']])
  const id = ok(await bob('proposer'))
  const accords = await Promise.all([alice('accepter', String(id)), bob('accepter', String(id))])
  assert.equal(accords.filter((r) => r.ok).length, 1, JSON.stringify(accords))
})
test('un projet par personne, même depuis un autre ordinateur, et dix personnes au plus', async () => {
  const m = monde(), alice = await duo(m)
  assert.match((await alice('creer', 'Autre', '', 'seul')).refus!, /un projet/)
  assert.match((await m.pc('alice', 'alice2')('creer', 'Autre', '', 'seul')).refus!, /déjà partie/)
  assert.match((await m.pc('bob', 'bob2')('creer', 'Autre', '', 'equipe')).refus!, /déjà partie/)
  ok(await m.pc('bob', 'bob2')('rejoindre', 'alice/claude-collab-equipe-rouge'))
  assert.match((await m.pc('carla')('rejoindre', 'alice/claude-collab-equipe-rouge')).refus ?? '', /.+/)
  assert.equal(existsSync(m.coffre('carla')), false)
  assert.match((await m.pc('bob')('inviter', 'carla')).refus!, /Seule/)
  // Remplit l'équipe jusqu'à neuf, puis deux invités pour la dernière place.
  const e = JSON.parse(readFileSync(join(m.coffre('alice'), 'equipe.json'), 'utf8'))
  assert.equal(e.membres.length, 1, 'la copie d’Alice se met à jour à la prochaine synchronisation')
  for (let i = 0; i < 8; i++) ok(await alice('inviter', `p${i}`))
  assert.match((await alice('inviter', 'carla')).refus!, /10 Claude au plus/)
  ok(await m.pc('bob')('quitter'))
  ok(await m.pc('bob')('creer', 'Le mien', '', 'seul'))
})
test('hors ligne on lit sans pouvoir réserver, et rien n’est perdu ni à moitié écrit', async () => {
  const m = monde(), alice = await duo(m), bob = m.pc('bob')
  ok(await alice('taches', 'un')); ok(await bob('lire'))
  const nu = join(m.D, 'alice', 'claude-collab-equipe-rouge.git'), { renameSync } = await import('node:fs')
  renameSync(nu, `${nu}.coupe`)
  assert.ok((await bob('prendre', '1')).refus)
  const l = ok(await bob('lire'))
  assert.equal(l.taches[0].pris, null); assert.ok(l.erreur)
  // Pendant la coupure, une note est écrite à la main des deux côtés dans le même fichier.
  for (const p of ['alice', 'bob']) writeFileSync(join(m.coffre(p), 'documents', 'regles.md'), `Version de ${p}\n`)
  renameSync(`${nu}.coupe`, nu)
  ok(await alice('lire')); ok(await bob('prendre', '1')); ok(await alice('lire'))
  const docs = readdirSync(join(m.coffre('alice'), 'documents')).filter((f) => f.startsWith('regles'))
  assert.deepEqual(docs.map((f) => readFileSync(join(m.coffre('alice'), 'documents', f), 'utf8').trim()).sort(), ['Version de alice', 'Version de bob'])
})
test('si GitHub ne répond pas, le site prévient que les travaux à valider peuvent manquer', async () => {
  const m = monde(), alice = m.pc('alice')
  ok(await alice('creer', 'Solo', 'nouveau', 'seul'))
  assert.equal(ok(await alice('etat')), null)
  writeFileSync(join(m.D, 'coupure-alice'), '')
  assert.match(ok(await alice('etat')), /travaux à valider.*injoignable/)
})
test('le résumé, l’historique et les objectifs viennent de ce qui a vraiment été fait', async () => {
  const m = monde(), alice = await duo(m), bob = m.pc('bob')
  ok(await alice('taches', 'un,deux')); assert.equal(ok(await bob('visiter', '0')), null)
  ok(await alice('prendre', '1')); ok(await alice('publier', 'Bonjour')); ok(await alice('terminer', '1')); ok(await bob('publier', 'Vu'))
  assert.equal(ok(await bob('visiter', '5')), null, 'une courte pause n’est pas une absence')
  ok(await alice('publier', 'Encore')); ok(await alice('terminer', '2'))
  assert.deepEqual(ok(await bob('visiter', '45')), { finies: [2], messages: 1 })
  assert.deepEqual(ok(await bob('visiter', '46', 'fermer')), { finies: [2], messages: 1 }, 'le résumé reste jusqu’à sa fermeture')
  assert.equal(ok(await bob('visiter', '47')), null)
  assert.deepEqual(ok(await bob('objectif', '1', 'Page  prête')), ['Page prête', null])
  assert.deepEqual(ok(await alice('objectif', '2', 'page prête')), ['Page prête', 'Page prête'])
  assert.deepEqual(ok(await alice('historique', '1')), ['Créée par alice', 'Prise par le Claude de alice', 'Marquée comme terminée par alice', 'Rangée dans l’objectif « Page prête » par bob'])
})
test('un document modifié par quelqu’un d’autre n’est jamais écrasé', async () => {
  const m = monde(), alice = await duo(m), bob = m.pc('bob')
  ok(await alice('document', 'notes.md', 'Un'))
  assert.ok((await bob('document', 'notes.md', 'Autre')).refus)
  const vu = ok(await bob('empreinte', 'notes.md'))
  ok(await alice('document', 'notes.md', 'Deux', vu))
  assert.match((await bob('document', 'notes.md', 'Trois', vu)).refus!, /entre-temps/)
  assert.equal(ok(await bob('lire')).documents.find((d: { nom: string }) => d.nom === 'notes.md').texte.trim(), 'Deux')
})
test('le dossier d’une autre équipe reste inaccessible et equipe.json ne se modifie pas à la main', async () => {
  const m = monde(), alice = m.pc('alice')
  ok(await alice('creer', 'Solo', '', 'seul'))
  writeFileSync(join(m.coffre('alice'), 'equipe.json'), '{"membres":[]}')
  writeFileSync(join(m.coffre('alice'), '.env'), 'SECRET=1')
  assert.equal(ok(await alice('lire')).equipe.nom, 'Solo')
  assert.ok((await m.pc('bob')('rejoindre', 'alice/claude-collab-solo')).refus)
  ok(await alice('inviter', 'bob')); ok(await m.pc('bob')('rejoindre'))
  assert.equal(existsSync(join(m.coffre('bob'), '.env')), false)
  assert.equal(ok(await m.pc('bob')('lire')).equipe.membres.length, 2)
})
})

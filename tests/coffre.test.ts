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

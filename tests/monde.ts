import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Chaque personne a son dossier et son processus ; les dépôts « GitHub » sont de vrais dépôts Git locaux.
export type R = { ok?: any; refus?: string }
export function monde() {
  const D = mkdtempSync(join(tmpdir(), 'collab-monde-'))
  const pc = (qui: string, poste = qui) => (...args: string[]) => new Promise<R>((fin, ko) => execFile(process.execPath, [join(import.meta.dirname, 'ouvrier.ts'), ...args], {
    env: { ...process.env, COLLAB_DOSSIER: join(D, `pc-${poste}`), COLLAB_GH: join(import.meta.dirname, 'faux-gh.mjs'), COLLAB_GIT_URL: D.replaceAll('\\', '/'), COLLAB_FAUX_DOSSIER: D, COLLAB_FAUX_MOI: qui, COLLAB_LANGUE: 'fr' },
  }, (e, out, err) => { try { fin(JSON.parse(out)) } catch { ko(new Error(err || String(e))) } }))
  const couper = (qui: string, oui: boolean) => (oui ? writeFileSync(join(D, `coupure-${qui}`), '') : rmSync(join(D, `coupure-${qui}`)))
  return { D, pc, couper, coffre: (p: string) => join(D, `pc-${p}`, 'coffre') }
}
export const ok = (r: R) => { assert.equal(r.refus, undefined); return r.ok }
export async function duo(m: ReturnType<typeof monde>, qui = ['bob']) {
  const alice = m.pc('alice')
  ok(await alice('creer', 'Équipe Rouge', '', 'equipe'))
  for (const q of qui) { ok(await alice('inviter', q)); ok(await m.pc(q)('rejoindre')) }
  return alice
}

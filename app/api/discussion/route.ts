import { route } from '../../../lib/route.ts'
import { lireEtat } from '../../../lib/salon.ts'
import { avecResume } from '../../../lib/visite.ts'

export const GET = route(async (moi, req) => {
  const e = await avecResume(moi, await lireEtat())
  return e.version === new URL(req.url).searchParams.get('version') ? { version: e.version, synchro: e.synchro } : e
})

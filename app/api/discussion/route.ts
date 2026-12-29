import { route } from '../../../lib/route.ts'
import { lireEtat } from '../../../lib/salon.ts'

export const GET = route(async (_, req) => {
  const e = await lireEtat()
  return e.version === new URL(req.url).searchParams.get('version') ? { version: e.version, synchro: e.synchro } : e
})

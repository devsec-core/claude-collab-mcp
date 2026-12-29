import { lire } from '../../../lib/coffre.ts'
import { chercher } from '../../../lib/recherche.ts'
import { route } from '../../../lib/route.ts'

export const GET = route(async (_, req) => {
  const l = chercher(await lire(), (new URL(req.url).searchParams.get('q') ?? '').slice(0, 200))
  return { total: l.length, resultats: l.slice(0, 8) }
})

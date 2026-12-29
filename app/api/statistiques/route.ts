import { lireBilan } from '../../../lib/bilan.ts'
import { route } from '../../../lib/route.ts'

export const GET = route(async (moi) => ({ ...await lireBilan(moi), maintenant: Date.now() }))

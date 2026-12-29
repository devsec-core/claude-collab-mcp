import { lire } from '../../../lib/coffre.ts'
import { route } from '../../../lib/route.ts'
import { lireSuivis } from '../../../lib/suivi.ts'

export const GET = route(async (moi) => ({ suivis: await lireSuivis(moi, (await lire()).equipe), maintenant: Date.now() }))

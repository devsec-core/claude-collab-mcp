import { z } from 'zod'
import { route } from '../../../lib/route.ts'
import { accepter } from '../../../lib/salon.ts'
import { tr } from '../../../lib/langue.ts'

const Demande = z.object({
  proposition: z.number().int().positive(),
  choix: z.array(z.object({ position: z.number().int().min(1), responsable: z.string().max(40) })).min(1).max(12),
})
export const POST = route(async (moi, req) => {
  const d = Demande.safeParse(await req.json().catch(() => null))
  if (!d.success) return { erreur: tr('Gardez au moins une tâche.') }
  await accepter(moi, d.data.proposition, d.data.choix)
  return {}
})

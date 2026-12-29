import { nettoyer } from '../../../lib/discussion.ts'
import { route } from '../../../lib/route.ts'
import { publier } from '../../../lib/salon.ts'

export const POST = route(async (moi, req) => {
  const { texte } = await req.json().catch(() => ({}))
  const propre = typeof texte === 'string' ? nettoyer(texte.slice(0, 10_000)) : ''
  return propre ? { message: await publier(moi, propre) } : { erreur: 'Écrivez un message.' }
})

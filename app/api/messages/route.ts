import { ecrireChoix, nettoyer } from '../../../lib/discussion.ts'
import { route } from '../../../lib/route.ts'
import { publier } from '../../../lib/salon.ts'
import { tr } from '../../../lib/langue.ts'

export const POST = route(async (moi, req) => {
  const { texte, question } = await req.json().catch(() => ({}))
  const propre = typeof texte === 'string' ? nettoyer(texte.slice(0, 10_000)) : ''
  return propre ? { message: await publier(moi, Number.isSafeInteger(question) ? ecrireChoix(propre, question) : propre) } : { erreur: tr('Écrivez un message.') }
})

import { cleValide, creerCode } from '../../../lib/acces.ts'
import { VERSION } from '../../../lib/config.ts'
import { lireReglages } from '../../../lib/reglages.ts'
import { lire } from '../../../lib/coffre.ts'

export const dynamic = 'force-dynamic'
const garde = (req: Request) => (cleValide(req.headers.get('authorization')) ? null : new Response(null, { status: 401 }))

/** Réservé aux petits programmes de l'ordinateur : état, ouverture du site, arrêt. */
export async function GET(req: Request) {
  const code = lireReglages().projet ? await lire().then((c) => c.equipe.code, () => null) : null
  return garde(req) ?? Response.json({ version: VERSION, code })
}
export async function POST(req: Request) {
  const non = garde(req)
  if (non) return non
  const { action } = await req.json().catch(() => ({}))
  if (action === 'arreter') { setTimeout(() => process.exit(0), 200); return Response.json({ ok: true }) }
  return Response.json({ code: creerCode() })
}

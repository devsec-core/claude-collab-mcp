import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { cleValide } from '../../../lib/acces.ts'
import { lire } from '../../../lib/coffre.ts'
import { serveur } from '../../../lib/mcp.ts'
import { quiSuisJe } from '../../../lib/projet.ts'
import { lireReglages } from '../../../lib/reglages.ts'

export async function POST(req: Request) {
  if (!cleValide(req.headers.get('authorization'))) return new Response(null, { status: 401 })
  const ouvert = lireReglages().projet
  const [moi, contenu] = ouvert ? await Promise.all([quiSuisJe().catch(() => lireReglages().moi ?? null), lire().catch(() => null)]) : [null, null]
  // Sans mémoire entre deux appels : chaque requête a son propre serveur.
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await serveur(moi, contenu?.equipe ?? null, new URL(req.url).port).connect(transport)
  return transport.handleRequest(req)
}
const non = () => new Response(null, { status: 405, headers: { Allow: 'POST' } })
export { non as GET, non as DELETE }

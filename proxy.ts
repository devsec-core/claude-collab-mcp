import { NextResponse, type NextRequest } from 'next/server'
import { cleValide, COOKIE, cookieValide, hoteAccepte, hoteLocal, memeOrigine } from './lib/acces.ts'
import { tr } from './lib/langue.ts'

const ICONES = /^\/(icon\.svg|apple-icon\.png)$/
/** Premier contrôle de chaque requête. Les pages, actions et routes vérifient de nouveau. */
export function proxy(req: NextRequest) {
  const hote = req.headers.get('host'), chemin = req.nextUrl.pathname, local = hoteLocal(hote)
  if (!hoteAccepte(hote)) return new NextResponse(null, { status: 421 })
  // Réservé aux programmes de l'ordinateur : un téléphone ne peut pas les atteindre.
  if (chemin === '/api/mcp' || chemin === '/api/systeme')
    return local && cleValide(req.headers.get('authorization')) && !req.headers.has('origin') ? NextResponse.next() : new NextResponse(null, { status: 401 })
  if (chemin === '/api/preuve') return local && req.method === 'GET' && !req.headers.has('origin') ? NextResponse.next() : new NextResponse(null, { status: 401 })
  if (req.method !== 'GET' && req.method !== 'HEAD' && !memeOrigine(req.headers.get('origin'), hote)) return new NextResponse(null, { status: 403 })
  if (chemin === '/ferme' || chemin === '/ouvrir' || chemin === '/relier' || ICONES.test(chemin)) return NextResponse.next()
  if (!cookieValide(req.cookies.get(COOKIE)?.value, hote))
    return chemin.startsWith('/api/') ? NextResponse.json({ erreur: tr('Accès refusé.') }, { status: 401 }) : NextResponse.redirect(`http://${hote}/ferme`)
  // La page demandée, pour que son squelette ait la bonne forme.
  const entetes = new Headers(req.headers)
  entetes.set('x-adresse', chemin + req.nextUrl.search)
  return NextResponse.next({ request: { headers: entetes } })
}
export const config = { matcher: ['/((?!_next/static/).*)'] }

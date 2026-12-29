import { NextResponse, type NextRequest } from 'next/server'
import { cleValide, COOKIE, cookieValide, hoteLocal, memeOrigine } from './lib/acces.ts'

/** Premier contrôle de chaque requête. Les pages, actions et routes vérifient de nouveau. */
export function proxy(req: NextRequest) {
  const hote = req.headers.get('host'), chemin = req.nextUrl.pathname
  if (!hoteLocal(hote)) return new NextResponse(null, { status: 421 })
  if (chemin === '/api/mcp' || chemin === '/api/systeme')
    return cleValide(req.headers.get('authorization')) && !req.headers.has('origin') ? NextResponse.next() : new NextResponse(null, { status: 401 })
  if (chemin === '/api/preuve' && req.method === 'GET' && !req.headers.has('origin')) return NextResponse.next()
  if (chemin === '/ferme' || chemin === '/ouvrir') return NextResponse.next()
  if (!cookieValide(req.cookies.get(COOKIE)?.value))
    return chemin.startsWith('/api/') ? NextResponse.json({ erreur: 'Accès refusé.' }, { status: 401 }) : NextResponse.redirect(`http://${hote}/ferme`)
  if (req.method !== 'GET' && req.method !== 'HEAD' && !memeOrigine(req.headers.get('origin'), hote)) return new NextResponse(null, { status: 403 })
  return NextResponse.next()
}
export const config = { matcher: ['/((?!_next/static/).*)'] }

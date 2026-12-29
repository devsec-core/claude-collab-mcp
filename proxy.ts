import { NextResponse, type NextRequest } from 'next/server'
import { cleValide, COOKIE, cookieValide, hoteLocal, memeOrigine } from './lib/acces.ts'

/** Premier contrôle de chaque requête. Les pages, actions et routes vérifient de nouveau. */
export function proxy(req: NextRequest) {
  const hote = req.headers.get('host'), chemin = req.nextUrl.pathname
  if (!hoteLocal(hote)) return new NextResponse(null, { status: 421 })
  if (chemin === '/api/mcp' || chemin === '/api/systeme')
    return cleValide(req.headers.get('authorization')) && !req.headers.has('origin') ? NextResponse.next() : new NextResponse(null, { status: 401 })
  return NextResponse.next()
}
export const config = { matcher: ['/((?!_next/static/).*)'] }

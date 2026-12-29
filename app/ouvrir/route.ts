import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE, utiliserCode, valeurCookie } from '../../lib/acces.ts'

/** Ouvre le site avec un code valable une minute et une seule fois. */
export function GET(req: NextRequest) {
  const ok = utiliserCode(req.nextUrl.searchParams.get('code'))
  const r = NextResponse.redirect(`http://${req.headers.get('host')}${ok ? '/' : '/ferme'}`)
  if (ok) r.cookies.set(COOKIE, valeurCookie(), { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 365 * 86400 })
  r.headers.set('Cache-Control', 'no-store')
  return r
}

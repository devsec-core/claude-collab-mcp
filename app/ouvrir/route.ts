import { NextResponse, type NextRequest } from 'next/server'
import { ajouterAppareil, ajouterNavigateur, COOKIE, DUREE_ACCES, hoteLocal, hoteTelephone, memeOrigine, utiliserCode } from '../../lib/acces.ts'

const JOUR = 86400
function repondre(hote: string, jeton: string | null, jours: number) {
  const r = NextResponse.redirect(`http://${hote}${jeton ? '/' : '/ferme'}`, 303)
  if (jeton) r.cookies.set(COOKIE, jeton, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: jours * JOUR })
  r.headers.set('Cache-Control', 'no-store')
  return r
}
/** Ouvre le site sur l'ordinateur, avec un code valable une minute et une seule fois. */
export function GET(req: NextRequest) {
  const hote = req.headers.get('host')
  if (!hoteLocal(hote)) return new NextResponse(null, { status: 404 })
  return repondre(hote!, utiliserCode(req.nextUrl.searchParams.get('code')) ? ajouterNavigateur(req.cookies.get(COOKIE)?.value) : null, DUREE_ACCES.ordinateur)
}
/** Autorise un téléphone. Il faut appuyer sur un bouton : l'aperçu d'un lien ne consomme pas le code. */
export async function POST(req: NextRequest) {
  const hote = req.headers.get('host')
  if (!hoteTelephone(hote) || !memeOrigine(req.headers.get('origin'), hote)) return new NextResponse(null, { status: 404 })
  const code = (await req.formData().catch(() => null))?.get('code')
  const ok = typeof code === 'string' && utiliserCode(code, 'telephone')
  return repondre(hote!, ok ? ajouterAppareil(req.headers.get('user-agent') ?? '') : null, DUREE_ACCES.telephone)
}

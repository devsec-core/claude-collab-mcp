import { preuve } from '../../../lib/acces.ts'

export const dynamic = 'force-dynamic'
export function GET(req: Request) {
  const defi = new URL(req.url).searchParams.get('defi') ?? ''
  return /^[A-Za-z0-9_-]{32,64}$/.test(defi) ? Response.json({ preuve: preuve(defi) }) : new Response(null, { status: 400 })
}

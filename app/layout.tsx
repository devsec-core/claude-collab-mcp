import type { Viewport } from 'next'
import { Hanken_Grotesk } from 'next/font/google'
import { headers } from 'next/headers'
import { connection } from 'next/server'
import { Suspense, type ReactNode } from 'react'
import { etapesDepuis } from '../lib/guide.ts'
import { lireReglages } from '../lib/reglages.ts'
import { redirect } from 'next/navigation'
import { Ecran, Section } from './ecran.tsx'
import { Squelette, type Forme } from './squelette.tsx'
import './style.css'

const police = Hanken_Grotesk({ subsets: ['latin'] })
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f7f7f8' }, { media: '(prefers-color-scheme: dark)', color: '#151517' }] }

const COURT = 600 // en dessous, le squelette ne serait qu'un clignotement
const Pose = async ({ duree }: { duree: number }) => { if (duree) await new Promise((r) => setTimeout(r, duree)); return null }
/** Le squelette à montrer pendant qu'une page s'ouvre ou s'actualise. Aucun hors d'un projet. */
function formeDe(pathname: string, vue: string | null): Forme | null {
  if (pathname === '/') return vue === 'graphe' ? 'graphe' : vue === 'taches' ? 'page' : 'discussion'
  return /^\/(claude|documents|equipe|nouvelle|recherche|tache|telephone)(\/|$)/.test(pathname) ? 'page' : null
}

export default async function Layout({ children }: { children: ReactNode }) {
  await connection() // le thème et la langue choisis sont lus à chaque ouverture
  const { theme, langue, projet, guide } = lireReglages()
  const h = await headers(), { pathname, searchParams } = new URL(h.get('x-adresse') ?? '/ferme', 'http://x'), vue = searchParams.get('vue')
  const forme = formeDe(pathname, vue), entiere = h.get('accept')?.includes('text/html')
  // Avant le squelette : ensuite, il serait trop tard pour renvoyer ailleurs proprement.
  if (entiere && forme && !projet) redirect('/bienvenue')
  const aLire = etapesDepuis(guide).length > 0
  if (entiere && pathname === '/' && !vue && aLire) redirect('/guide')
  if (entiere && projet && (pathname === '/bienvenue' || (pathname === '/guide' && !searchParams.has('tout') && !aLire))) redirect('/')
  // Seulement quand le navigateur charge la page entière : passer d'une page à l'autre reste immédiat.
  const duree = forme && entiere ? COURT : 0
  return <html lang={langue ?? 'fr'} data-theme={theme}><body className={police.className}><Ecran /><Suspense fallback={forme && <Squelette forme={forme} />}>{children}<Pose duree={duree} /><Section /></Suspense></body></html>
}

import type { Viewport } from 'next'
import { Hanken_Grotesk } from 'next/font/google'
import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { lireReglages } from '../lib/reglages.ts'
import { Ecran } from './ecran.tsx'
import './style.css'

const police = Hanken_Grotesk({ subsets: ['latin'] })
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f7f7f8' }, { media: '(prefers-color-scheme: dark)', color: '#151517' }] }

export default async function Layout({ children }: { children: ReactNode }) {
  await connection() // le thème et la langue choisis sont lus à chaque ouverture
  const { theme, langue } = lireReglages()
  return <html lang={langue ?? 'fr'} data-theme={theme}><body className={police.className}><Ecran />{children}</body></html>
}

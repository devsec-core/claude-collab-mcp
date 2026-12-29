import type { Metadata } from 'next'
import { Hanken_Grotesk } from 'next/font/google'
import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { NOM } from '../lib/config.ts'
import { lireReglages } from '../lib/reglages.ts'
import './style.css'

const police = Hanken_Grotesk({ subsets: ['latin'] })
export const metadata: Metadata = { title: NOM }

export default async function Layout({ children }: { children: ReactNode }) {
  await connection() // le thème choisi est lu à chaque ouverture
  return <html lang="fr" data-theme={lireReglages().theme}><body className={police.className}>{children}</body></html>
}

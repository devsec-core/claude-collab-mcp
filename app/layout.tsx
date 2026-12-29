import type { Metadata } from 'next'
import { Hanken_Grotesk } from 'next/font/google'
import type { ReactNode } from 'react'
import { NOM } from '../lib/config.ts'
import './style.css'

const police = Hanken_Grotesk({ subsets: ['latin'] })
export const metadata: Metadata = { title: NOM }

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body className={police.className}>{children}</body></html>
}

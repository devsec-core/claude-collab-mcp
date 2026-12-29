import Link from 'next/link'
import type { MouseEvent } from 'react'
import { NOM, type Personne } from '../lib/config.ts'
import { Photo } from './photo.tsx'

export type Vue = 'discussion' | 'taches' | 'graphe' | 'claude' | 'equipe'
const adresses: Record<Vue, string> = { discussion: '/', taches: '/?vue=taches', graphe: '/?vue=graphe', claude: '/claude', equipe: '/equipe' }

/** `choisir` change de vue sans recharger ; sans lui, ce sont de simples liens. */
export function Entete({ moi, depot, vue, attente = 0, choisir }: {
  moi: Personne; depot: string | null; vue?: Vue; attente?: number; choisir?: (adresse: string) => void
}) {
  const lien = (v: Vue, nom: string) => (
    <Link href={adresses[v]} aria-current={vue === v ? 'page' : undefined}
      onClick={choisir && v !== 'claude' && v !== 'equipe' ? ((e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        choisir(adresses[v])
      }) : undefined}>{nom}{v === 'taches' && attente > 0 && <span className="nombre">{attente}<span className="masque"> en attente de vous</span></span>}</Link>
  )
  return (
    <header className="barre">
      <strong className="marque">{NOM}</strong>
      <nav aria-label="Vues">{lien('discussion', 'Discussion')}{lien('taches', 'Tâches')}{lien('graphe', 'Graphique')}{lien('claude', 'Mon Claude')}</nav>
      <div className="compte">
        <a href={`https://github.com/${depot ?? moi.login}`} target="_blank" rel="noreferrer" title={`Ouvrir ${depot ?? moi.login} sur GitHub`}>
          <Photo id={moi.id} taille={32} />
          <span><strong>{moi.login}</strong><small>{depot ?? 'Compte GitHub'}</small></span>
        </a>
        <nav aria-label="Projet">
          <Link className="lien" href="/equipe" aria-current={vue === 'equipe' ? 'page' : undefined}>Équipe</Link>
          <Link className="lien" href="/guide?tout">Guide</Link>
        </nav>
      </div>
    </header>
  )
}

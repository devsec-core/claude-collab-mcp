import Link from 'next/link'
import type { MouseEvent, ReactNode } from 'react'
import { NOM, type Personne } from '../lib/config.ts'
import { Photo } from './photo.tsx'

export type Vue = 'discussion' | 'taches' | 'documents' | 'graphe' | 'claude' | 'equipe' | 'recherche'
const adresses: Record<Vue, string> = { discussion: '/', taches: '/?vue=taches', documents: '/documents', recherche: '/recherche', graphe: '/?vue=graphe', claude: '/claude', equipe: '/equipe' }

/** `choisir` change de vue sans recharger ; sans lui, ce sont de simples liens. */
export function Entete({ moi, depot, vue, attente = 0, choisir }: {
  moi: Personne; depot: string | null; vue?: Vue; attente?: number; choisir?: (adresse: string) => void
}) {
  const lien = (v: Vue, nom: ReactNode) => (
    <Link href={adresses[v]} aria-current={vue === v ? 'page' : undefined}
      onClick={choisir && (v === 'discussion' || v === 'taches' || v === 'graphe') ? ((e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        choisir(adresses[v])
      }) : undefined}>{nom}{v === 'taches' && attente > 0 && <span className="nombre">{attente}<span className="masque"> en attente de vous</span></span>}</Link>
  )
  return (
    <header className="barre">
      <strong className="marque">{NOM}</strong>
      <Link className="loupe" href={adresses.recherche} aria-label="Rechercher" title="Rechercher" aria-current={vue === 'recherche' ? 'page' : undefined}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="7.75" cy="7.75" r="5" /><path d="M11.5 11.5L15.5 15.5" /></svg>
      </Link>
      <nav aria-label="Vues">{lien('discussion', 'Discussion')}{lien('taches', 'Tâches')}{lien('documents', 'Documents')}{lien('graphe', 'Graphique')}{lien('claude', <span><span className="large">Mon </span>Claude</span>)}</nav>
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

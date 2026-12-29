import Link from 'next/link'
import type { MouseEvent } from 'react'
import { NOM, type Personne } from '../lib/config.ts'
import { Chercher } from './chercher.tsx'
import { Photo } from './photo.tsx'
import { Theme } from './theme.tsx'

export type Vue = 'discussion' | 'taches' | 'documents' | 'graphe' | 'claude' | 'equipe' | 'recherche'
const adresses: Record<Vue, string> = { discussion: '/', taches: '/?vue=taches', documents: '/documents', recherche: '/recherche', graphe: '/?vue=graphe', claude: '/claude', equipe: '/equipe' }

const icones: Partial<Record<Vue, string>> = {
  discussion: 'M3 4h12v8.5H8.5L5.5 15v-2.5H3z', taches: 'M2.75 5l1.4 1.4L6.6 4M9.5 5.25h5.75M2.75 12l1.4 1.4L6.6 11M9.5 12.25h5.75',
  documents: 'M4.75 2.5h5.5l3 3v10h-8.5zM10.25 2.5v3h3', graphe: 'M2.5 15.25v-6l4 2.5v-2.5l4 2.5V3h5v12.25z', claude: 'M2.5 3.5h13v11h-13zM5.5 7l2 2-2 2M9.5 11h3',
}

/** `choisir` change de vue sans recharger ; sans lui, ce sont de simples liens. */
export function Entete({ moi, depot, vue, attente = 0, choisir }: {
  moi: Personne; depot: string | null; vue?: Vue; attente?: number; choisir?: (adresse: string) => void
}) {
  const lien = (v: Vue, nom: string) => (
    <Link href={adresses[v]} aria-current={vue === v ? 'page' : undefined}
      onClick={choisir && (v === 'discussion' || v === 'taches' || v === 'graphe') ? ((e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        choisir(adresses[v])
      }) : undefined}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icones[v]} /></svg>
      <span>{v === 'claude' && <span className="large">{'Mon '}</span>}{nom}</span>{v === 'taches' && attente > 0 && <span className="nombre">{attente}<span className="masque"> en attente de vous</span></span>}</Link>
  )
  return (
    <header className="barre">
      <strong className="marque">{NOM}</strong>
      <Chercher actif={vue === 'recherche'} />
      <nav aria-label="Vues">{lien('discussion', 'Discussion')}{lien('taches', 'Tâches')}{lien('documents', 'Documents')}{lien('graphe', 'Graphique')}{lien('claude', 'Claude')}</nav>
      <div className="compte">
        <a href={`https://github.com/${depot ?? moi.login}`} target="_blank" rel="noreferrer" title={`Ouvrir ${depot ?? moi.login} sur GitHub`}>
          <Photo id={moi.id} taille={32} />
          <span><strong>{moi.login}</strong><small>{depot ?? 'Compte GitHub'}</small></span>
        </a>
        <div className="plus">
          <nav aria-label="Projet">
            <Link className="lien" href="/equipe" aria-current={vue === 'equipe' ? 'page' : undefined}>Équipe</Link>
            <Link className="lien" href="/guide?tout">Guide</Link>
          </nav>
          <Theme />
        </div>
      </div>
    </header>
  )
}

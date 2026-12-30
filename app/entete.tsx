import Link from 'next/link'
import type { MouseEvent } from 'react'
import type { Personne } from '../lib/config.ts'
import { Chercher } from './chercher.tsx'
import { Logo } from './logo.tsx'
import { Menu } from './menu.tsx'
import { dire, tr } from '../lib/langue.ts'

export type Vue = 'discussion' | 'taches' | 'documents' | 'graphe' | 'claude' | 'equipe' | 'recherche' | 'telephone'
const adresses: Record<Vue, string> = { discussion: '/', taches: '/?vue=taches', documents: '/documents', recherche: '/recherche', graphe: '/?vue=graphe', claude: '/claude', equipe: '/equipe', telephone: '/telephone' }
const noms: Record<Vue, string> = { discussion: 'Discussion', taches: 'Tâches', documents: 'Documents', graphe: 'Graphique', claude: 'Claude', equipe: 'Équipe', recherche: 'Rechercher', telephone: 'Téléphone' }

const icones: Partial<Record<Vue, string>> = {
  discussion: 'M3 4h12v8.5H8.5L5.5 15v-2.5H3z', taches: 'M2.75 5l1.4 1.4L6.6 4M9.5 5.25h5.75M2.75 12l1.4 1.4L6.6 11M9.5 12.25h5.75',
  documents: 'M4.75 2.5h5.5l3 3v10h-8.5zM10.25 2.5v3h3', graphe: 'M7 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0M2 13.75a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 13.75a2 2 0 1 0 4 0a2 2 0 1 0-4 0M8.1 5.8L4.9 11.95M9.9 5.8l3.2 6.15M6 13.75h6', claude: 'M2.5 3.5h13v11h-13zM5.5 7l2 2-2 2M9.5 11h3',
}

/** `neuve` : version plus récente à installer. `attente` : tâches à décider. `total` : tout ce qui attend la personne, écrit dans l'onglet du navigateur. */
export type EnTete = { projet: string; moi: Personne; depot: string | null; attente: number; total: number; ordinateur: boolean; neuve: string | null }
/** `choisir` change de vue sans recharger ; sans lui, ce sont de simples liens. */
export function Entete({ projet, moi, depot, vue, titre, attente, total, ordinateur, neuve, choisir }: EnTete & { vue?: Vue; titre?: string; choisir?: (adresse: string) => void }) {
  const nom = titre ?? (vue ? dire(noms[vue]) : tr('Guide'))
  const aller = (v: Vue) => (choisir && (v === 'discussion' || v === 'taches' || v === 'graphe') ? (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    choisir(adresses[v])
  } : undefined)
  const lien = (v: Vue) => (
    <Link href={adresses[v]} aria-current={vue === v ? 'page' : undefined} title={dire(noms[v])} onClick={aller(v)}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icones[v]} /></svg>
      <span>{v === 'claude' ? <><span className="large">{tr('Mon Claude')}</span><span className="court">Claude</span></> : dire(noms[v])}</span>{v === 'taches' && attente > 0 && <span className="nombre">{attente}<span className="masque"> {tr('en attente de vous')}</span></span>}</Link>
  )
  return (
    <header className="barre">
      <title>{`${total ? `(${total}) ` : ''}${nom}`}</title>
      <Link className="marque" href="/" aria-label={tr('{0}, accueil', projet)} title={projet} onClick={aller('discussion')}><Logo /><strong>{projet}</strong></Link>
      <span className="ici" aria-hidden="true"><small>{projet}</small>{nom}</span>
      <Chercher actif={vue === 'recherche'} />
      <nav aria-label={tr('Vues')}>{lien('discussion')}{lien('taches')}{lien('documents')}{lien('graphe')}{lien('claude')}</nav>
      {neuve && <Link className="maj" href="/equipe#mise-a-jour"><strong>{tr('Version {0} disponible', neuve)}</strong><span>{tr('Voir comment l’installer')}</span></Link>}
      <Menu moi={moi} depot={depot} vue={vue} ordinateur={ordinateur} neuve={neuve} />
    </header>
  )
}

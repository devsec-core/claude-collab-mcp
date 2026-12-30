'use client'
import type { Personne } from '../lib/config.ts'
import { Choix } from './choix.tsx'
import { Photo } from './photo.tsx'
import { tr } from '../lib/langue.ts'

const Equipe = () => <svg width="22" height="22" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M2.5 14.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11.75 3.7a2.5 2.5 0 0 1 0 4.6M13.25 10.9c1.5.6 2.25 1.9 2.25 3.6" /></svg>

/** Toute l'équipe (`''`) ou une personne. `claude` : on choisit son Claude, pas elle. */
export const ChoixPersonne = ({ personnes, qui, choisir, claude = false }: { claude?: boolean; personnes: Personne[]; qui: string; choisir: (login: string) => void }) => (
  <Choix nom={tr('Personne')} valeur={qui} choisir={choisir}
    options={[{ valeur: '', nom: tr('Toute l’équipe'), image: <Equipe /> }, ...personnes.map((p) => ({ valeur: p.login, nom: claude ? tr('Claude de {0}', p.login) : p.login, lettres: p.login, image: <Photo id={p.id} taille={22} /> }))]} />
)

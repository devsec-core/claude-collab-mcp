'use client'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import type { Personne } from '../lib/config.ts'
import type { Vue } from './entete.tsx'
import { Langues } from './langue.tsx'
import { Photo } from './photo.tsx'
import { Theme } from './theme.tsx'
import { tr } from '../lib/langue.ts'

/** Le compte, le dépôt et les réglages, réunis sous la photo. */
export function Menu({ moi, depot, vue, ordinateur, neuve }: { neuve: string | null; moi: Personne; depot: string | null; vue?: Vue; ordinateur: boolean }) {
  const boite = useRef<HTMLDetailsElement>(null)
  const fermer = () => { if (boite.current) boite.current.open = false }
  // Sur un téléphone, la page ouverte se signale : l'ordinateur montre ainsi les appareils connectés.
  useEffect(() => {
    if (ordinateur) return
    const signaler = () => { if (!document.hidden) void fetch('/api/presence', { cache: 'no-store' }).catch(() => {}) }
    signaler()
    const t = setInterval(signaler, 10_000)
    document.addEventListener('visibilitychange', signaler)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', signaler) }
  }, [ordinateur])
  useEffect(() => {
    const dehors = (e: Event) => {
      const b = boite.current
      if (!b?.open) return
      if (e instanceof KeyboardEvent) { if (e.key === 'Escape') { b.open = false; b.querySelector('summary')?.focus() } } else if (!b.contains(e.target as Node)) b.open = false
    }
    addEventListener('pointerdown', dehors)
    addEventListener('keydown', dehors)
    return () => { removeEventListener('pointerdown', dehors); removeEventListener('keydown', dehors) }
  }, [])
  const ici = (v: Vue) => (vue === v ? 'page' : undefined)
  return (
    <details ref={boite} className="menu">
      <summary title={tr('Compte et réglages')}>
        <Photo id={moi.id} taille={32} />
        <span><strong>{moi.login}</strong><small>{depot ?? tr('Compte GitHub')}</small></span>
        <span className="masque">{tr('Compte et réglages')}</span>
      </summary>
      <div>
        <a href={`https://github.com/${depot ?? moi.login}`} target="_blank" rel="noreferrer" onClick={fermer}><span>{tr('Ouvrir sur GitHub')}<small>{depot ?? moi.login}</small></span></a>
        <Link href="/equipe" aria-current={ici('equipe')} onClick={fermer}>{tr('Équipe')}</Link>
        {ordinateur && <Link href="/telephone" aria-current={ici('telephone')} onClick={fermer}>{tr('Ouvrir sur téléphone')}</Link>}
        {neuve && <Link href="/equipe#mise-a-jour" onClick={fermer}>{tr('Installer la version {0}', neuve)}</Link>}
        <Link href="/guide?tout" onClick={fermer}>{tr('Guide')}</Link>
        <Theme />
        <Langues />
        {ordinateur && <Link className="partir" href="/equipe#partir" onClick={fermer}>{tr('Se déconnecter ou supprimer')}</Link>}
      </div>
    </details>
  )
}

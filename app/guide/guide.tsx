'use client'
import { useEffect, useRef, useState } from 'react'
import type { Etape } from '../../lib/guide.ts'
import { terminerGuide } from '../actions.ts'
import { dire, tr } from '../../lib/langue.ts'

export function Guide({ etapes, nouveau }: { etapes: Etape[]; nouveau: boolean }) {
  const [i, setI] = useState(0)
  const titre = useRef<HTMLHeadingElement>(null)
  const e = etapes[i], fin = i === etapes.length - 1
  useEffect(() => { if (i) titre.current?.focus() }, [i])
  return (
    <main className="guide">
      <title>{nouveau ? tr('Nouveautés') : tr('Guide')}</title>
      <header>
        <p>{nouveau ? tr('Nouveautés') : tr('Guide')}, {i + 1} {tr('sur')} {etapes.length}</p>
        <form action={terminerGuide}><button className="lien">{tr('Passer')}</button></form>
      </header>
      <progress value={i + 1} max={etapes.length} aria-hidden="true" />
      <div>
        <h1 ref={titre} tabIndex={-1}>{dire(e.titre)}</h1>
        {e.texte.map((t) => <p key={t}>{dire(t)}</p>)}
        {e.lien && <a href={e.lien.adresse} target="_blank" rel="noreferrer">{dire(e.lien.nom)} {tr('dans un nouvel onglet')}</a>}
      </div>
      <footer>
        <button type="button" className="bouton secondaire" disabled={!i} onClick={() => setI(i - 1)}>{tr('Précédent')}</button>
        {fin
          ? <form action={terminerGuide}><button className="bouton">{tr('Commencer')}</button></form>
          : <button type="button" className="bouton" onClick={() => setI(i + 1)}>{tr('Suivant')}</button>}
      </footer>
    </main>
  )
}

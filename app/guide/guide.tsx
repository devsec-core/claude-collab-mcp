'use client'
import { useEffect, useRef, useState } from 'react'
import type { Etape } from '../../lib/guide.ts'
import { terminerGuide } from '../actions.ts'

export function Guide({ etapes, nouveau }: { etapes: Etape[]; nouveau: boolean }) {
  const [i, setI] = useState(0)
  const titre = useRef<HTMLHeadingElement>(null)
  const e = etapes[i], fin = i === etapes.length - 1
  useEffect(() => { if (i) titre.current?.focus() }, [i])
  return (
    <main className="guide">
      <title>{nouveau ? 'Nouveautés' : 'Guide'}</title>
      <header>
        <p>{nouveau ? 'Nouveautés' : 'Guide'}, {i + 1} sur {etapes.length}</p>
        <form action={terminerGuide}><button className="lien">Passer</button></form>
      </header>
      <progress value={i + 1} max={etapes.length} aria-hidden="true" />
      <div>
        <h1 ref={titre} tabIndex={-1}>{e.titre}</h1>
        {e.texte.map((t) => <p key={t}>{t}</p>)}
        {e.lien && <a href={e.lien.adresse} target="_blank" rel="noreferrer">{e.lien.nom} dans un nouvel onglet</a>}
      </div>
      <footer>
        <button type="button" className="bouton secondaire" disabled={!i} onClick={() => setI(i - 1)}>Précédent</button>
        {fin
          ? <form action={terminerGuide}><button className="bouton">Commencer</button></form>
          : <button type="button" className="bouton" onClick={() => setI(i + 1)}>Suivant</button>}
      </footer>
    </main>
  )
}

'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import type { Etape } from '../../lib/guide.ts'
import { terminerGuide } from '../actions.ts'
import { Squelette } from '../squelette.tsx'
import { dire, tr } from '../../lib/langue.ts'

const COURT = 900 // en dessous, le squelette ne serait qu'un clignotement

export function Guide({ etapes, nouveau }: { etapes: Etape[]; nouveau: boolean }) {
  const [i, setI] = useState(0)
  const titre = useRef<HTMLHeadingElement>(null)
  const e = etapes[i], fin = i === etapes.length - 1
  const routeur = useRouter(), [ouvre, ouvrir] = useTransition()
  const terminer = () => ouvrir(async () => {
    await Promise.all([terminerGuide(), new Promise((r) => setTimeout(r, COURT))])
    // Le contenu apparaît en douceur cette fois-ci seulement.
    document.documentElement.dataset.arrive = ''
    setTimeout(() => delete document.documentElement.dataset.arrive, 2500)
    ouvrir(() => routeur.replace('/'))
  })
  useEffect(() => { if (i) titre.current?.focus() }, [i])
  if (ouvre) return <Squelette />
  return (
    <main className="guide">
      <title>{nouveau ? tr('Nouveautés') : tr('Guide')}</title>
      <header>
        <p>{nouveau ? tr('Nouveautés') : tr('Guide')}, {i + 1} {tr('sur')} {etapes.length}</p>
        <button type="button" className="lien" onClick={terminer}>{tr('Passer')}</button>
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
          ? <button type="button" className="bouton" onClick={terminer}>{tr('Commencer')}</button>
          : <button type="button" className="bouton" onClick={() => setI(i + 1)}>{tr('Suivant')}</button>}
      </footer>
    </main>
  )
}

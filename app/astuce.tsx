'use client'
import { useState } from 'react'
import type { Etape } from '../lib/guide.ts'
import { lireAstuce } from './actions.ts'

/** Une étape du guide, montrée à la première visite de sa page. */
export function Astuce({ etape }: { etape?: Etape }) {
  const [lue, setLue] = useState(false)
  if (!etape || lue) return null
  return (
    <section className="astuce" aria-label={etape.titre}>
      <strong>{etape.titre}</strong>
      {etape.texte.map((t) => <p key={t}>{t}</p>)}
      <button type="button" className="lien" onClick={() => { setLue(true); void lireAstuce(etape.id) }}>Compris</button>
    </section>
  )
}

'use client'
import { useState } from 'react'
import type { Etape } from '../lib/guide.ts'
import { lireAstuce } from './actions.ts'
import { dire, tr } from '../lib/langue.ts'

/** Une étape du guide, montrée à la première visite de sa page. */
export function Astuce({ etape }: { etape?: Etape }) {
  const [lue, setLue] = useState(false)
  if (!etape || lue) return null
  return (
    <section className="astuce" aria-label={dire(etape.titre)}>
      <strong>{dire(etape.titre)}</strong>
      {etape.texte.map((t) => <p key={t}>{dire(t)}</p>)}
      <button type="button" className="lien" onClick={() => { setLue(true); void lireAstuce(etape.id) }}>{tr('Compris')}</button>
    </section>
  )
}

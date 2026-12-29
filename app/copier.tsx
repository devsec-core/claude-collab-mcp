'use client'
import { useState } from 'react'

export function Copier({ texte, nom = 'Copier' }: { texte: string; nom?: string }) {
  const [etat, setEtat] = useState('')
  return (
    <button type="button" className="copier" onClick={async () => {
      try { await navigator.clipboard.writeText(texte); setEtat('Copié') } catch { setEtat('Copie impossible') }
      setTimeout(() => setEtat(''), 2000)
    }}><span role="status">{etat || nom}</span></button>
  )
}

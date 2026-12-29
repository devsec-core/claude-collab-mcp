'use client'
import { useState } from 'react'
import { tr } from '../lib/langue.ts'

/** Sur un téléphone, le site n'a pas d'adresse https : le presse-papiers moderne y est refusé. */
async function copier(texte: string) {
  try { await navigator.clipboard.writeText(texte); return true } catch { /* ancienne méthode */ }
  const t = document.createElement('textarea')
  t.value = texte; t.readOnly = true; t.className = 'masque'
  document.body.append(t)
  t.select()
  const ok = document.execCommand('copy')
  t.remove()
  return ok
}

export function Copier({ texte, nom = tr('Copier'), principal = false }: { texte: string; nom?: string; principal?: boolean }) {
  const [etat, setEtat] = useState('')
  return (
    <><button type="button" className={principal ? 'bouton' : 'copier'} onClick={async () => {
      setEtat(await copier(texte) ? tr('Copié') : tr('Copie impossible'))
      setTimeout(() => setEtat(''), 2000)
    }}>{etat || nom}</button><span role="status" className="masque">{etat}</span></>
  )
}

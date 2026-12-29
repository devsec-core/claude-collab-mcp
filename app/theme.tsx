'use client'
import { useEffect, useRef, useState } from 'react'
import { choisirTheme } from './actions.ts'

const themes = [['', 'Comme l’ordinateur'], ['clair', 'Clair'], ['sombre', 'Sombre']] as const

/** Le choix est gardé dans les réglages de cet ordinateur. */
export function Theme() {
  const boite = useRef<HTMLDetailsElement>(null)
  const [choix, setChoix] = useState('')
  useEffect(() => {
    setChoix(document.documentElement.dataset.theme ?? '')
    const dehors = (e: Event) => { const b = boite.current; if (b?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !b.contains(e.target as Node))) b.open = false }
    addEventListener('pointerdown', dehors)
    addEventListener('keydown', dehors)
    return () => { removeEventListener('pointerdown', dehors); removeEventListener('keydown', dehors) }
  }, [])
  function choisir(v: string) {
    setChoix(v)
    if (v) document.documentElement.dataset.theme = v
    else delete document.documentElement.dataset.theme
    void choisirTheme(v)
  }
  return (
    <details ref={boite} className="theme">
      <summary title="Thème">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true"><circle cx="9" cy="9" r="6.25" /><path d="M9 2.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" /></svg>
        <span className="masque">Thème</span>
      </summary>
      <fieldset>
        <legend className="masque">Thème</legend>
        {themes.map(([v, nom]) => <label key={v}><input type="radio" name="theme" checked={choix === v} onChange={() => choisir(v)} />{nom}</label>)}
      </fieldset>
    </details>
  )
}

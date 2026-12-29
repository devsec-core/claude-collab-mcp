'use client'
import { useEffect, useState } from 'react'
import { choisirTheme } from './actions.ts'

const themes = [['', 'Auto', 'Comme l’ordinateur'], ['clair', 'Clair', 'Clair'], ['sombre', 'Sombre', 'Sombre']] as const

/** Le choix est gardé dans les réglages de cet ordinateur. */
export function Theme() {
  const [choix, setChoix] = useState('')
  useEffect(() => setChoix(document.documentElement.dataset.theme ?? ''), [])
  function choisir(v: string) {
    setChoix(v)
    if (v) document.documentElement.dataset.theme = v
    else delete document.documentElement.dataset.theme
    void choisirTheme(v)
  }
  return (
    <fieldset className="theme">
      <legend>Thème</legend>
      <div className="formes">{themes.map(([v, nom, long]) => <label key={v} title={long}><input type="radio" name="theme" checked={choix === v} onChange={() => choisir(v)} />{nom}</label>)}</div>
    </fieldset>
  )
}

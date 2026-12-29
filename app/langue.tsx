'use client'
import { langue, langues, tr } from '../lib/langue.ts'
import { choisirLangue } from './actions.ts'

/** Le choix vaut pour cet ordinateur. La page est relue en entier : tous ses textes changent. */
export function Langues() {
  return (
    <fieldset className="theme">
      <legend>{tr('Langue')}</legend>
      <div className="formes">{langues.map(([v, nom]) => <label key={v} lang={v}><input type="radio" name="langue" defaultChecked={langue() === v} onChange={() => void choisirLangue(v).then(() => location.reload())} />{nom}</label>)}</div>
    </fieldset>
  )
}

'use client'
import { useState, useTransition } from 'react'
import { reglerContinu } from './actions.ts'
import { tr } from '../lib/langue.ts'

const CHOIX = [0, 2, 3, 5, 10]
/** Combien de tâches Claude peut enchaîner seul. Le choix est enregistré dès qu'il change. */
export function Continu({ valeur }: { valeur: number }) {
  const [choix, setChoix] = useState(valeur), [etat, setEtat] = useState(''), [attente, partir] = useTransition()
  return (
    <fieldset className="confier">
      <legend>{tr('Suites au plus, après une tâche finie')}</legend>
      <div className="qui">
        {CHOIX.map((n) => (
          <label key={n}>
            <input type="radio" name="continu" value={n} checked={choix === n} disabled={attente} onChange={() => {
              const avant = choix
              setChoix(n)
              partir(async () => { const r = await reglerContinu(n); if (r.erreur) setChoix(avant); setEtat(r.erreur ?? r.ok ?? '') })
            }} />
            {n || tr('Aucune')}
          </label>
        ))}
      </div>
      <p role="status" className="retour">{etat}</p>
    </fieldset>
  )
}

'use client'
import { tr } from '../lib/langue.ts'
export default function Erreur({ reset }: { reset: () => void }) {
  return (
    <main className="connexion">
      <title>{tr('Erreur')}</title>
      <h1>{tr('La page n’a pas pu se charger')}</h1>
      <p>{tr('Vérifiez que GitHub est connecté sur cet ordinateur avec le compte de ce projet, puis réessayez.')}</p>
      <button className="bouton" onClick={reset}>{tr('Réessayer')}</button>
    </main>
  )
}

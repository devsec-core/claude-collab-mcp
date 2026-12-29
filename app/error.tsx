'use client'
export default function Erreur({ reset }: { reset: () => void }) {
  return (
    <main className="connexion">
      <title>Erreur</title>
      <h1>La page n’a pas pu se charger</h1>
      <p>Vérifiez que GitHub est connecté sur cet ordinateur avec le compte de ce projet, puis réessayez.</p>
      <button className="bouton" onClick={reset}>Réessayer</button>
    </main>
  )
}

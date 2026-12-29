import Link from 'next/link'

export default function Introuvable() {
  return (
    <main className="connexion">
      <title>Page introuvable</title>
      <h1>Cette page n’existe pas</h1>
      <p>La tâche a peut-être été supprimée, ou l’adresse est incomplète.</p>
      <Link className="bouton" href="/">Revenir à la discussion</Link>
    </main>
  )
}

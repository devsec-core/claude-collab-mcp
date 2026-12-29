import Link from 'next/link'
import { tr } from '../lib/langue.ts'

export default function Introuvable() {
  return (
    <main className="connexion">
      <title>{tr('Page introuvable')}</title>
      <h1>{tr('Cette page n’existe pas')}</h1>
      <p>{tr('La tâche a peut-être été supprimée, ou l’adresse est incomplète.')}</p>
      <Link className="bouton" href="/">{tr('Revenir à la discussion')}</Link>
    </main>
  )
}

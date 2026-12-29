import Link from 'next/link'
import { lire } from '../../lib/coffre.ts'
import { titreDocument } from '../../lib/format.ts'
import { ouvrirPage } from '../../lib/session.ts'
import { Entete } from '../entete.tsx'

/** Première phrase lisible, pour reconnaître le document. */
const apercu = (t: string) => t.split('\n').map((l) => l.replace(/^[#>\s*-]+/, '').replace(/\*\*|`/g, '').trim()).filter(Boolean).slice(0, 2).join('. ').slice(0, 140)

export default async function Documents() {
  const { moi, equipe, attente } = await ouvrirPage()
  const { documents } = await lire()
  return (
    <div className="cadre">
      <Entete moi={moi} depot={equipe.code} vue="documents" attente={attente} />
      <main className="page">
        <div className="titre"><h1>Documents</h1><Link className="bouton secondaire" href="/documents/nouveau">Ajouter un document</Link></div>
        <p className="resume">Les règles, les décisions et les notes du projet. Votre Claude les lit avant de proposer du travail.</p>
        {documents.length ? (
          <ul className="liste">{documents.map((d) => (
            <li key={d.nom}><Link href={`/documents/${encodeURIComponent(d.nom)}`}><strong>{titreDocument(d.nom)}</strong><span>{apercu(d.texte)}</span></Link></li>
          ))}</ul>
        ) : <p className="rien">Aucun document pour le moment.</p>}
      </main>
    </div>
  )
}

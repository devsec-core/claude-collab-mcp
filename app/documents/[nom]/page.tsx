import Link from 'next/link'
import { titreDocument } from '../../../lib/format.ts'
import { ouvrirPage } from '../../../lib/session.ts'
import { Entete } from '../../entete.tsx'
import { Retour } from '../../retour.tsx'
import { Texte } from '../../texte.tsx'
import { ouvrirDocument } from '../ouvrir.ts'

export default async function Page({ params }: { params: Promise<{ nom: string }> }) {
  const { moi, equipe, attente } = await ouvrirPage()
  const d = await ouvrirDocument(params)
  return (
    <div className="cadre">
      <Entete moi={moi} depot={equipe.code} vue="documents" attente={attente} />
      <main className="page">
        <Retour vers="/documents" nom="Tous les documents" />
        <div className="titre"><h1>{titreDocument(d.nom)}</h1><Link className="bouton secondaire" href={`/documents/${encodeURIComponent(d.nom)}/modifier`}>Modifier</Link></div>
        <Texte source={d.texte} />
      </main>
    </div>
  )
}

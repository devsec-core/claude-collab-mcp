import Link from 'next/link'
import { titreDocument } from '../../../lib/format.ts'
import { ouvrirPage } from '../../../lib/session.ts'
import { Entete } from '../../entete.tsx'
import { Retour } from '../../retour.tsx'
import { Texte } from '../../texte.tsx'
import { ouvrirDocument } from '../ouvrir.ts'
import { tr } from '../../../lib/langue.ts'

export default async function Page({ params }: { params: Promise<{ nom: string }> }) {
  const { entete } = await ouvrirPage()
  const d = await ouvrirDocument(params)
  return (
    <div className="cadre">
      <Entete {...entete} vue="documents" titre={titreDocument(d.nom)} />
      <main className="page">
        <Retour vers="/documents" nom={tr('Tous les documents')} />
        <div className="titre"><h1>{titreDocument(d.nom)}</h1><Link className="bouton secondaire" href={`/documents/${encodeURIComponent(d.nom)}/modifier`}>{tr('Modifier')}</Link></div>
        <Texte source={d.texte} />
      </main>
    </div>
  )
}

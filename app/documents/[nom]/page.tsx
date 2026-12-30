import Link from 'next/link'
import { titreDocument } from '../../../lib/format.ts'
import { ouvrirPage } from '../../../lib/session.ts'
import { empreinte } from '../../../lib/salon.ts'
import { retirerDocument } from '../../actions.ts'
import { Entete } from '../../entete.tsx'
import { Formulaire } from '../../formulaire.tsx'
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
        <details className="modifier">
          <summary>{tr('Supprimer ce document')}</summary>
          <p>{tr('Il disparaît pour toute l’équipe. Ses anciennes versions restent dans l’historique Git du dossier.')}</p>
          <Formulaire action={retirerDocument} bouton={tr('Supprimer le document')} enCours={tr('Envoi')} danger>
            <input type="hidden" name="nom" value={d.nom} /><input type="hidden" name="vu" value={empreinte(d.texte)} />
            <label className="case"><input type="checkbox" name="sur" value="oui" required /><span>{tr('Je veux supprimer ce document')}</span></label>
          </Formulaire>
        </details>
      </main>
    </div>
  )
}

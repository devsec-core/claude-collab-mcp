import { empreinte } from '../../../../lib/salon.ts'
import { titreDocument } from '../../../../lib/format.ts'
import { ouvrirPage } from '../../../../lib/session.ts'
import { modifierDocument } from '../../../actions.ts'
import { Editeur } from '../../../editeur.tsx'
import { Entete } from '../../../entete.tsx'
import { Formulaire } from '../../../formulaire.tsx'
import { Retour } from '../../../retour.tsx'
import { ouvrirDocument } from '../../ouvrir.ts'

export default async function Page({ params }: { params: Promise<{ nom: string }> }) {
  const { moi, equipe, attente } = await ouvrirPage()
  const d = await ouvrirDocument(params), titre = titreDocument(d.nom)
  return (
    <div className="cadre">
      <Entete moi={moi} depot={equipe.code} vue="documents" attente={attente} />
      <main className="page large">
        <Retour vers={`/documents/${encodeURIComponent(d.nom)}`} nom="Annuler" />
        <h1>Modifier {titre}</h1>
        <Formulaire action={modifierDocument} bouton="Enregistrer" enCours="Enregistrement">
          <input type="hidden" name="nom" value={d.nom} />
          <input type="hidden" name="vu" value={empreinte(d.texte)} />
          <Editeur depart={d.texte} />
        </Formulaire>
      </main>
    </div>
  )
}

import { ouvrirPage } from '../../../lib/session.ts'
import { creerDocument } from '../../actions.ts'
import { Editeur } from '../../editeur.tsx'
import { Entete } from '../../entete.tsx'
import { Formulaire } from '../../formulaire.tsx'
import { Retour } from '../../retour.tsx'
import { tr } from '../../../lib/langue.ts'

export default async function Page() {
  const { entete } = await ouvrirPage()
  return (
    <div className="cadre">
      <Entete {...entete} vue="documents" titre={tr('Nouveau document')} />
      <main className="page large">
        <Retour vers="/documents" nom={tr('Tous les documents')} />
        <h1>{tr('Ajouter un document')}</h1>
        <p className="resume">{tr('Toute l’équipe et ses Claude pourront le lire. N’y mettez ni mot de passe, ni clé.')}</p>
        <Formulaire action={creerDocument} bouton={tr('Créer le document')} enCours={tr('Création')}>
          <label>{tr('Nom')}<input name="nom" required maxLength={60} autoComplete="off" /></label>
          <Editeur />
        </Formulaire>
      </main>
    </div>
  )
}

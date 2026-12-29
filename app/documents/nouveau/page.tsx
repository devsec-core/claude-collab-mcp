import { ouvrirPage } from '../../../lib/session.ts'
import { creerDocument } from '../../actions.ts'
import { Entete } from '../../entete.tsx'
import { Formulaire } from '../../formulaire.tsx'
import { Retour } from '../../retour.tsx'

export default async function Page() {
  const { moi, equipe, attente } = await ouvrirPage()
  return (
    <div className="cadre">
      <Entete moi={moi} depot={equipe.code} vue="documents" attente={attente} />
      <main className="page">
        <Retour vers="/documents" nom="Tous les documents" />
        <h1>Ajouter un document</h1>
        <p className="resume">Toute l’équipe et ses Claude pourront le lire. N’y mettez ni mot de passe, ni clé.</p>
        <Formulaire action={creerDocument} bouton="Créer le document" enCours="Création">
          <label>Nom<input name="nom" required maxLength={60} autoComplete="off" /></label>
          <label>Texte<textarea className="long" name="texte" required maxLength={200_000} /></label>
        </Formulaire>
      </main>
    </div>
  )
}

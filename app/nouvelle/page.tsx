import { ouvrirPage } from '../../lib/session.ts'
import { avancements } from '../../lib/taches.ts'
import { creerTache } from '../actions.ts'
import { Entete } from '../entete.tsx'
import { Objectif } from '../objectif.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Photo } from '../photo.tsx'
import { Retour } from '../retour.tsx'

export default async function Nouvelle() {
  const { moi: personne, equipe, taches, attente } = await ouvrirPage()
  return (
    <div className="cadre">
      <Entete moi={personne} depot={equipe.code} vue="taches" attente={attente} />
      <main className="page">
        <Retour />
        <h1>Ajouter une tâche</h1>
        <Formulaire action={creerTache} bouton="Créer la tâche" enCours="Création">
          <label>Titre<input name="titre" required maxLength={200} /></label>
          <label>Ce que l’on doit voir une fois le travail fini
            <textarea name="resultat" required maxLength={5000} rows={5} />
          </label>
          <fieldset className="confier">
            <legend>Confier à</legend>
            <div className="qui">
              {equipe.membres.map((p) => (
                <label key={p.id}>
                  <input type="radio" name="responsable" value={p.login} defaultChecked={p.id === personne.id} />
                  <Photo id={p.id} taille={20} />{p.login}
                </label>
              ))}
            </div>
          </fieldset>
          <Objectif connus={avancements(taches).map((o) => o.nom)} />
          <details>
            <summary>Ajouter des précisions</summary>
            <p>Ce que vous laissez vide sera complété par Claude avant de commencer.</p>
            <label>Consignes<textarea name="consignes" maxLength={5000} rows={3} /></label>
            <label>Dossiers à modifier<input name="zone" maxLength={1000} /></label>
            <label>Numéros des tâches à finir avant<input name="depend" maxLength={200} /></label>
            <label>Comment vérifier<textarea name="verification" maxLength={2000} rows={2} /></label>
          </details>
        </Formulaire>
      </main>
    </div>
  )
}

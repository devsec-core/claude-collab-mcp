import { ouvrirPage } from '../../lib/session.ts'
import { avancements } from '../../lib/taches.ts'
import { creerTache } from '../actions.ts'
import { Entete } from '../entete.tsx'
import { Objectif } from '../objectif.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Photo } from '../photo.tsx'
import { Retour } from '../retour.tsx'
import { tr } from '../../lib/langue.ts'

export default async function Nouvelle() {
  const { entete, moi: personne, equipe, taches } = await ouvrirPage()
  return (
    <div className="cadre">
      <Entete {...entete} vue="taches" titre={tr('Nouvelle tâche')} />
      <main className="page">
        <Retour />
        <h1>{tr('Ajouter une tâche')}</h1>
        <Formulaire action={creerTache} bouton={tr('Créer la tâche')} enCours={tr('Création')}>
          <label>{tr('Titre')}<input name="titre" required maxLength={200} /></label>
          <label>{tr('Ce que l’on doit voir une fois le travail fini')}
            <textarea name="resultat" required maxLength={5000} rows={5} />
          </label>
          <fieldset className="confier">
            <legend>{tr('Confier à')}</legend>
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
            <summary>{tr('Ajouter des précisions')}</summary>
            <p>{tr('Ce que vous laissez vide sera complété par Claude avant de commencer.')}</p>
            <label>{tr('Consignes')}<textarea name="consignes" maxLength={5000} rows={3} /></label>
            <label>{tr('Dossiers à modifier')}<input name="zone" maxLength={1000} /></label>
            <label>{tr('Numéros des tâches à finir avant')}<input name="depend" maxLength={200} /></label>
            <label>{tr('Comment vérifier')}<textarea name="verification" maxLength={2000} rows={2} /></label>
          </details>
        </Formulaire>
      </main>
    </div>
  )
}

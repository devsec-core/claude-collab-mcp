import { ADRESSE, MAX_MEMBRES, VERSION } from '../../lib/config.ts'
import { lireInconnus, lireInvitations } from '../../lib/projet.ts'
import { dossierCoffre, lireReglages } from '../../lib/reglages.ts'
import { ouvrirPage } from '../../lib/session.ts'
import { annulerInvitation, inviter, quitter, retirer } from '../actions.ts'
import { Astuce } from '../astuce.tsx'
import { Copier } from '../copier.tsx'
import { Entete } from '../entete.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Photo } from '../photo.tsx'

export default async function Equipe() {
  const { entete, moi, equipe, seul, astuces } = await ouvrirPage(), { ordinateur } = entete
  const chef = equipe.createur === moi.id, depot = lireReglages().projet?.depot
  const [invites, inconnus] = chef ? await Promise.all([lireInvitations(), lireInconnus(equipe)]) : [[], []]
  const places = MAX_MEMBRES - equipe.membres.length - invites.length
  const dossier = dossierCoffre()
  return (
    <div className="cadre">
      <Entete {...entete} vue="equipe" />
      <main className="page">
        <h1>{equipe.nom}</h1>
        <p className="resume">{equipe.membres.length} Claude sur {MAX_MEMBRES}. Chaque personne vient avec le sien.</p>
        <Astuce etape={astuces.equipe} />
        <section>
          <h2>Équipe</h2>
          <ul className="membres">
            {equipe.membres.map((p) => (
              <li key={p.id}><Photo id={p.id} taille={32} /><span><strong>{p.login}</strong><small>{p.id === equipe.createur ? 'A créé le projet' : 'Membre'}</small></span>
                {ordinateur && chef && p.id !== moi.id && <Formulaire action={retirer} bouton="Retirer" enCours="Retrait" principal={false}><input type="hidden" name="id" value={p.id} /></Formulaire>}</li>
            ))}
            {inconnus.map((p) => (
              <li key={`g${p.id}`}><Photo id={p.id} taille={32} /><span><strong>{p.login}</strong><small>A accès au dépôt sur GitHub, mais n’a pas rejoint l’équipe</small></span>
                {ordinateur && <Formulaire action={retirer} bouton="Retirer" enCours="Retrait" principal={false}><input type="hidden" name="id" value={p.id} /></Formulaire>}</li>
            ))}
            {invites.map((i) => (
              <li key={`i${i.id}`}><i className="absent" /><span><strong>{i.login}</strong><small>Invitation envoyée</small></span>
                {ordinateur && <Formulaire action={annulerInvitation} bouton="Annuler" enCours="Envoi" principal={false}><input type="hidden" name="id" value={i.id} /></Formulaire>}</li>
            ))}
          </ul>
        </section>
        {!ordinateur && <p className="avis">Pour inviter quelqu’un ou quitter le projet, utilisez l’ordinateur.</p>}
        {ordinateur && chef && (
          <section>
            <h2>Inviter quelqu’un</h2>
            {places > 0 ? (
              <Formulaire action={inviter} bouton="Envoyer l’invitation" enCours="Envoi">
                <label>Pseudo GitHub<input name="login" required maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
                {equipe.code && <label className="case"><input type="checkbox" name="acces" value="oui" defaultChecked /><span>Donner aussi le droit de modifier le code de {equipe.code}</span></label>}
                <p className="avis">{depot ? 'GitHub envoie un mail à cette personne. Elle installe le programme, puis clique sur « Rejoindre ».' : 'Votre projet sera d’abord copié dans un dépôt GitHub privé, nécessaire pour le partager.'}</p>
              </Formulaire>
            ) : <p className="avis">Les {MAX_MEMBRES} places sont prises.</p>}
          </section>
        )}
        <section>
          <h2>Où sont vos données</h2>
          <div className="code"><code>{dossier}</code><Copier texte={dossier} /></div>
          <p>{depot ? <>Ce dossier est partagé par le dépôt privé <a href={`https://github.com/${depot}`} target="_blank" rel="noreferrer">{depot}</a>.</> : 'Ce dossier n’est pas partagé.'}</p>
          <p className="avis">Version {VERSION}. La commande de mise à jour est sur le <a href={ADRESSE} target="_blank" rel="noreferrer">site public</a>.</p>
        </section>
        {ordinateur && <section>
          <h2>{chef ? 'Fermer le projet' : 'Quitter le projet'}</h2>
          <p>{chef && !seul ? 'Le projet se ferme pour toute l’équipe. ' : ''}Rien n’est effacé : le dossier est renommé et les dépôts GitHub restent en place. Vous pourrez ensuite créer ou rejoindre un autre projet.</p>
          <Formulaire action={quitter} bouton={chef ? 'Fermer le projet' : 'Quitter le projet'} enCours="Envoi" danger>
            <label className="case"><input type="checkbox" name="sur" value="oui" required /><span>{chef ? 'Je veux fermer ce projet' : 'Je veux quitter ce projet'}</span></label>
          </Formulaire>
        </section>}
      </main>
    </div>
  )
}

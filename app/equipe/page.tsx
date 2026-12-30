import { MAX_MEMBRES, VERSION } from '../../lib/config.ts'
import { commande, nouveaute } from '../../lib/nouveaute.ts'
import { lireInconnus, lireInvitations } from '../../lib/projet.ts'
import { dossierCoffre, lireReglages } from '../../lib/reglages.ts'
import { ouvrirPage } from '../../lib/session.ts'
import { annulerInvitation, deconnecter, inviter, quitter, retirer } from '../actions.ts'
import { Astuce } from '../astuce.tsx'
import { Copier } from '../copier.tsx'
import { Entete } from '../entete.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Photo } from '../photo.tsx'
import { Supprimer } from './supprimer.tsx'
import { tr } from '../../lib/langue.ts'

export default async function Equipe() {
  const { entete, moi, equipe, seul, astuces } = await ouvrirPage(), { ordinateur } = entete
  const chef = equipe.createur === moi.id, depot = lireReglages().projet?.depot
  const [invites, inconnus] = chef ? await Promise.all([lireInvitations(), lireInconnus(equipe)]) : [[], []]
  const places = MAX_MEMBRES - equipe.membres.length - invites.length
  const dossier = dossierCoffre(), { neuve, verifiee } = ordinateur ? nouveaute() : { neuve: null, verifiee: false }
  return (
    <div className="cadre">
      <Entete {...entete} vue="equipe" />
      <main className="page">
        <h1>{equipe.nom}</h1>
        <p className="resume">{tr('{0} Claude sur {1}. Chaque personne vient avec le sien.', equipe.membres.length, MAX_MEMBRES)}</p>
        <Astuce etape={astuces.equipe} />
        <section>
          <h2>{tr('Équipe')}</h2>
          <ul className="membres">
            {equipe.membres.map((p) => (
              <li key={p.id}><Photo id={p.id} taille={32} /><span><strong>{p.login}</strong><small>{p.id === equipe.createur ? tr('A créé le projet') : tr('Membre')}</small></span>
                {ordinateur && chef && p.id !== moi.id && <Formulaire action={retirer} bouton={tr('Retirer')} enCours={tr('Retrait')} principal={false}><input type="hidden" name="id" value={p.id} /></Formulaire>}</li>
            ))}
            {inconnus.map((p) => (
              <li key={`g${p.id}`}><Photo id={p.id} taille={32} /><span><strong>{p.login}</strong><small>{tr('A accès au dépôt sur GitHub, mais n’a pas rejoint l’équipe')}</small></span>
                {ordinateur && <Formulaire action={retirer} bouton={tr('Retirer')} enCours={tr('Retrait')} principal={false}><input type="hidden" name="id" value={p.id} /></Formulaire>}</li>
            ))}
            {invites.map((i) => (
              <li key={`i${i.id}`}><i className="absent" /><span><strong>{i.login}</strong><small>{tr('Invitation envoyée')}</small></span>
                {ordinateur && <Formulaire action={annulerInvitation} bouton={tr('Annuler')} enCours={tr('Envoi')} principal={false}><input type="hidden" name="id" value={i.id} /></Formulaire>}</li>
            ))}
          </ul>
        </section>
        {!ordinateur && <p className="avis">{tr('Pour inviter quelqu’un ou quitter le projet, utilisez l’ordinateur.')}</p>}
        {ordinateur && chef && (
          <section>
            <h2>{tr('Inviter quelqu’un')}</h2>
            {places > 0 ? (
              <Formulaire action={inviter} bouton={tr('Envoyer l’invitation')} enCours={tr('Envoi')}>
                <label>{tr('Pseudo GitHub')}<input name="login" required maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
                {equipe.code && <label className="case"><input type="checkbox" name="acces" value="oui" defaultChecked /><span>{tr('Donner aussi le droit de modifier le code de')} {equipe.code}</span></label>}
                <p className="avis">{depot ? tr('GitHub envoie un mail à cette personne. Elle installe le programme, puis clique sur « Rejoindre ».') : tr('Votre projet sera d’abord copié dans un dépôt GitHub privé, nécessaire pour le partager.')}</p>
              </Formulaire>
            ) : <p className="avis">{tr('Les {0} places sont prises.', MAX_MEMBRES)}</p>}
          </section>
        )}
        <section>
          <h2>{tr('Où sont vos données')}</h2>
          <div className="code"><code>{dossier}</code><Copier texte={dossier} /></div>
          <p>{depot ? <>{tr('Ce dossier est partagé par le dépôt privé')} <a href={`https://github.com/${depot}`} target="_blank" rel="noreferrer">{depot}</a>.</> : tr('Ce dossier n’est pas partagé.')}</p>
        </section>
        {ordinateur && <section id="mise-a-jour">
          <h2>{tr('Mise à jour')}</h2>
          {neuve ? <>
            <p>{tr('La version {0} est disponible. Vous utilisez la {1}.', neuve, VERSION)} <a href={`https://github.com/devsec-core/claude-collab-mcp/releases/tag/v${neuve}`} target="_blank" rel="noreferrer">{tr('Voir les nouveautés')}</a></p>
            <p>{tr('Copiez cette commande dans un terminal. Vos données ne changent pas.')}</p>
            <div className="code"><code>{commande(neuve)}</code><Copier texte={commande(neuve)} /></div>
          </> : <p className="avis">{verifiee ? tr('Vous avez la dernière version, la {0}.', VERSION) : tr('Version {0}. GitHub n’a pas encore dit s’il en existe une plus récente.', VERSION)}</p>}
        </section>}
        {ordinateur && <section id="partir">
          <h2>{tr('Se déconnecter ou supprimer')}</h2>
          <div className="sujets">
            <details>
              <summary>{tr('Se déconnecter')}</summary>
              <p>{tr('Le projet se ferme sur cet ordinateur seulement. Rien n’est effacé, vous restez dans l’équipe et vous pourrez le rouvrir en un clic. Les téléphones reliés sont retirés.')}</p>
              <p>{tr('GitHub reste connecté sur cet ordinateur, car Claude Code s’en sert aussi.')}</p>
              <Formulaire action={deconnecter} bouton={tr('Se déconnecter')} enCours={tr('Envoi')} principal={false}><></></Formulaire>
            </details>
            <details>
              <summary>{chef ? tr('Fermer le projet') : tr('Quitter le projet')}</summary>
              <p>{chef && !seul ? `${tr('Le projet se ferme pour toute l’équipe.')} ` : ''}{tr('Rien n’est effacé : le dossier est renommé et les dépôts GitHub restent en place. Vous pourrez ensuite créer ou rejoindre un autre projet.')}</p>
              <Formulaire action={quitter} bouton={chef ? tr('Fermer le projet') : tr('Quitter le projet')} enCours={tr('Envoi')} danger>
                <label className="case"><input type="checkbox" name="sur" value="oui" required /><span>{chef ? tr('Je veux fermer ce projet') : tr('Je veux quitter ce projet')}</span></label>
              </Formulaire>
            </details>
            {chef && <details>
              <summary>{tr('Supprimer le projet')}</summary>
              <Supprimer nom={equipe.nom} depot={depot ?? null} code={equipe.code} seul={seul} />
            </details>}
          </div>
        </section>}
      </main>
    </div>
  )
}

import { appareilsValides, dernierPassage, estConnecte, finAcces, MAX_APPAREILS } from '../../lib/acces.ts'
import { lireReglages } from '../../lib/reglages.ts'
import { ouvrirPage, surOrdinateur } from '../../lib/session.ts'
import { adresseReseau, enService } from '../../lib/telephone.ts'
import { couperTelephone, retirerTelephone } from '../actions.ts'
import { Entete } from '../entete.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Relier } from './relier.tsx'
import { dates, ilYa, tr } from '../../lib/langue.ts'

const jour = dates({ dateStyle: 'long' })

export default async function Telephone() {
  const { entete } = await ouvrirPage(), ordinateur = await surOrdinateur()
  const { telephone } = lireReglages(), actif = enService()
  const appareils = appareilsValides().sort((a, b) => dernierPassage(b) - dernierPassage(a)), connectes = appareils.filter(estConnecte).length
  const deplace = !!telephone && !actif && await adresseReseau() !== telephone.ip
  return (
    <div className="cadre">
      <Entete {...entete} vue="telephone" />
      <main className="page">
        <h1>{tr('Ouvrir sur téléphone')}</h1>
        {!ordinateur ? <p>{tr('Les téléphones autorisés se gèrent depuis l’ordinateur.')}</p> : <>
          <p>{tr('Votre téléphone affiche ce site directement depuis cet ordinateur. L’ordinateur doit rester allumé, et les deux doivent être sur le même Wi-Fi.')}</p>
          {deplace && <p role="status" className="avis">{tr('L’ordinateur a changé de réseau ou d’adresse : l’accès est fermé. Affichez un nouveau code pour relier de nouveau vos téléphones.')}</p>}
          <Relier nombre={appareils.length} plein={appareils.length >= MAX_APPAREILS} />
          <section>
            <div className="titre-liste"><h2>{tr('Téléphones autorisés')}</h2>{appareils.length > 0 && <p>{connectes ? tr('Connectés : {0} sur {1}', connectes, appareils.length) : tr('Aucun connecté en ce moment')}</p>}</div>
            {appareils.length > 0 ? <ul className="membres">{appareils.map((a) => {
              const ici = estConnecte(a), vu = ilYa(dernierPassage(a))
              return (
                <li key={a.id}><i className={ici ? 'presence relie' : 'presence'} aria-hidden="true" />
                  <span><strong>{a.nom}</strong><small className={ici ? 'connecte' : undefined}>{ici ? tr('Connecté en ce moment') : vu ? tr('Vu {0}', vu) : tr('Vu à l’instant')}</small>
                    <small>{tr('Autorisé le {0}, jusqu’au {1}', jour.format(new Date(a.ajoute)), jour.format(finAcces(a)))}</small></span>
                  <Formulaire action={retirerTelephone} bouton={tr('Retirer')} enCours={tr('Retrait')} principal={false}><input type="hidden" name="id" value={a.id} /></Formulaire></li>
              )
            })}</ul> : <p className="avis">{tr('Aucun téléphone pour le moment. Il apparaîtra ici dès que son code sera scanné.')}</p>}
          </section>
          <section>
            <h2>{tr('Sécurité')}</h2>
            <p>{telephone ? tr('L’accès est activé.') : tr('L’accès est désactivé.')} {tr('Chaque téléphone a sa propre autorisation, valable 90 jours. Il ne peut ni inviter quelqu’un, ni fermer le projet.')}</p>
            <p>{tr('Les échanges entre le téléphone et l’ordinateur ne sont pas chiffrés. Utilisez-le chez vous, pas sur un Wi-Fi public.')}</p>
            {telephone && <Formulaire action={couperTelephone} bouton={tr('Désactiver et retirer tous les téléphones')} enCours={tr('Envoi')} principal={false}><></></Formulaire>}
          </section>
        </>}
      </main>
    </div>
  )
}

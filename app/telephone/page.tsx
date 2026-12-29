import { MAX_APPAREILS } from '../../lib/acces.ts'
import { lireReglages } from '../../lib/reglages.ts'
import { ouvrirPage, surOrdinateur } from '../../lib/session.ts'
import { adresseReseau, enService } from '../../lib/telephone.ts'
import { couperTelephone, retirerTelephone } from '../actions.ts'
import { Entete } from '../entete.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Relier } from './relier.tsx'

const jour = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' })

export default async function Telephone() {
  const { entete } = await ouvrirPage(), ordinateur = await surOrdinateur()
  const { telephone, appareils = [] } = lireReglages(), actif = enService()
  const deplace = !!telephone && !actif && await adresseReseau() !== telephone.ip
  return (
    <div className="cadre">
      <Entete {...entete} vue="telephone" />
      <main className="page">
        <h1>Ouvrir sur mon téléphone</h1>
        {!ordinateur ? <p>Les téléphones autorisés se gèrent depuis l’ordinateur.</p> : <>
          <p>Votre téléphone affiche ce site directement depuis cet ordinateur. L’ordinateur doit rester allumé, et les deux doivent être sur le même Wi-Fi.</p>
          {deplace && <p role="status" className="avis">L’ordinateur a changé de réseau ou d’adresse : l’accès est fermé. Affichez un nouveau code pour relier de nouveau vos téléphones.</p>}
          <Relier nombre={appareils.length} plein={appareils.length >= MAX_APPAREILS} />
          {appareils.length > 0 && <section>
            <h2>Téléphones autorisés</h2>
            <ul className="membres">{appareils.map((a) => (
              <li key={a.id}><span><strong>{a.nom}</strong><small>Ajouté le {jour.format(new Date(a.ajoute))}</small></span>
                <Formulaire action={retirerTelephone} bouton="Retirer" enCours="Retrait" principal={false}><input type="hidden" name="id" value={a.id} /></Formulaire></li>
            ))}</ul>
          </section>}
          <section>
            <h2>Sécurité</h2>
            <p>{telephone ? 'L’accès est activé.' : 'L’accès est désactivé.'} Chaque téléphone a sa propre autorisation, valable 90 jours. Il ne peut ni inviter quelqu’un, ni fermer le projet.</p>
            <p>Les échanges entre le téléphone et l’ordinateur ne sont pas chiffrés. Utilisez-le chez vous, pas sur un Wi-Fi public.</p>
            {telephone && <Formulaire action={couperTelephone} bouton="Désactiver et retirer tous les téléphones" enCours="Envoi" principal={false}><></></Formulaire>}
          </section>
        </>}
      </main>
    </div>
  )
}

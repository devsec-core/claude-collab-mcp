import { MAX_APPAREILS } from '../../lib/acces.ts'
import { lireReglages } from '../../lib/reglages.ts'
import { ouvrirPage, surOrdinateur } from '../../lib/session.ts'
import { adresseReseau, enService } from '../../lib/telephone.ts'
import { couperTelephone, retirerTelephone } from '../actions.ts'
import { Entete } from '../entete.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Relier } from './relier.tsx'
import { dates, tr } from '../../lib/langue.ts'

const jour = dates({ dateStyle: 'long' })

export default async function Telephone() {
  const { entete } = await ouvrirPage(), ordinateur = await surOrdinateur()
  const { telephone, appareils = [] } = lireReglages(), actif = enService()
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
          {appareils.length > 0 && <section>
            <h2>{tr('Téléphones autorisés')}</h2>
            <ul className="membres">{appareils.map((a) => (
              <li key={a.id}><span><strong>{a.nom}</strong><small>{tr('Ajouté le')} {jour.format(new Date(a.ajoute))}</small></span>
                <Formulaire action={retirerTelephone} bouton={tr('Retirer')} enCours={tr('Retrait')} principal={false}><input type="hidden" name="id" value={a.id} /></Formulaire></li>
            ))}</ul>
          </section>}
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

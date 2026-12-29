import { NOM } from '../../lib/config.ts'
import { Logo } from '../logo.tsx'
import { tr } from '../../lib/langue.ts'

export default function Ferme() {
  return (
    <main className="connexion">
      <title>{NOM}</title>
      <Logo taille={48} />
      <h1>{NOM}</h1>
      <p>{tr('Ce navigateur n’est pas encore autorisé. Pour ouvrir le site, dites à votre Claude : « Ouvre {0} ». Vous pouvez aussi relancer la commande d’installation.', NOM)}</p>
      <p>{tr('Sur un téléphone, scannez un nouveau code depuis l’ordinateur : menu de votre photo, puis « Ouvrir sur téléphone ».')}</p>
    </main>
  )
}

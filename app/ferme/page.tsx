import { NOM } from '../../lib/config.ts'
import { Logo } from '../logo.tsx'

export default function Ferme() {
  return (
    <main className="connexion">
      <title>{NOM}</title>
      <Logo taille={48} />
      <h1>{NOM}</h1>
      <p>Ce navigateur n’est pas encore autorisé. Pour ouvrir le site, dites à votre Claude : « Ouvre {NOM} ». Vous pouvez aussi relancer la commande d’installation.</p>
      <p>Sur un téléphone, scannez un nouveau code depuis l’ordinateur : menu de votre photo, puis « Ouvrir sur mon téléphone ».</p>
    </main>
  )
}

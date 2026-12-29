import { NOM } from '../../lib/config.ts'

export default function Ferme() {
  return (
    <main className="connexion">
      <h1>{NOM}</h1>
      <p>Ce navigateur n’est pas encore autorisé. Pour ouvrir le site, dites à votre Claude : « Ouvre {NOM} ». Vous pouvez aussi relancer la commande d’installation.</p>
    </main>
  )
}

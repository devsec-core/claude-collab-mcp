import declencheurs from '../../lib/declencheurs.json'
import { NOM } from '../../lib/config.ts'
import { base } from '../../lib/reglages.ts'
import { ouvrirPage } from '../../lib/session.ts'
import { Copier } from '../copier.tsx'
import { Entete } from '../entete.tsx'

const phrases = [
  'Où en est le projet ?',
  `Lis la discussion de ${NOM} et réponds.`,
  'Propose des tâches pour toute l’équipe.',
  'Prends ma prochaine tâche et commence.',
]

export default async function MonClaude() {
  const { entete, equipe } = await ouvrirPage()
  const chemin = `${base().replaceAll('\\', '/')}/application/brancher.mjs`
  const commande = `node "${chemin}"`
  const phrase = `Branche ${NOM} sur ce dossier : lance ${commande} ici, puis dis-moi de rouvrir une session.`
  const reglages = JSON.stringify(declencheurs, null, 2)
  return (
    <div className="cadre">
      <Entete {...entete} vue="claude" />
      <main className="page">
        <h1>Brancher votre Claude</h1>
        <p>Votre Claude lit les tâches et la discussion, répond, propose du travail et réserve ses tâches. Il utilise votre propre abonnement : ce site n’appelle aucune API payante.</p>
        {!entete.ordinateur && <p className="avis">Cette étape se fait sur l’ordinateur, une seule fois.</p>}
        <section id="suivi">
          <h2>Avec Claude Code</h2>
          <ol>
            <li>Ouvrez Claude Code, dans l’application de bureau ou un terminal, dans votre dossier {equipe.code ? <>du dépôt <a href={`https://github.com/${equipe.code}`} target="_blank" rel="noreferrer">{equipe.code}</a></> : 'de travail'}.</li>
            <li>Envoyez-lui cette phrase :
              <div className="geste"><Copier texte={phrase} nom="Copier la phrase" principal /></div>
              <details><summary>Voir la phrase</summary><p className="texte">{phrase}</p></details></li>
            <li>Ouvrez une nouvelle session dans ce dossier. Votre Claude apparaît dans le graphique dès qu’il travaille.</li>
          </ol>
          <details><summary>Lancer la commande vous-même</summary><div className="code"><code>{commande}</code><Copier texte={commande} /></div></details>
        </section>
        <section>
          <h2>Ce qui est partagé avec l’équipe</h2>
          <p>Le graphique montre le nom des agents, les courtes descriptions que Claude donne à ses actions et les fichiers du projet qu’il ouvre ou modifie. Les statistiques comptent ses demandes, ses actions, ses échecs, ses agents et son temps de travail, jour par jour. Le site ne reçoit ni vos demandes, ni le texte des commandes, ni le contenu des fichiers.</p>
          <details><summary>Voir les réglages ajoutés</summary><pre>{reglages}</pre></details>
        </section>
        <section>
          <h2>Ce que vous pouvez lui dire</h2>
          <ul className="phrases">{phrases.map((p) => <li key={p}><span>{p}</span><Copier texte={p} /></li>)}</ul>
        </section>
        <section>
          <h2>Ce qu’il vous reste sur votre abonnement</h2>
          <p>Claude ne communique pas ce chiffre aux sites. Vous le trouverez, exact et à jour, dans <a href="https://claude.ai/settings/usage" target="_blank" rel="noreferrer">l’utilisation de votre compte Claude</a>.</p>
        </section>
      </main>
    </div>
  )
}

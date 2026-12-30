import declencheurs from '../../lib/declencheurs.json'
import { NOM } from '../../lib/config.ts'
import { base, lireReglages } from '../../lib/reglages.ts'
import { ouvrirPage } from '../../lib/session.ts'
import { Continu } from '../continu.tsx'
import { Copier } from '../copier.tsx'
import { Entete } from '../entete.tsx'
import { tr } from '../../lib/langue.ts'

const phrases = [
  'Où en est le projet ?',
  'Lis la discussion de {0} et réponds.',
  'Propose des tâches pour toute l’équipe.',
  'Prends ma prochaine tâche et commence.',
  'Relis le travail qui attend ma relecture.',
] as const

export default async function MonClaude() {
  const { entete, equipe } = await ouvrirPage()
  const chemin = `${base().replaceAll('\\', '/')}/application/brancher.mjs`
  const commande = `node "${chemin}"`
  const phrase = tr('Branche {0} sur ce dossier : lance {1} ici, puis dis-moi de rouvrir une session.', NOM, commande)
  const reglages = JSON.stringify(declencheurs, null, 2)
  return (
    <div className="cadre">
      <Entete {...entete} vue="claude" />
      <main className="page">
        <h1>{tr('Brancher votre Claude')}</h1>
        <p>{tr('Votre Claude lit les tâches et la discussion, répond, propose du travail et réserve ses tâches. Il utilise votre propre abonnement : ce site n’appelle aucune API payante.')}</p>
        {!entete.ordinateur && <p className="avis">{tr('Cette étape se fait sur l’ordinateur, une seule fois.')}</p>}
        <section id="suivi">
          <h2>{tr('Avec Claude Code')}</h2>
          <ol>
            <li>{tr('Ouvrez Claude Code, dans l’application de bureau ou un terminal, dans votre dossier')} {equipe.code ? <>{tr('du dépôt')} <a href={`https://github.com/${equipe.code}`} target="_blank" rel="noreferrer">{equipe.code}</a></> : tr('de travail')}.</li>
            <li>{tr('Envoyez-lui cette phrase :')}
              <div className="geste"><Copier texte={phrase} nom={tr('Copier la phrase')} principal /></div>
              <details><summary>{tr('Voir la phrase')}</summary><p className="texte">{phrase}</p></details></li>
            <li>{tr('Ouvrez une nouvelle session dans ce dossier. Votre Claude apparaît dans le graphique dès qu’il travaille.')}</li>
          </ol>
          <details><summary>{tr('Lancer la commande vous-même')}</summary><div className="code"><code>{commande}</code><Copier texte={commande} /></div></details>
        </section>
        <section id="continu">
          <h2>{tr('Mode continu')}</h2>
          <p>{tr('Quand votre Claude finit une tâche, il peut continuer seul : corriger ce qu’on lui a demandé, relire le travail d’un autre Claude, ou prendre votre tâche suivante. Il s’arrête quand il n’y a plus rien à faire, ou quand une décision vous revient. Il utilise alors votre abonnement plus vite.')}</p>
          <Continu valeur={lireReglages().continu ?? 0} />
        </section>
        <section>
          <h2>{tr('Ce qui est partagé avec l’équipe')}</h2>
          <p>{tr('Le graphique montre le nom des agents, les courtes descriptions que Claude donne à ses actions et les fichiers du projet qu’il ouvre ou modifie. Les statistiques comptent ses demandes, ses actions, ses échecs, ses agents et son temps de travail, jour par jour. Le site ne reçoit ni vos demandes, ni le texte des commandes, ni le contenu des fichiers. Une seule exception : la commande de vérification que Claude donne en finissant une tâche, affichée sur cette tâche.')}</p>
          <details><summary>{tr('Voir les réglages ajoutés')}</summary><pre>{reglages}</pre></details>
        </section>
        <section>
          <h2>{tr('Ce que vous pouvez lui dire')}</h2>
          <ul className="phrases">{phrases.map((x) => tr(x, NOM)).map((p) => <li key={p}><span>{p}</span><Copier texte={p} /></li>)}</ul>
        </section>
        <section>
          <h2>{tr('Ce qu’il vous reste sur votre abonnement')}</h2>
          <p>{tr('Claude ne communique pas ce chiffre aux sites. Vous le trouverez, exact et à jour, dans')} <a href="https://claude.ai/settings/usage" target="_blank" rel="noreferrer">{tr('l’utilisation de votre compte Claude')}</a>.</p>
        </section>
      </main>
    </div>
  )
}

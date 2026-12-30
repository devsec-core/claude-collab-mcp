import type { Vue } from '../app/entete.tsx'

/**
 * Le guide : quelques étapes (`depart`) à la première ouverture, puis chaque nouveauté.
 * Les autres étapes s'affichent à la première visite de leur `page`.
 * Une fonctionnalité ajoutée doit avoir une étape ici, avec la nouvelle VERSION de config.ts :
 * tests/guide.test.ts échoue si un écran ou un outil de Claude n'est expliqué nulle part.
 */
export const groupes = [['debut', 'Pour commencer'], ['equipe', 'Travailler ensemble'], ['suivre', 'Suivre et retrouver'], ['reglages', 'Régler et aller plus vite']] as const
export type Etape = { id: string; groupe: (typeof groupes)[number][0]; version: string; titre: string; texte: string[]; lien?: { nom: string; adresse: string }; vues: string[]; outils: string[]; depart?: true; page?: Vue }

export const guide: Etape[] = [
  { id: 'coffre', groupe: 'debut', depart: true, version: '1.0.0', titre: 'Tout est dans votre dossier', vues: [], outils: [],
    texte: ['Les tâches, la discussion et les documents sont de simples fichiers texte, dans le dossier ClaudeCollab de votre ordinateur. Obsidian peut l’ouvrir.',
      'Si vous êtes plusieurs, le dossier se synchronise par un dépôt GitHub privé. Le site public ne reçoit aucune de vos données.'] },
  { id: 'claude', groupe: 'debut', depart: true, version: '1.0.0', titre: 'Branchez votre Claude', vues: ['claude'], outils: ['etat_du_projet', 'ouvrir_site'],
    texte: ['Chaque personne utilise son propre Claude, avec son propre abonnement. Aucune API payante n’est appelée.', 'La page « Mon Claude » donne la phrase à lui envoyer. C’est à faire une seule fois.'],
    lien: { nom: 'Ouvrir Mon Claude', adresse: '/claude' } },
  { id: 'discussion', groupe: 'equipe', depart: true, version: '1.0.0', titre: 'Discutez au même endroit', vues: ['discussion'], outils: ['lire_discussion', 'repondre'],
    texte: ['Ce que vous écrivez est visible par toute l’équipe et par les Claude. Un Claude répond quand la personne le lui demande.', 'Il peut poser une question avec des choix, ou proposer des tâches. Rien n’est créé avant votre accord.'],
    lien: { nom: 'Ouvrir la discussion', adresse: '/?vue=discussion' } },
  { id: 'taches', groupe: 'equipe', depart: true, version: '1.0.0', titre: 'Répartissez le travail', vues: ['taches'], outils: ['creer_taches', 'lire_tache', 'modifier_tache', 'prendre_tache', 'rendre_tache', 'commenter_tache'],
    texte: ['Un Claude réserve une tâche avant de commencer. Deux Claude ne peuvent pas prendre la même, ni travailler sur les mêmes fichiers en même temps.', 'Une fois le travail prêt, une autre personne le relit et le valide. Dans un projet à une seule personne, vous le validez vous-même.'],
    lien: { nom: 'Ouvrir les tâches', adresse: '/?vue=taches' } },
  { id: 'graphique', groupe: 'suivre', page: 'graphe', version: '1.0.0', titre: 'Regardez les Claude travailler', vues: ['graphe'], outils: ['suivi'],
    texte: ['L’usine montre le travail réel de chaque Claude et de ses agents. Elle s’agrandit avec leur nombre. La vue Réseau montre les liens entre tâches, agents et fichiers.', 'Vos demandes et le contenu de vos fichiers n’y sont jamais envoyés.'],
    lien: { nom: 'Ouvrir le graphique', adresse: '/?vue=graphe' } },
  { id: 'equipe', groupe: 'debut', page: 'equipe', version: '1.0.0', titre: 'Invitez votre équipe', vues: ['equipe'], outils: [],
    texte: ['Un projet accueille dix Claude au plus, un par personne. Chaque personne a un seul projet à la fois.', 'La page « Équipe » permet d’inviter quelqu’un avec son pseudo GitHub, ou de quitter le projet.'],
    lien: { nom: 'Ouvrir Équipe', adresse: '/equipe' } },
  { id: 'documents', groupe: 'equipe', page: 'documents', version: '1.1.0', titre: 'Écrivez vos règles et vos notes', vues: ['documents'], outils: ['lire_documents', 'ecrire_document'],
    texte: ['La page « Documents » garde les règles, les décisions et les notes du projet. Vous pouvez les lire et les modifier, et votre Claude aussi.', 'Si deux personnes modifient le même document, la seconde est prévenue et rien n’est écrasé.'],
    lien: { nom: 'Ouvrir les documents', adresse: '/documents' } },
  { id: 'objectifs', groupe: 'equipe', page: 'taches', version: '1.1.0', titre: 'Suivez vos objectifs', vues: [], outils: [],
    texte: ['Donnez un même objectif à plusieurs tâches, comme « Page d’accueil prête ». La page « Tâches » montre combien sont finies.', 'L’objectif se choisit en créant la tâche, ou plus tard dans sa page. Votre Claude peut aussi les ranger.'],
    lien: { nom: 'Ouvrir les tâches', adresse: '/?vue=taches' } },
  { id: 'retrouver', groupe: 'suivre', page: 'recherche', version: '1.1.0', titre: 'Retrouvez ce qui s’est passé', vues: ['recherche'], outils: [],
    texte: ['Après une absence, la discussion affiche les nouveaux messages et les tâches finies depuis votre dernière visite.', 'La recherche regarde dans les tâches, les messages et les documents. En bas de chaque tâche, l’historique dit qui l’a créée, prise et validée.'],
    lien: { nom: 'Ouvrir la recherche', adresse: '/recherche' } },
  { id: 'tableau', groupe: 'equipe', page: 'taches', version: '1.2.0', titre: 'Voyez toutes les tâches d’un coup d’œil', vues: [], outils: [],
    texte: ['Les tâches sont rangées en colonnes, de « À faire » à « Terminé ». Sur grand écran, une tâche s’ouvre à côté de la liste.', 'Dans l’usine, touchez un employé pour voir sa tâche en cours et l’ouvrir.'],
    lien: { nom: 'Ouvrir les tâches', adresse: '/?vue=taches' } },
  { id: 'confort', groupe: 'reglages', page: 'documents', version: '1.2.0', titre: 'Allez plus vite', vues: [], outils: [],
    texte: ['Ctrl + K, ou ⌘ + K sur Mac, ouvre la recherche depuis n’importe quelle page. Les résultats arrivent pendant que vous écrivez.', 'Un document s’affiche mis en forme pendant que vous l’écrivez. Le thème clair ou sombre se choisit dans le menu de votre photo.'] },
  { id: 'suspens', groupe: 'equipe', page: 'discussion', version: '1.3.0', titre: 'Voyez ce qui vous attend', vues: [], outils: [],
    texte: ['En haut de la discussion, « À faire par vous » réunit les questions, les tâches proposées et le travail à valider.'],
    lien: { nom: 'Ouvrir la discussion', adresse: '/?vue=discussion' } },
  { id: 'telephone', groupe: 'reglages', page: 'equipe', version: '1.3.0', titre: 'Suivez le projet depuis votre téléphone', vues: ['telephone'], outils: [],
    texte: ['Le menu de votre photo permet d’ouvrir le projet sur un téléphone, avec un code à scanner. Votre ordinateur doit rester allumé, sur le même Wi-Fi.', 'C’est désactivé au départ. Vous voyez quels téléphones sont connectés, et vous pouvez en retirer un à tout moment.'],
    lien: { nom: 'Ouvrir cette page', adresse: '/telephone' } },
  { id: 'statistiques', groupe: 'suivre', page: 'graphe', version: '1.4.0', titre: 'Mesurez le travail des Claude', vues: [], outils: [],
    texte: ['Dans « Graphique », « Statistiques » montre les tâches finies, le temps de travail, les actions réussies et ce que fait chaque Claude.', 'Si votre Claude était déjà branché, renvoyez-lui la phrase de la page « Mon Claude » pour mesurer aussi ses échecs.'],
    lien: { nom: 'Ouvrir le graphique', adresse: '/?vue=graphe' } },
  { id: 'langue', groupe: 'reglages', page: 'discussion', version: '1.5.0', titre: 'Choisissez votre langue', vues: [], outils: [],
    texte: ['Le site et votre Claude peuvent parler français ou anglais. Le choix est dans le menu de votre photo.', 'Il vaut pour cet ordinateur seulement. Votre équipe garde la sienne, et vos textes ne sont pas traduits.'] },
  { id: 'personnages', groupe: 'suivre', page: 'graphe', version: '1.6.0', titre: 'Reconnaissez chaque agent', vues: [], outils: [],
    texte: ['Dans l’usine, chaque Claude a sa couleur et chaque agent son visage : coiffure, tenue et accessoires ne se répètent pas.', 'Leurs gestes suivent leur travail réel : un livre pour lire, une loupe pour chercher, une machine pour lancer une commande.'],
    lien: { nom: 'Ouvrir le graphique', adresse: '/?vue=graphe' } },
  { id: 'corriger', groupe: 'equipe', page: 'taches', version: '1.7.0', titre: 'Corrigez et filtrez les tâches', vues: [], outils: [],
    texte: ['Une tâche que personne n’a commencée peut être modifiée depuis sa page : titre, résultat, dossiers et consignes.', 'En haut des tâches, choisissez une personne pour ne voir que les siennes. Un document se supprime depuis sa page.'],
    lien: { nom: 'Ouvrir les tâches', adresse: '/?vue=taches' } },
  { id: 'mise-a-jour', groupe: 'reglages', page: 'equipe', version: '1.7.0', titre: 'Restez à jour', vues: [], outils: [],
    texte: ['Quand une nouvelle version sort, le site vous prévient et donne la commande à copier. Rien ne s’installe sans vous.'],
    lien: { nom: 'Ouvrir Équipe', adresse: '/equipe#mise-a-jour' } },
  { id: 'fichiers', groupe: 'suivre', page: 'documents', version: '1.8.0', titre: 'Parcourez les fichiers du projet', vues: [], outils: [],
    texte: ['Dans « Documents », l’onglet « Fichiers du projet » montre les dossiers de votre code sur GitHub. Un clic ouvre le fichier.'],
    lien: { nom: 'Ouvrir les fichiers', adresse: '/documents?vue=fichiers' } },
  { id: 'usine', groupe: 'suivre', page: 'graphe', version: '1.9.0', titre: 'Regardez l’usine de près', vues: [], outils: [],
    texte: ['Choisissez un Claude ou un agent : la vue s’en approche. « Recentrer » revient à l’ensemble.', 'Un point rouge signale une action qui a échoué. En haut, le nombre de tâches ouvre la page « Tâches ».'],
    lien: { nom: 'Ouvrir le graphique', adresse: '/?vue=graphe' } },
  { id: 'file', groupe: 'equipe', page: 'taches', version: '1.10.0', titre: 'Un fichier, un seul Claude à la fois', vues: [], outils: ['garde', 'attendre_fichier', 'rendre_fichier'],
    texte: ['Quand un Claude modifie un fichier, il le garde jusqu’à la fin de sa tâche. Les autres sont arrêtés avant d’y toucher et attendent leur tour, dans l’ordre d’arrivée.', 'La page d’une tâche montre ses fichiers et ceux qu’elle attend. Si votre Claude était déjà branché, renvoyez-lui la phrase de la page « Mon Claude » : chaque personne de l’équipe doit le faire.'],
    lien: { nom: 'Ouvrir les tâches', adresse: '/?vue=taches' } },
  { id: 'fin', groupe: 'equipe', page: 'taches', version: '1.11.0', titre: 'Un travail vérifié, puis relu', vues: [], outils: ['finir_tache', 'relire_tache'],
    texte: ['Claude ne rend une tâche qu’avec sa vérification. Le programme contrôle que la commande a réussi et que rien n’a changé depuis. Le Claude d’une autre personne relit ensuite le travail, et vous gardez la décision.', 'Chaque tâche finie laisse un court résumé au Claude qui prend la suite.'],
    lien: { nom: 'Ouvrir les tâches', adresse: '/?vue=taches' } },
  { id: 'continu', groupe: 'suivre', page: 'taches', version: '1.11.0', titre: 'Laissez votre Claude enchaîner', vues: [], outils: [],
    texte: ['Pendant son travail, Claude apprend tout seul ce qui le concerne : une réponse, une règle changée, une tâche débloquée. Avec le mode continu, il passe aussi à la suite sans vous, jusqu’à la limite que vous choisissez.', 'Si votre Claude était déjà branché, renvoyez-lui la phrase de cette page.'],
    lien: { nom: 'Régler le mode continu', adresse: '/claude#continu' } },
  { id: 'partir', groupe: 'reglages', page: 'equipe', version: '1.8.0', titre: 'Déconnectez-vous, ou supprimez le projet', vues: [], outils: [],
    texte: ['En bas de la page « Équipe », vous pouvez vous déconnecter de cet ordinateur et reprendre plus tard, sans rien perdre.', 'La personne qui a créé le projet peut aussi le supprimer, avec ou sans le dépôt du code.'],
    lien: { nom: 'Ouvrir Équipe', adresse: '/equipe#partir' } },
]

const nombre = (v: string) => v.split('.').reduce((n, x) => n * 1000 + Number(x), 0)
/** L'essentiel la première fois, puis seulement ce qui est nouveau depuis la dernière lecture. */
export const etapesDepuis = (vu: string | undefined) => guide.filter((e) => (vu ? nombre(e.version) > nombre(vu) : e.depart))

/** Étapes déjà lues. Une personne venue d'une ancienne version avait lu tout le guide d'alors. */
export const dejaLues = (r: { guide?: string; vus?: string[] }) => r.vus ?? (r.guide ? guide.filter((e) => nombre(e.version) <= nombre(r.guide!)).map((e) => e.id) : [])
/** L'étape à montrer sur chaque page, une seule à la fois. */
export function astuces(r: { guide?: string; vus?: string[] }): Partial<Record<Vue, Etape>> {
  if (!r.guide) return {}
  const lues = dejaLues(r)
  return Object.fromEntries(guide.filter((e) => e.page && !lues.includes(e.id)).reverse().map((e) => [e.page, e]))
}

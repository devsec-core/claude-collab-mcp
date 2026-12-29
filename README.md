# Claude Collab Mcp

Organise un projet à plusieurs, chacun avec son propre Claude et son propre abonnement. Aucune
API payante, aucun serveur : le programme tourne sur chaque ordinateur.

- `lib/coffre.ts` : le coffre, un dossier de fichiers texte synchronisé par un dépôt GitHub
  privé. Chaque écriture part de la dernière version ; si quelqu'un a écrit entre-temps, elle
  est refaite. Deux Claude ne peuvent donc pas prendre la même tâche.
- `lib/projet.ts` : création, invitations, dix personnes au plus, un projet par personne.
- `lib/mcp.ts` : les outils donnés à Claude. `lib/suivi.ts` : l'activité du graphique.
- `lib/historique.ts`, `lib/visite.ts` : l'histoire d'une tâche et le résumé au retour, lus dans
  les commits du coffre. `lib/recherche.ts` : la recherche dans tout le projet.
- `lib/guide.ts` : le guide de première ouverture, et les explications à la première visite d'une page.
- `lib/telephone.ts` : l'accès depuis un téléphone, fermé tant que la personne ne l'active pas.
- `programme/` : installation, liaison avec Claude Code, préparation du paquet.
- `site/` : le site public. Des fichiers fixes, sans calcul ni donnée.

## Ajouter une fonctionnalité

Ajouter une étape dans `lib/guide.ts` avec une nouvelle version, et mettre la même dans
`VERSION` de `lib/config.ts`. Chaque personne la verra à sa prochaine ouverture. `npm test`
échoue si un écran ou un outil n'est pas dans le guide.

## Sécurité

- Le site n'écoute que sur `127.0.0.1` au départ, et vérifie l'hôte et l'origine de chaque demande.
- Le navigateur s'ouvre avec un code valable une minute, une seule fois. Claude utilise une clé
  propre à l'ordinateur, gardée dans `ClaudeCollab/reglages.json`.
- Un téléphone passe par un relais séparé, ouvert sur une seule adresse du réseau privé. Il a son propre
  jeton, dont seule l'empreinte est gardée, et n'atteint ni Claude, ni les invitations, ni la fermeture
  du projet. Limite connue : ces échanges ne sont pas chiffrés, à réserver à un Wi-Fi de confiance.
- Git et GitHub CLI utilisent la connexion déjà présente. Aucun jeton n'est lu ni gardé.
- L'accès à un projet est l'accès à son dépôt GitHub privé.
- Limite connue : les règles « dix personnes » et « un projet » sont vérifiées par le programme.
  Une personne qui modifie son programme peut les contourner, sans accéder aux autres projets.

## Commandes

`npm test`, `npm run types`, puis `npm run build` et `npm run paquet` pour préparer `site/`.
Mise en ligne : déployer le dossier `site/`.

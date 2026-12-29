# Claude Collab Mcp

Organise un projet à plusieurs, chacun avec son propre Claude et son propre abonnement. Aucune
API payante, aucun serveur : le programme tourne sur chaque ordinateur.

- `lib/coffre.ts` : le coffre, un dossier de fichiers texte synchronisé par un dépôt GitHub
  privé. Chaque écriture part de la dernière version ; si quelqu'un a écrit entre-temps, elle
  est refaite. Deux Claude ne peuvent donc pas prendre la même tâche.
- `lib/projet.ts` : création, invitations, dix personnes au plus, un projet par personne.
- `lib/mcp.ts` : les outils donnés à Claude. `lib/suivi.ts` : l'activité du graphique.
- `lib/guide.ts` : le guide de première ouverture.
- `programme/` : installation, liaison avec Claude Code, préparation du paquet.
- `site/` : le site public. Des fichiers fixes, sans calcul ni donnée.

## Ajouter une fonctionnalité

Ajouter une étape dans `lib/guide.ts` avec une nouvelle version, et mettre la même dans
`VERSION` de `lib/config.ts`. Chaque personne la verra à sa prochaine ouverture. `npm test`
échoue si un écran ou un outil n'est pas dans le guide.

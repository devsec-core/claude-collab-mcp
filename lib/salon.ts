import { ecrire, lire, memoire, Refus, type Contenu } from './coffre.ts'
import type { Personne } from './config.ts'
import { lirePulls } from './depot.ts'
import { accordDe, ecrireAccord, lireMessages, type Commentaire, type Directive } from './discussion.ts'
import { nouvelId, texteCommentaire, texteTache } from './format.ts'
import { ecrireDirective, versTaches, type Fiche, type Tache } from './taches.ts'

const cheminTache = (n: number) => `taches/${n}.md`
const commentaire = (l: Commentaire[], moi: Personne, body: string): Commentaire =>
  ({ id: nouvelId(l), body, created_at: new Date().toISOString(), user: moi })

export const membre = (c: Contenu, login: string) => c.equipe.membres.some((p) => p.login === login)
const verifier = (c: Contenu, login: string) => {
  if (!membre(c, login)) throw new Refus(`« ${login} » ne fait pas partie de l'équipe. Choix : ${c.equipe.membres.map((p) => p.login).join(', ')}.`)
}

export async function lireSalon() {
  const c = await lire()
  return lireMessages(c.discussion, c.equipe.membres)
}
export async function lireTableau(neuf = false) {
  const { equipe, taches } = await lire()
  return versTaches(taches, await lirePulls(equipe.code, neuf), equipe.code, equipe.branche)
}
/** Tout ce que montre une page, avec une marque de version pour ne renvoyer que les changements. */
export async function lireEtat() {
  const c = await lire()
  const taches = versTaches(c.taches, await lirePulls(c.equipe.code), c.equipe.code, c.equipe.branche)
  const m = memoire()
  const pulls = taches.map((t) => t.pull && `${t.pull.number}${t.pull.head.sha}${t.pull.draft}`).join()
  return { version: `${m.version}|${pulls}`, messages: lireMessages(c.discussion, c.equipe.membres), taches, equipe: c.equipe, synchro: { erreur: m.erreur } }
}

export function publier(moi: Personne, body: string) {
  return ecrire('Écrit dans la discussion', (c) => {
    const m = commentaire(c.discussion, moi, body)
    return { valeur: lireMessages([m], c.equipe.membres)[0], fichiers: { [`discussion/${m.id}.md`]: texteCommentaire(m) } }
  })
}

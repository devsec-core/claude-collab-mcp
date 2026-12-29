import { ecrire, lire, memoire, Refus, type Contenu } from './coffre.ts'
import type { Personne } from './config.ts'
import { erreurPulls, lirePulls } from './depot.ts'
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
  return { version: `${m.version}|${pulls}`, messages: lireMessages(c.discussion, c.equipe.membres), taches, equipe: c.equipe, synchro: { erreur: m.erreur ?? erreurPulls(c.equipe.code) } }
}

export function publier(moi: Personne, body: string) {
  return ecrire('Écrit dans la discussion', (c) => {
    const m = commentaire(c.discussion, moi, body)
    return { valeur: lireMessages([m], c.equipe.membres)[0], fichiers: { [`discussion/${m.id}.md`]: texteCommentaire(m) } }
  })
}

export type Choix = { position: number; responsable: string }
/** Crée les tâches choisies en une seule opération : toutes, ou aucune. */
function preparer(c: Contenu, directives: Directive[], choix: Choix[]) {
  const numeros = new Map<number, number>(), fichiers: Record<string, string> = {}
  let n = Math.max(0, ...c.taches.map((t) => t.numero))
  for (const [i, d] of directives.entries()) {
    const ch = choix.find((x) => x.position === i + 1)
    if (!ch) continue
    verifier(c, ch.responsable)
    const avant = [...d.apresTaches, ...d.apresDirectives.flatMap((p) => numeros.get(p) ?? [])]
    numeros.set(i + 1, ++n)
    fichiers[cheminTache(n)] = texteTache({
      numero: n, titre: d.titre.slice(0, 200), responsable: ch.responsable, pris: null, etat: 'ouverte', question: false,
      texte: ecrireDirective({ ...d, depend: avant.length ? avant.map((x) => `#${x}`).join(', ') : 'rien' }),
    })
  }
  const taches = [...numeros].map(([p, numero]) => ({ numero, titre: directives[p - 1].titre }))
  if (!taches.length) throw new Refus('Gardez au moins une tâche.')
  return { taches, fichiers }
}
export const creerTaches = (directives: Directive[]) => ecrire('Crée des tâches', (c) => {
  const { taches, fichiers } = preparer(c, directives, directives.map((d, i) => ({ position: i + 1, responsable: d.responsable })))
  return { valeur: taches, fichiers }
})
export const accepter = (moi: Personne, proposition: number, choix: Choix[]) => ecrire('Accepte des tâches', (c) => {
  const messages = lireMessages(c.discussion, c.equipe.membres), source = messages.find((m) => m.id === proposition)
  if (source?.genre !== 'gerant') throw new Refus('Cette proposition n’existe plus.')
  if (accordDe(messages, proposition)) throw new Refus('Ces tâches ont déjà été créées.')
  const { taches, fichiers } = preparer(c, source.reponse.directives, choix)
  const m = commentaire(c.discussion, moi, ecrireAccord({ proposition, etat: 'fait', taches }))
  return { valeur: taches, fichiers: { ...fichiers, [`discussion/${m.id}.md`]: texteCommentaire(m) } }
})

/** Modifie une tâche selon son état le plus récent. */
export async function changerTache(n: number, titre: string, f: (t: Tache, fiche: Fiche, toutes: Tache[], c: Contenu) => Partial<Fiche>, message?: { moi: Personne; body: string }) {
  const { equipe } = await lire()
  const pulls = await lirePulls(equipe.code)
  return ecrire(titre, (c) => {
    const toutes = versTaches(c.taches, pulls, c.equipe.code, c.equipe.branche)
    const fiche = c.taches.find((x) => x.numero === n), t = toutes.find((x) => x.numero === n)
    if (!fiche || !t) throw new Refus(`La tâche #${n} n'existe pas.`)
    const neuve = { ...fiche, ...f(t, fiche, toutes, c) }
    if (neuve.responsable && neuve.responsable !== fiche.responsable) verifier(c, neuve.responsable)
    const m = message && commentaire(c.echanges[n] ?? [], message.moi, message.body)
    return { valeur: { ...t, texte: neuve.texte }, fichiers: { [cheminTache(n)]: texteTache(neuve), ...(m && { [`taches/${n}/${m.id}.md`]: texteCommentaire(m) }) } }
  })
}

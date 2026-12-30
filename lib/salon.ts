import { createHash } from 'node:crypto'
import { ecrire, lire, memoire, Refus, type Contenu } from './coffre.ts'
import { git } from './commandes.ts'
import type { Personne } from './config.ts'
import { erreurPulls, lireFusionnes, lirePulls } from './depot.ts'
import { accordDe, ecrireAccord, lireMessages, type Commentaire, type Directive } from './discussion.ts'
import { lireObjectif, memeDocument, nouvelId, texteCommentaire, texteTache } from './format.ts'
import { avecFichiers, avecLivraisons, dependances, ecrireDirective, pullDe, rubriques, versTaches, type Fiche, type Tache } from './taches.ts'
import { tr, versFiche } from './langue.ts'
import { dossierCoffre } from './reglages.ts'

const cheminTache = (n: number) => `taches/${n}.md`
const commentaire = (l: Commentaire[], moi: Personne, body: string): Commentaire =>
  ({ id: nouvelId(l), body, created_at: new Date().toISOString(), user: moi })

export const membre = (c: Contenu, login: string) => c.equipe.membres.some((p) => p.login === login)
const verifier = (c: Contenu, login: string) => {
  if (!membre(c, login)) throw new Refus(tr('« {0} » ne fait pas partie de l\'équipe. Choix : {1}.', login, c.equipe.membres.map((p) => p.login).join(', ')))
}

/** Reprend l'écriture d'un objectif existant, pour ne pas en créer deux à cause d'une majuscule. */
export function objectifDe(taches: Fiche[], v: string | null | undefined) {
  const nom = lireObjectif(v)
  return taches.find((t) => t.etat !== 'abandonnee' && t.objectif?.toLowerCase() === nom?.toLowerCase())?.objectif ?? nom
}

export async function lireSalon() {
  const c = await lire()
  return lireMessages(c.discussion, c.equipe.membres)
}
const g = globalThis as { __constat?: number }
/** Un travail fusionné directement sur GitHub termine sa tâche. Sinon, elle garderait ses fichiers pour toujours. */
export async function constater({ equipe }: Contenu, taches: Tache[]) {
  const seules = taches.filter((t) => t.etat === 'en-cours' && !t.pull)
  if (!equipe.code || !seules.length || Date.now() - (g.__constat ?? 0) < 60_000) return
  g.__constat = Date.now()
  const faits = await lireFusionnes(equipe.code, equipe.branche)
  for (const t of seules) {
    const p = pullDe(t.numero, faits, equipe.code, equipe.branche) as typeof faits[number] | null
    if (!p) continue
    // Un ancien projet a pu se servir du même numéro de tâche dans ce dépôt.
    const nee = Number((await git(dossierCoffre(), ['log', '--diff-filter=A', '--format=%ct', '-1', '--', cheminTache(t.numero)])).out.trim())
    if (!nee || Date.parse(p.merged_at!) < nee * 1000) continue
    await changerTache(t.numero, `Constate la fusion de la tâche ${t.numero}`, (x, _, __, c) => x.etat === 'en-cours' && !x.pull
      ? { etat: 'finie', pris: null, question: false, responsable: membre(c, p.user.login) ? p.user.login : x.responsable } : {})
  }
}
export async function lireTableau(neuf = false) {
  const c = await lire(), { equipe, occupations } = c
  const taches = versTaches(c.taches, await lirePulls(equipe.code, neuf), equipe.code, equipe.branche)
  void constater(c, taches).catch(() => {})
  return avecLivraisons(avecFichiers(taches, occupations), c)
}
/** Tout ce que montre une page, avec une marque de version pour ne renvoyer que les changements. */
export async function lireEtat() {
  const c = await lire()
  const taches = avecLivraisons(avecFichiers(versTaches(c.taches, await lirePulls(c.equipe.code), c.equipe.code, c.equipe.branche), c.occupations), c)
  void constater(c, taches).catch(() => {})
  const m = memoire()
  const pulls = taches.map((t) => t.pull && `${t.pull.number}${t.pull.head.sha}${t.pull.draft}`).join()
  return { version: `${m.version}|${pulls}`, messages: lireMessages(c.discussion, c.equipe.membres), taches, equipe: c.equipe, synchro: { erreur: m.erreur ?? m.alerte ?? erreurPulls(c.equipe.code) } }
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
  const numeros = new Map<number, number>(), fichiers: Record<string, string> = {}, connues = [...c.taches]
  const pris = new Set(c.taches.map((t) => t.numero))
  let n = c.taches.reduce((a, t) => (t.numero < 1e6 ? Math.max(a, t.numero) : a), 0)
  for (const [i, d] of directives.entries()) {
    const ch = choix.find((x) => x.position === i + 1)
    if (!ch) continue
    verifier(c, ch.responsable)
    const avant = [...d.apresTaches, ...d.apresDirectives.flatMap((p) => numeros.get(p) ?? [])]
    do n++; while (pris.has(n))
    numeros.set(i + 1, n)
    const fiche: Fiche = {
      numero: n, titre: d.titre.slice(0, 200), responsable: ch.responsable, pris: null, etat: 'ouverte', question: false, objectif: objectifDe(connues, d.objectif),
      texte: ecrireDirective({ ...d, depend: avant.length ? avant.map((x) => `#${x}`).join(', ') : 'rien' }),
    }
    connues.push(fiche)
    fichiers[cheminTache(n)] = texteTache(fiche)
  }
  const taches = [...numeros].map(([p, numero]) => ({ numero, titre: directives[p - 1].titre }))
  if (!taches.length) throw new Refus(tr('Gardez au moins une tâche.'))
  return { taches, fichiers }
}
export const creerTaches = (directives: Directive[]) => ecrire('Crée des tâches', (c) => {
  const { taches, fichiers } = preparer(c, directives, directives.map((d, i) => ({ position: i + 1, responsable: d.responsable })))
  return { valeur: taches, fichiers }
})
export const accepter = (moi: Personne, proposition: number, choix: Choix[]) => ecrire('Accepte des tâches', (c) => {
  const messages = lireMessages(c.discussion, c.equipe.membres), source = messages.find((m) => m.id === proposition)
  if (source?.genre !== 'gerant') throw new Refus(tr('Cette proposition n’existe plus.'))
  if (accordDe(messages, proposition)) throw new Refus(tr('Ces tâches ont déjà été créées.'))
  const { taches, fichiers } = preparer(c, source.reponse.directives, choix)
  const m = commentaire(c.discussion, moi, ecrireAccord({ proposition, etat: 'fait', taches }))
  return { valeur: taches, fichiers: { ...fichiers, [`discussion/${m.id}.md`]: texteCommentaire(m) } }
})

export function changerObjectif(n: number, v: string) {
  const nom = lireObjectif(v)
  return changerTache(n, nom ? `Range la tâche ${n} dans « ${nom} »` : `Retire l’objectif de la tâche ${n}`, (_, __, ___, c) => ({ objectif: objectifDe(c.taches, nom) }))
}

/** `vu` : le texte lu avant de modifier, ou null pour un nouveau document. Le travail d'un autre n'est jamais écrasé. */
export async function ecrireDocument(nom: string, texte: string, vu: string | null) {
  const propre = texte.replaceAll('\r\n', '\n').trim()
  if (!propre) throw new Refus(tr('Le document est vide.'))
  if (Buffer.byteLength(propre) > 250_000) throw new Refus(tr('Ce document est trop long. Coupez-le en plusieurs.'))
  await ecrire(`Écrit le document ${nom}`, (c) => {
    const ici = c.documents.find((d) => d.nom === nom)
    if (vu === null && c.documents.some((d) => memeDocument(d.nom, nom))) throw new Refus(tr('Un document porte déjà ce nom.'))
    if (vu !== null && !ici) throw new Refus(tr('Ce document n’existe plus. Copiez votre texte, puis créez-en un nouveau.'))
    if (ici && empreinte(ici.texte) !== vu) throw new Refus(tr('Quelqu’un a modifié ce document entre-temps. Copiez votre texte, rechargez la page, puis ajoutez vos changements.'))
    return { valeur: null, fichiers: { [`documents/${nom}`]: `${propre}\n` } }
  })
}
/** `vu` : le texte lu avant de supprimer, pour ne pas perdre ce que quelqu'un vient d'y écrire. */
export const supprimerDocument = (nom: string, vu: string) => ecrire(`Supprime le document ${nom}`, (c) => {
  const ici = c.documents.find((d) => d.nom === nom)
  if (!ici) throw new Refus(tr('Ce document n’existe plus.'))
  if (empreinte(ici.texte) !== vu) throw new Refus(tr('Quelqu’un a modifié ce document entre-temps. Rechargez la page, puis réessayez.'))
  return { valeur: null, fichiers: { [`documents/${nom}`]: null } }
})
export const empreinteTache = (t: Pick<Fiche, 'titre' | 'texte'>) => empreinte(`${t.titre}\n${t.texte}`)
export type Correction = { titre: string } & ({ texte: string } | { resultat: string; zone: string; depend: string; verification: string; consignes: string })
/** Corrige une tâche à faire. `vu` : l'empreinte de la fiche affichée. */
export const corrigerTache = (n: number, x: Correction, vu: string) => changerTache(n, `Corrige la tâche ${n}`, (t, fiche) => {
  if (t.etat !== 'a-faire') throw new Refus(tr('Cette tâche est déjà commencée. Écrivez plutôt un message.'))
  if (empreinteTache(fiche) !== vu) throw new Refus(tr('Quelqu’un a modifié cette tâche entre-temps. Copiez votre texte, puis rechargez la page.'))
  if ('texte' in x) return { titre: x.titre, texte: versFiche(x.texte) }
  const avant = dependances(fiche.texte), apres = [...new Set((x.depend.match(/\d{1,9}/g) ?? []).map(Number))].filter((d) => d !== n)
  // Sans changement, la ligne garde ce qu'un Claude y avait écrit.
  const garde = rubriques(fiche.texte)?.find((r) => r.nom === 'Dépend de')?.valeur
  const depend = apres.join() === avant.join() && garde ? garde : apres.length ? apres.map((d) => `#${d}`).join(', ') : 'rien'
  return { titre: x.titre, texte: ecrireDirective({ ...x, depend }) }
})
export const empreinte = (t: string) => createHash('sha256').update(t).digest('hex')

/** Modifie une tâche selon son état le plus récent. */
export async function changerTache(n: number, titre: string, f: (t: Tache, fiche: Fiche, toutes: Tache[], c: Contenu) => Partial<Fiche>, message?: { moi: Personne; body: string } | null, plus?: Record<string, string | null>) {
  const { equipe } = await lire()
  const pulls = await lirePulls(equipe.code)
  return ecrire(titre, (c) => {
    const toutes = versTaches(c.taches, pulls, c.equipe.code, c.equipe.branche)
    const fiche = c.taches.find((x) => x.numero === n), t = toutes.find((x) => x.numero === n)
    if (!fiche || !t) throw new Refus(tr('La tâche #{0} n\'existe pas.', n))
    const neuve = { ...fiche, ...f(t, fiche, toutes, c) }
    if (neuve.responsable && neuve.responsable !== fiche.responsable) verifier(c, neuve.responsable)
    const m = message && commentaire(c.echanges[n] ?? [], message.moi, message.body)
    return { valeur: { ...t, texte: neuve.texte, message: m?.id }, fichiers: { [cheminTache(n)]: texteTache(neuve), ...(m && { [`taches/${n}/${m.id}.md`]: texteCommentaire(m) }), ...plus } }
  })
}

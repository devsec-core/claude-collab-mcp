'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { lire, Refus } from '../lib/coffre.ts'
import { VERSION } from '../lib/config.ts'
import { fusionner, lirePulls } from '../lib/depot.ts'
import { nettoyer } from '../lib/discussion.ts'
import { expliquerErreur } from '../lib/erreurs.ts'
import { cheminLivraison } from '../lib/livraison.ts'
import * as projet from '../lib/projet.ts'
import { changerReglages, lireReglages } from '../lib/reglages.ts'
import { changerObjectif, changerTache, corrigerTache, creerTaches, ecrireDocument, supprimerDocument } from '../lib/salon.ts'
import { exigerOrdinateur, exigerSession, navigateurAutorise, surOrdinateur } from '../lib/session.ts'
import { nomDeDocument } from '../lib/format.ts'
import qrcode from 'qrcode-generator'
import { creerCode } from '../lib/acces.ts'
import { dejaLues, etapesDepuis, guide } from '../lib/guide.ts'
import { accorder, activer, desactiver } from '../lib/telephone.ts'
import { oublierSuivi } from '../lib/suivi.ts'
import { fermerResume } from '../lib/visite.ts'
import { lireNumero, pullDe, refusValidation } from '../lib/taches.ts'
import { tr } from '../lib/langue.ts'

export type Retour = { erreur?: string; ok?: string }

const texte = (f: FormData, nom: string, max: number) => {
  const v = f.get(nom)
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}
/** Exécute, puis rafraîchit les pages. Toute erreur devient une phrase. */
async function essayer(f: () => Promise<string | void>): Promise<Retour> {
  try {
    const ok = await f()
    revalidatePath('/', 'layout')
    return { ok: ok || undefined }
  } catch (e) { return { erreur: expliquerErreur(e) } }
}

export async function creerTache(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const titre = texte(f, 'titre', 200), resultat = texte(f, 'resultat', 5000)
  if (!titre || !resultat) return { erreur: tr('Indiquez un titre et le résultat attendu.') }
  let numero = 0
  const r = await essayer(async () => {
    const [t] = await creerTaches([{
      titre, resultat, responsable: texte(f, 'responsable', 100), consignes: texte(f, 'consignes', 5000), zone: texte(f, 'zone', 1000),
      verification: texte(f, 'verification', 2000), objectif: texte(f, 'objectif', 80), apresDirectives: [], apresTaches: (texte(f, 'depend', 200).match(/\d{1,9}/g) ?? []).map(Number),
    }])
    numero = t.numero
  })
  if (r.erreur) return r
  redirect(`/tache/${numero}`)
}

export async function confier(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const n = lireNumero(f.get('numero')), responsable = texte(f, 'responsable', 100)
  if (!n || !responsable) return { erreur: tr('Choisissez un responsable.') }
  return essayer(async () => {
    await changerTache(n, `Confie la tâche ${n} à ${responsable}`, (t) => {
      if (t.etat !== 'a-faire') throw new Refus(tr('Cette tâche est déjà commencée.'))
      return { responsable }
    })
    return tr('Tâche confiée à {0}.', responsable)
  })
}

export async function modifierTache(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const n = lireNumero(f.get('numero')), vu = texte(f, 'vu', 64), titre = texte(f, 'titre', 200), libre = f.has('texte')
  if (!n || !vu) return { erreur: tr('Rechargez la page, puis réessayez.') }
  const resultat = texte(f, 'resultat', 5000)
  if (!titre || (!libre && !resultat)) return { erreur: tr('Indiquez un titre et le résultat attendu.') }
  return essayer(async () => {
    await corrigerTache(n, libre ? { titre, texte: texte(f, 'texte', 20_000) }
      : { titre, resultat, zone: texte(f, 'zone', 1000), depend: texte(f, 'depend', 200), verification: texte(f, 'verification', 2000), consignes: texte(f, 'consignes', 5000) }, vu)
    return tr('Tâche modifiée.')
  })
}

export async function rangerObjectif(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const n = lireNumero(f.get('numero')), objectif = texte(f, 'objectif', 80)
  if (!n) return { erreur: tr('Rechargez la page, puis réessayez.') }
  return essayer(async () => { await changerObjectif(n, objectif); return objectif ? tr('Objectif enregistré.') : tr('Objectif retiré.') })
}

export async function repondre(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerSession()
  const n = lireNumero(f.get('numero')), body = nettoyer(texte(f, 'message', 10_000))
  if (!n || !body) return { erreur: tr('Écrivez un message.') }
  return essayer(async () => {
    // Sans dépôt de code, un message sur un travail rendu demande une correction : la tâche n'est plus rendue.
    const rendu = (await lire()).livraisons[n]?.sha === null
    await changerTache(n, `Écrit sur la tâche ${n}`, () => ({ question: false }), { moi, body }, rendu ? { [cheminLivraison(n)]: null } : undefined); return tr('Message envoyé.') })
}

/** Rend une tâche commencée, ou retire une tâche qui ne se fera pas. */
export async function ranger(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const n = lireNumero(f.get('numero')), retirer = f.get('geste') === 'retirer'
  if (!n) return { erreur: tr('Rechargez la page, puis réessayez.') }
  const r = await essayer(async () => {
    await changerTache(n, `${retirer ? 'Retire' : 'Libère'} la tâche ${n}`, (t) => {
      if (t.pull) throw new Refus(tr('Cette tâche a un travail à relire sur GitHub.'))
      if (retirer && t.etat !== 'a-faire') throw new Refus(tr('Cette tâche est commencée. Libérez-la d’abord.'))
      return retirer ? { etat: 'abandonnee' } : { pris: null }
    })
    return tr('Tâche libérée. Une autre personne peut la prendre.')
  })
  if (retirer && !r.erreur) redirect('/?vue=taches')
  return r
}

export async function valider(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerSession()
  const n = lireNumero(f.get('numero')), sha = texte(f, 'sha', 64)
  if (!n || !/^[0-9a-f]{40,64}$/.test(sha)) return { erreur: tr('Rechargez la page, puis réessayez.') }
  return essayer(async () => {
    const { equipe, livraisons } = await lire()
    if (!equipe.code) throw new Refus(tr('Ce projet n’a pas de dépôt de code.'))
    const pull = pullDe(n, await lirePulls(equipe.code, true), equipe.code, equipe.branche)
    const refus = refusValidation(pull, moi.id, sha, equipe.membres.length === 1)
    if (refus || !pull) throw new Refus(refus ?? tr('Rien à valider.'))
    // La personne garde la décision, mais elle doit savoir qu'aucune vérification ne porte sur ce travail.
    if (livraisons[n]?.sha !== sha && f.get('sans-preuve') !== 'oui') throw new Refus(tr('Aucune vérification ne porte sur cette version. Cochez la case pour valider quand même.'))
    await fusionner(equipe.code, pull.number, sha, n)
    try { await changerTache(n, `Valide la tâche ${n}`, () => ({ etat: 'finie', pris: null, question: false, responsable: pull.user.login })) } catch {
      throw new Refus(tr('Le travail est bien ajouté au code, mais la tâche n’a pas pu être marquée comme terminée. Utilisez « Marquer comme terminée ».'))
    }
    return tr('Travail validé et ajouté au projet.')
  })
}
/** Pour un travail sans code, ou déjà fusionné sur GitHub. */
export async function terminer(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const n = lireNumero(f.get('numero'))
  if (!n) return { erreur: tr('Rechargez la page, puis réessayez.') }
  return essayer(async () => {
    await changerTache(n, `Termine la tâche ${n}`, (t) => {
      if (t.pull) throw new Refus(tr('Cette tâche a un travail à relire : validez-le plutôt.'))
      return { etat: 'finie', pris: null, question: false, responsable: t.responsable }
    })
    return tr('Tâche terminée.')
  })
}

// Documents

export async function creerDocument(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const nom = nomDeDocument(texte(f, 'nom', 60))
  if (!nom) return { erreur: tr('Ce nom ne peut pas être utilisé. Choisissez-en un avec des lettres ou des chiffres.') }
  const r = await essayer(() => ecrireDocument(nom, texte(f, 'texte', 200_000), null))
  if (r.erreur) return r
  redirect(`/documents/${encodeURIComponent(nom)}`)
}
export async function modifierDocument(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const nom = f.get('nom')
  if (typeof nom !== 'string') return { erreur: tr('Rechargez la page, puis réessayez.') }
  const r = await essayer(() => ecrireDocument(nom, texte(f, 'texte', 200_000), texte(f, 'vu', 64)))
  if (r.erreur) return r
  redirect(`/documents/${encodeURIComponent(nom)}`)
}
export async function retirerDocument(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const nom = f.get('nom')
  if (typeof nom !== 'string' || f.get('sur') !== 'oui') return { erreur: tr('Rechargez la page, puis réessayez.') }
  const r = await essayer(async () => { await supprimerDocument(nom, texte(f, 'vu', 64)) })
  if (r.erreur) return r
  redirect('/documents')
}

/** La personne a lu le résumé de ce qui a changé. */
export async function fermerVisite() {
  await exigerSession()
  fermerResume()
}

// Projet et équipe

async function moiSansProjet() {
  if (!await navigateurAutorise() || !await surOrdinateur()) redirect('/ferme')
  return projet.quiSuisJe()
}
export async function creerProjet(_: Retour, f: FormData): Promise<Retour> {
  const nom = texte(f, 'nom', 60), choix = texte(f, 'code', 200)
  if (!nom) return { erreur: tr('Donnez un nom au projet.') }
  const r = await essayer(async () => projet.creerProjet(await moiSansProjet(), { nom, code: choix || null, seul: f.get('partage') === 'seul' }))
  if (r.erreur) return r
  redirect('/')
}
export async function rejoindre(_: Retour, f: FormData): Promise<Retour> {
  const invitation = lireNumero(f.get('invitation')) ?? undefined
  const r = await essayer(async () => projet.rejoindre(await moiSansProjet(), texte(f, 'depot', 200), invitation))
  if (r.erreur) return r
  redirect('/')
}
export async function inviter(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerOrdinateur(), login = texte(f, 'login', 40).replace(/^@/, '')
  return essayer(async () => { await projet.inviter(moi, login, f.get('acces') === 'oui'); return tr('Invitation envoyée à {0} par GitHub.', login) })
}
export async function annulerInvitation(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerOrdinateur(), id = lireNumero(f.get('id'))
  return id ? essayer(async () => { await projet.annulerInvitation(moi, id) }) : { erreur: tr('Rechargez la page.') }
}
export async function retirer(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerOrdinateur(), id = lireNumero(f.get('id'))
  return id ? essayer(() => projet.retirer(moi, id)) : { erreur: tr('Rechargez la page.') }
}
export async function deconnecter(_: Retour, _f: FormData): Promise<Retour> {
  const moi = await exigerOrdinateur()
  const r = await essayer(async () => { await projet.deconnecter(moi); await desactiver(); oublierSuivi() })
  if (r.erreur) return r
  redirect('/bienvenue')
}
export async function reprendre(_: Retour, _f: FormData): Promise<Retour> {
  const r = await essayer(async () => projet.reprendre(await moiSansProjet()))
  if (r.erreur) return r
  redirect('/')
}
export async function supprimerProjet(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerOrdinateur(), avecCode = f.get('portee') === 'code'
  const r = await essayer(async () => { await projet.supprimer(moi, { nom: texte(f, 'nom', 60), code: avecCode ? texte(f, 'code', 200) : null }); await desactiver(); oublierSuivi() })
  if (r.erreur) return r
  redirect('/bienvenue')
}
export async function quitter(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerOrdinateur()
  if (f.get('sur') !== 'oui') return { erreur: tr('Cochez la case pour confirmer.') }
  const r = await essayer(async () => { await projet.quitter(moi); await desactiver(); oublierSuivi() })
  if (r.erreur) return r
  redirect('/bienvenue')
}
export async function choisirTheme(v: string) {
  await exigerSession()
  changerReglages({ theme: v === 'clair' || v === 'sombre' ? v : undefined })
}
/** Combien de tâches le Claude de cet ordinateur peut enchaîner seul. 0 : il s'arrête après chacune. */
export async function reglerContinu(n: number): Promise<Retour> {
  await exigerSession()
  if (![0, 2, 3, 5, 10].includes(n)) return { erreur: tr('Rechargez la page, puis réessayez.') }
  return essayer(async () => { changerReglages({ continu: n || undefined }); return n ? tr('Mode continu activé.') : tr('Claude s’arrêtera après chaque tâche.') })
}
/** Possible avant d'avoir un projet : la page d'accueil le propose aussi. */
export async function choisirLangue(v: string) {
  if (!await navigateurAutorise()) return
  changerReglages({ langue: v === 'en' ? 'en' : 'fr' })
}
export async function terminerGuide() {
  await exigerSession()
  const r = lireReglages()
  changerReglages({ guide: VERSION, vus: [...new Set([...dejaLues(r), ...etapesDepuis(r.guide).map((e) => e.id)])] })
}
/** Une explication lue sur une page ne revient plus. */
export async function lireAstuce(id: string) {
  await exigerSession()
  if (guide.some((e) => e.id === id)) changerReglages({ vus: [...new Set([...dejaLues(lireReglages()), id])] })
}

// Téléphones

export async function relierTelephone(): Promise<{ erreur: string } | { dessin: string; cote: number; adresse: string; duree: number }> {
  await exigerOrdinateur()
  const erreur = await activer()
  if (erreur) return { erreur }
  const { telephone, port } = lireReglages(), adresse = `http://${telephone!.ip}:${port}/relier?code=${creerCode('telephone')}`
  const q = qrcode(0, 'M')
  q.addData(adresse)
  q.make()
  const n = q.getModuleCount(), marge = 4
  let dessin = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) dessin += `M${x + marge} ${y + marge}h1v1h-1z`
  return { dessin, cote: n + marge * 2, adresse, duree: 5 * 60_000 }
}
export async function retirerTelephone(_: Retour, f: FormData): Promise<Retour> {
  await exigerOrdinateur()
  const id = f.get('id')
  return essayer(async () => { changerReglages({ appareils: (lireReglages().appareils ?? []).filter((a) => a.id !== id) }); await accorder() })
}
export async function couperTelephone(_: Retour, _f: FormData): Promise<Retour> {
  await exigerOrdinateur()
  return essayer(desactiver)
}

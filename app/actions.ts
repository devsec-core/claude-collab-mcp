'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { lire, Refus } from '../lib/coffre.ts'
import { VERSION } from '../lib/config.ts'
import { fusionner, lirePulls } from '../lib/depot.ts'
import { nettoyer } from '../lib/discussion.ts'
import { expliquerErreur } from '../lib/erreurs.ts'
import * as projet from '../lib/projet.ts'
import { changerReglages } from '../lib/reglages.ts'
import { changerTache, creerTaches } from '../lib/salon.ts'
import { exigerSession, navigateurAutorise } from '../lib/session.ts'
import { oublierSuivi } from '../lib/suivi.ts'
import { lireNumero, pullDe, refusValidation } from '../lib/taches.ts'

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
  if (!titre || !resultat) return { erreur: 'Indiquez un titre et le résultat attendu.' }
  let numero = 0
  const r = await essayer(async () => {
    const [t] = await creerTaches([{
      titre, resultat, responsable: texte(f, 'responsable', 100), consignes: texte(f, 'consignes', 5000), zone: texte(f, 'zone', 1000),
      verification: texte(f, 'verification', 2000), apresDirectives: [], apresTaches: (texte(f, 'depend', 200).match(/\d{1,9}/g) ?? []).map(Number),
    }])
    numero = t.numero
  })
  if (r.erreur) return r
  redirect(`/tache/${numero}`)
}

export async function confier(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const n = lireNumero(f.get('numero')), responsable = texte(f, 'responsable', 100)
  if (!n || !responsable) return { erreur: 'Choisissez un responsable.' }
  return essayer(async () => {
    await changerTache(n, `Confie la tâche ${n}`, (t) => {
      if (t.etat !== 'a-faire') throw new Refus('Cette tâche est déjà commencée.')
      return { responsable }
    })
    return `Tâche confiée à ${responsable}.`
  })
}

export async function repondre(_: Retour, f: FormData): Promise<Retour> {
  const moi = await exigerSession()
  const n = lireNumero(f.get('numero')), body = nettoyer(texte(f, 'message', 10_000))
  if (!n || !body) return { erreur: 'Écrivez un message.' }
  return essayer(async () => { await changerTache(n, `Écrit sur la tâche ${n}`, () => ({ question: false }), { moi, body }); return 'Message envoyé.' })
}

/** Rend une tâche commencée, ou retire une tâche qui ne se fera pas. */
export async function ranger(_: Retour, f: FormData): Promise<Retour> {
  await exigerSession()
  const n = lireNumero(f.get('numero')), retirer = f.get('geste') === 'retirer'
  if (!n) return { erreur: 'Rechargez la page, puis réessayez.' }
  const r = await essayer(async () => {
    await changerTache(n, `${retirer ? 'Retire' : 'Libère'} la tâche ${n}`, (t) => {
      if (t.pull) throw new Refus('Cette tâche a un travail à relire sur GitHub.')
      if (retirer && t.etat !== 'a-faire') throw new Refus('Cette tâche est commencée. Libérez-la d’abord.')
      return retirer ? { etat: 'abandonnee' } : { pris: null }
    })
    return 'Tâche libérée. Une autre personne peut la prendre.'
  })
  if (retirer && !r.erreur) redirect('/?vue=taches')
  return r
}

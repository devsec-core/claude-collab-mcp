import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { COOKIE, cookieValide, hoteAccepte, hoteLocal } from './acces.ts'
import type { Personne } from './config.ts'
import { enSuspens } from './discussion.ts'
import { astuces } from './guide.ts'
import { attendUneDecision } from './taches.ts'
import { nouveaute } from './nouveaute.ts'
import { quiSuisJe } from './projet.ts'
import { lireReglages } from './reglages.ts'
import { lireEtat } from './salon.ts'
import { visiter } from './visite.ts'

export async function navigateurAutorise() {
  const hote = (await headers()).get('host')
  return hoteAccepte(hote) && cookieValide((await cookies()).get(COOKIE)?.value, hote)
}
export const surOrdinateur = async () => hoteLocal((await headers()).get('host'))
/** Ce qui touche aux accès ou à la vie du projet se fait depuis l'ordinateur, jamais depuis un téléphone. */
export async function exigerOrdinateur() {
  const moi = await exigerSession()
  if (!await surOrdinateur()) redirect('/')
  return moi
}
/** À appeler dans chaque action : le navigateur est le bon et un projet est ouvert. */
export async function exigerSession(): Promise<Personne> {
  if (!await navigateurAutorise()) redirect('/ferme')
  if (!lireReglages().projet) redirect('/bienvenue')
  return quiSuisJe()
}
/** Pour les pages : la personne, et ce que montre l'en-tête. */
export async function ouvrirPage() {
  const moi = await exigerSession()
  const etat = await lireEtat()
  await visiter()
  const seul = etat.equipe.membres.length === 1
  const ordinateur = await surOrdinateur()
  const attente = etat.taches.filter((t) => attendUneDecision(t, moi.id, seul)).length
  return { moi, ...etat, seul, astuces: astuces(lireReglages()), entete: { projet: etat.equipe.nom, moi, depot: etat.equipe.code, attente, total: attente + enSuspens(etat.messages).length, ordinateur, neuve: ordinateur ? nouveaute().neuve : null } }
}

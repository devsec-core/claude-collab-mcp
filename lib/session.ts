import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { COOKIE, cookieValide, hoteLocal } from './acces.ts'
import type { Personne } from './config.ts'
import { attendUneDecision } from './taches.ts'
import { quiSuisJe } from './projet.ts'
import { lireReglages } from './reglages.ts'
import { lireEtat } from './salon.ts'
import { visiter } from './visite.ts'

export async function navigateurAutorise() {
  return hoteLocal((await headers()).get('host')) && cookieValide((await cookies()).get(COOKIE)?.value)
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
  return { moi, ...etat, seul, attente: etat.taches.filter((t) => attendUneDecision(t, moi.id, seul)).length }
}

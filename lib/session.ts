import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { COOKIE, cookieValide, hoteLocal } from './acces.ts'
import type { Personne } from './config.ts'
import { attendUneDecision } from './taches.ts'
import { quiSuisJe } from './projet.ts'
import { lireReglages } from './reglages.ts'
import { lireEtat } from './salon.ts'

export async function navigateurAutorise() {
  return hoteLocal((await headers()).get('host')) && cookieValide((await cookies()).get(COOKIE)?.value)
}
/** À appeler dans chaque action : le navigateur est le bon et un projet est ouvert. */
export async function exigerSession(): Promise<Personne> {
  if (!await navigateurAutorise()) redirect('/ferme')
  if (!lireReglages().projet) redirect('/bienvenue')
  return quiSuisJe()
}

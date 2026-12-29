import { redirect } from 'next/navigation'
import { etapesDepuis } from '../lib/guide.ts'
import { lireReglages } from '../lib/reglages.ts'
import { ouvrirPage } from '../lib/session.ts'
import { Salle } from './salle.tsx'

export default async function Accueil({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { moi, messages, taches, equipe, version, synchro } = await ouvrirPage()
  if (!(await searchParams).vue && etapesDepuis(lireReglages().guide).length) redirect('/guide')
  return <Salle moi={moi} initial={{ messages, taches, equipe, version, synchro }} />
}

import { redirect } from 'next/navigation'
import { etapesDepuis, guide } from '../../lib/guide.ts'
import { lireReglages } from '../../lib/reglages.ts'
import { exigerSession } from '../../lib/session.ts'
import { Guide } from './guide.tsx'

export default async function Page({ searchParams }: { searchParams: Promise<{ tout?: string }> }) {
  await exigerSession()
  const vu = lireReglages().guide, tout = 'tout' in await searchParams
  const etapes = tout ? guide : etapesDepuis(vu)
  if (!etapes.length) redirect('/')
  return <Guide etapes={etapes} nouveau={!tout && !!vu} />
}

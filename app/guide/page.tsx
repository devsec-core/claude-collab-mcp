import { redirect } from 'next/navigation'
import { etapesDepuis, guide } from '../../lib/guide.ts'
import { lireReglages } from '../../lib/reglages.ts'
import { exigerSession, ouvrirPage } from '../../lib/session.ts'
import { Entete } from '../entete.tsx'
import { Guide } from './guide.tsx'
import { Sujets } from './sujets.tsx'
import { tr } from '../../lib/langue.ts'

export default async function Page({ searchParams }: { searchParams: Promise<{ tout?: string }> }) {
  await exigerSession()
  if (!('tout' in await searchParams)) {
    const vu = lireReglages().guide, etapes = etapesDepuis(vu)
    if (!etapes.length) redirect('/')
    return <Guide etapes={etapes} nouveau={!!vu} />
  }
  const { entete } = await ouvrirPage()
  return (
    <div className="cadre">
      <Entete {...entete} />
      <main className="page">
        <h1>{tr('Guide')}</h1>
        <Sujets etapes={guide} />
      </main>
    </div>
  )
}

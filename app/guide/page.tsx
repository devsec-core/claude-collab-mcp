import Link from 'next/link'
import { redirect } from 'next/navigation'
import { etapesDepuis, guide } from '../../lib/guide.ts'
import { lireReglages } from '../../lib/reglages.ts'
import { exigerSession, ouvrirPage } from '../../lib/session.ts'
import { Entete } from '../entete.tsx'
import { Guide } from './guide.tsx'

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
        <h1>Guide</h1>
        <p className="resume">Touchez un sujet pour le lire.</p>
        <div className="sujets">{guide.map((e) => (
          <details key={e.id} name="sujet">
            <summary>{e.titre}</summary>
            {e.texte.map((t) => <p key={t}>{t}</p>)}
            {e.lien && <Link href={e.lien.adresse}>{e.lien.nom}</Link>}
          </details>
        ))}</div>
      </main>
    </div>
  )
}

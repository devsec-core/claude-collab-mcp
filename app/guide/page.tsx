import Link from 'next/link'
import { redirect } from 'next/navigation'
import { etapesDepuis, guide } from '../../lib/guide.ts'
import { lireReglages } from '../../lib/reglages.ts'
import { exigerSession, ouvrirPage } from '../../lib/session.ts'
import { Entete } from '../entete.tsx'
import { Guide } from './guide.tsx'
import { dire, tr } from '../../lib/langue.ts'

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
        <p className="resume">{tr('Touchez un sujet pour le lire.')}</p>
        <div className="sujets">{guide.map((e) => (
          <details key={e.id} name="sujet">
            <summary>{dire(e.titre)}</summary>
            {e.texte.map((t) => <p key={t}>{dire(t)}</p>)}
            {e.lien && <Link href={e.lien.adresse}>{dire(e.lien.nom)}</Link>}
          </details>
        ))}</div>
      </main>
    </div>
  )
}

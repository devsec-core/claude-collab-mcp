import { notFound } from 'next/navigation'
import { ouvrirPage } from '../../../lib/session.ts'
import { lireNumero } from '../../../lib/taches.ts'
import { Detail } from '../../detail.tsx'
import { Entete } from '../../entete.tsx'
import { Retour } from '../../retour.tsx'

export default async function Page({ params }: { params: Promise<{ numero: string }> }) {
  const n = lireNumero((await params).numero), page = await ouvrirPage()
  const t = page.taches.find((x) => x.numero === n)
  if (!t) notFound()
  return (
    <div className="cadre">
      <Entete moi={page.moi} depot={page.equipe.code} vue="taches" attente={page.attente} />
      <main className="page">
        <Retour />
        {page.synchro.erreur && <p role="status" className="avis">{page.synchro.erreur}</p>}
        <Detail t={t} page={page} />
      </main>
    </div>
  )
}

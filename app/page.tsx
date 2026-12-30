import { redirect } from 'next/navigation'
import { etapesDepuis } from '../lib/guide.ts'
import { lireReglages } from '../lib/reglages.ts'
import { ouvrirPage } from '../lib/session.ts'
import { lireNumero } from '../lib/taches.ts'
import { avecResume } from '../lib/visite.ts'
import { Detail } from './detail.tsx'
import { Salle } from './salle.tsx'

export default async function Accueil({ searchParams }: { searchParams: Promise<{ vue?: string; tache?: string }> }) {
  const page = await ouvrirPage(), { moi } = page, { vue, tache } = await searchParams
  const { messages, taches, equipe, version, synchro, resume } = await avecResume(moi, page)
  if (!vue && etapesDepuis(lireReglages().guide).length) redirect('/guide')
  const n = vue === 'taches' ? lireNumero(tache ?? '') : null, t = n && taches.find((x) => x.numero === n)
  return <Salle moi={moi} ordinateur={page.entete.ordinateur} neuve={page.entete.neuve} astuces={page.astuces} initial={{ messages, taches, equipe, version, synchro, resume }}
    panneau={t ? { numero: t.numero, contenu: <Detail key={t.numero} t={t} page={page} panneau /> } : null} />
}

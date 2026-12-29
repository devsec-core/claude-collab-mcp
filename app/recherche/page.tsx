import Link from 'next/link'
import { lire } from '../../lib/coffre.ts'
import { chercher } from '../../lib/recherche.ts'
import { ouvrirPage } from '../../lib/session.ts'
import { Astuce } from '../astuce.tsx'
import { Entete } from '../entete.tsx'
import { dire, tr } from '../../lib/langue.ts'

const MAX = 50

export default async function Recherche({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { entete, astuces } = await ouvrirPage()
  const { q } = await searchParams, demande = (typeof q === 'string' ? q : '').trim().slice(0, 200)
  const l = demande ? chercher(await lire(), demande) : []
  return (
    <div className="cadre">
      <Entete {...entete} vue="recherche" />
      <main className="page">
        <h1>{tr('Rechercher')}</h1>
        <Astuce etape={astuces.recherche} />
        <form className="chercher" role="search">
          <input key={demande} type="search" name="q" defaultValue={demande} aria-label={tr('Mots à chercher')} placeholder={tr('Une tâche, un message, un document')} maxLength={200} autoFocus={!demande} autoComplete="off" />
          <button className="bouton">{tr('Rechercher')}</button>
        </form>
        {demande && <p className="resume" role="status">{l.length ? `${l.length > 1 ? tr('{0} résultats', l.length) : tr('Un résultat')}${l.length > MAX ? tr(', les {0} premiers sont affichés', MAX) : ''}` : tr('Rien ne contient « {0} ».', demande)}</p>}
        {l.length > 0 && <ul className="liste">{l.slice(0, MAX).map((r) => (
          <li key={r.adresse}><Link href={r.adresse}><small>{dire(r.genre)}</small><strong>{r.titre}</strong>
            {r.extrait.length > 0 && <span>{r.extrait.map(([t, trouve], i) => (trouve ? <mark key={i}>{t}</mark> : t))}</span>}</Link></li>
        ))}</ul>}
      </main>
    </div>
  )
}

import Link from 'next/link'
import { Suspense } from 'react'
import { lireArbre, MAX_FICHIERS } from '../../lib/arbre.ts'
import { lire } from '../../lib/coffre.ts'
import { expliquerErreur } from '../../lib/erreurs.ts'
import { titreDocument } from '../../lib/format.ts'
import { ouvrirPage } from '../../lib/session.ts'
import { Astuce } from '../astuce.tsx'
import { Entete } from '../entete.tsx'
import { nombres, tr } from '../../lib/langue.ts'
import { Arbre } from './arbre.tsx'

/** Première phrase lisible, pour reconnaître le document. */
const apercu = (t: string) => t.split('\n').map((l) => l.replace(/^[#>\s*-]+/, '').replace(/\*\*|`/g, '').trim()).filter(Boolean).slice(0, 2).join('. ').slice(0, 140)

async function Fichiers({ depot, branche }: { depot: string; branche: string }) {
  const a = await lireArbre(depot, branche).catch((e: unknown) => expliquerErreur(e))
  if (typeof a === 'string') return <p role="alert" className="erreur">{a}</p>
  if (!a.chemins.length) return <p className="rien">{tr('Ce dépôt est encore vide. Les fichiers apparaîtront ici après le premier envoi sur GitHub.')}</p>
  return <>
    {a.coupe && <p className="avis">{tr('Ce projet est très grand : seuls les {0} premiers fichiers sont montrés.', nombres.format(Math.min(MAX_FICHIERS, a.chemins.length)))}</p>}
    <Arbre chemins={a.chemins} adresse={`https://github.com/${depot}/blob/${branche.split('/').map(encodeURIComponent).join('/')}`} />
  </>
}

export default async function Documents({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { entete, astuces, equipe } = await ouvrirPage(), fichiers = (await searchParams).vue === 'fichiers'
  const { documents } = await lire()
  return (
    <div className="cadre">
      <Entete {...entete} vue="documents" />
      <main className="page">
        <div className="titre"><h1>{tr('Documents')}</h1><Link className="bouton secondaire" href="/documents/nouveau">{tr('Ajouter un document')}</Link></div>
        <nav className="volets" aria-label={tr('Choisir ce qui est affiché')}>
          <Link href="/documents" aria-current={fichiers ? undefined : 'page'}>{tr('Documents')}</Link>
          <Link href="/documents?vue=fichiers" aria-current={fichiers ? 'page' : undefined}>{tr('Fichiers du projet')}</Link>
        </nav>
        {fichiers ? <>
          {equipe.code ? <>
            <p className="resume">{tr('Les fichiers de {0} sur GitHub, branche {1}. Un travail pas encore validé n’y est pas.', equipe.code, equipe.branche)}</p>
            <Suspense fallback={<p role="status" className="rien">{tr('Lecture des fichiers')}</p>}><Fichiers depot={equipe.code} branche={equipe.branche} /></Suspense>
          </> : <p className="rien">{tr('Ce projet n’est lié à aucun dépôt de code.')}</p>}
        </> : <>
          <p className="resume">{tr('Les règles, les décisions et les notes du projet. Votre Claude les lit avant de proposer du travail.')}</p>
          <Astuce etape={astuces.documents} />
          {documents.length ? (
            <ul className="liste">{documents.map((d) => (
              <li key={d.nom}><Link href={`/documents/${encodeURIComponent(d.nom)}`}><strong>{titreDocument(d.nom)}</strong><span>{apercu(d.texte)}</span></Link></li>
            ))}</ul>
          ) : <p className="rien">{tr('Aucun document pour le moment.')}</p>}
        </>}
      </main>
    </div>
  )
}

import { NOM } from '../../lib/config.ts'
import { Logo } from '../logo.tsx'
import { tr } from '../../lib/langue.ts'

/** Première page vue par un téléphone après avoir scanné le code. */
export default async function Relier({ searchParams }: { searchParams: Promise<{ code?: string | string[] }> }) {
  const { code } = await searchParams
  return (
    <main className="connexion">
      <title>{NOM}</title>
      <Logo taille={48} />
      <h1>{tr('Ouvrir le projet sur ce téléphone')}</h1>
      <p>{tr('Ce téléphone pourra lire et modifier le projet tant qu’il est sur le même Wi-Fi que l’ordinateur.')}</p>
      <form method="post" action="/ouvrir"><input type="hidden" name="code" value={typeof code === 'string' ? code : ''} /><button className="bouton">{tr('Autoriser ce téléphone')}</button></form>
    </main>
  )
}

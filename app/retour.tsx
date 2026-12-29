import Link from 'next/link'
import { tr } from '../lib/langue.ts'

export const Retour = ({ vers = '/?vue=taches', nom = tr('Toutes les tâches') }: { vers?: string; nom?: string }) => (
  <Link className="retour-liste" href={vers}>
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" /></svg>
    {nom}
  </Link>
)

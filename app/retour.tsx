import Link from 'next/link'

export const Retour = () => (
  <Link className="retour-liste" href="/?vue=taches">
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" /></svg>
    Toutes les tâches
  </Link>
)

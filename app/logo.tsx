/** Deux C face à face, autour d'un même projet. */
export const Logo = ({ taille = 30 }: { taille?: number }) => (
  <svg className="logo" width={taille} height={taille} viewBox="0 0 32 32" fill="none" strokeWidth="4.5" strokeLinecap="round" aria-hidden="true">
    <path d="M11.4 6.1A11 11 0 0 0 11.4 25.9" stroke="currentColor" /><path d="M20.6 6.1A11 11 0 0 1 20.6 25.9" stroke="var(--accent)" /><circle cx="16" cy="16" r="3.6" fill="currentColor" />
  </svg>
)

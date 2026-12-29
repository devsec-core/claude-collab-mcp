/** Lancé une fois, au démarrage du site. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') (await import('./lib/telephone.ts')).veiller()
}

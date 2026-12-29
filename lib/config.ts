export type Personne = { login: string; id: number }

export const NOM = 'Claude Collab Mcp'
/** À augmenter à chaque nouvelle fonctionnalité, avec une étape dans guide.ts. */
export const VERSION = '1.0.0'
export const estDepot = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.][A-Za-z0-9_.-]{0,99}$/.test(v) && !/\/\.{1,2}$/.test(v)
export const estLogin = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(v)

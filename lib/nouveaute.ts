import { gh } from './commandes.ts'
import { VERSION } from './config.ts'

const DEPOT = 'devsec-core/claude-collab-mcp', H = 3_600_000
type Memoire = { version: string | null; t: number; attente: boolean }
const g = globalThis as { __nouveaute?: Memoire }
const memoire = () => (g.__nouveaute ??= { version: null, t: 0, attente: false })

const nombres = (v: string) => v.split('.').map(Number)
export function plusRecente(a: string, b: string) {
  const [x, y] = [nombres(a), nombres(b)], i = x.findIndex((n, k) => n !== y[k])
  return i >= 0 && x[i] > y[i]
}
/** Seul un numéro bien formé est accepté : il entre ensuite dans une commande à copier. */
export const lireVersion = (nom: unknown) => (typeof nom === 'string' ? /^v?(\d{1,4}\.\d{1,4}\.\d{1,4})$/.exec(nom)?.[1] ?? null : null)
export const commande = (v: string) => `npx --yes https://github.com/${DEPOT}/releases/download/v${v}/claude-collab-mcp-${v}.tgz`

/**
 * La dernière version publiée sur GitHub, demandée deux fois par jour au plus, sans faire attendre la page.
 * `neuve` : à installer. `verifiee` : GitHub a répondu, on peut dire si le programme est à jour.
 */
export function nouveaute(): { neuve: string | null; verifiee: boolean } {
  const m = memoire()
  if (!m.attente && Date.now() > m.t) {
    m.attente = true
    void gh<{ tag_name?: unknown }>(`repos/${DEPOT}/releases/latest`)
      .then((r) => { const v = lireVersion(r?.tag_name); if (v) m.version = v; m.t = Date.now() + 12 * H }, () => { m.t = Date.now() + H })
      .finally(() => { m.attente = false })
  }
  return { neuve: m.version && plusRecente(m.version, VERSION) ? m.version : null, verifiee: !!m.version }
}

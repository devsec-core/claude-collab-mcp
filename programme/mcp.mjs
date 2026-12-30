// Relie Claude Code au site de cet ordinateur, et lance le site s'il est arrêté.
import { createInterface } from 'node:readline'
import { appeler, assurerSite, dire, siteOuvert } from './commun.mjs'

let demarrage = null, version = null
// Le site prouve son identité avant chaque envoi : après un arrêt, un autre programme pourrait occuper sa place et recevoir la clé.
const site = async () => await siteOuvert() ?? (demarrage ??= assurerSite().finally(() => { demarrage = null }))
const ecrire = (m) => process.stdout.write(`${JSON.stringify(m)}\n`)

async function transmettre(ligne) {
  let m
  try { m = JSON.parse(ligne) } catch { return }
  const envoyer = async () => appeler(await site(), '/api/mcp', ligne, { accept: 'application/json, text/event-stream', ...(version && { 'mcp-protocol-version': version }) })
  try {
    // Une réponse perdue n'est pas renvoyée : la demande a pu être faite. Seul un site arrêté est relancé.
    const r = await envoyer().catch((e) => { if (e.cause?.code !== 'ECONNREFUSED') throw e; return envoyer() })
    if (m.id === undefined) return
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    const rep = await r.json()
    if (m.method === 'initialize') version = rep.result?.protocolVersion ?? null
    ecrire(rep)
  } catch (e) {
    if (m.id !== undefined) ecrire({ jsonrpc: '2.0', id: m.id, error: { code: -32000, message: dire(`Claude Collab MCP ne répond pas : ${e.message}`, `Claude Collab MCP is not responding: ${e.message}`) } })
  }
}
const enCours = new Set()
const lignes = createInterface({ input: process.stdin })
lignes.on('line', (l) => { const p = transmettre(l).finally(() => enCours.delete(p)); enCours.add(p) })
lignes.on('close', async () => { await Promise.allSettled(enCours); process.exitCode = 0 })

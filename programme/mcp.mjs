// Relie Claude Code au site de cet ordinateur, et lance le site s'il est arrêté.
import { createInterface } from 'node:readline'
import { appeler, assurerSite } from './commun.mjs'

let port = null, demarrage = null, version = null
const site = () => port ?? (demarrage ??= assurerSite().then((p) => (port = p)).finally(() => { demarrage = null }))
const ecrire = (m) => process.stdout.write(`${JSON.stringify(m)}\n`)

async function transmettre(ligne) {
  let m
  try { m = JSON.parse(ligne) } catch { return }
  const envoyer = async () => appeler(await site(), '/api/mcp', ligne, { accept: 'application/json, text/event-stream', ...(version && { 'mcp-protocol-version': version }) })
  try {
    // Une réponse perdue n'est pas renvoyée : la demande a pu être faite. Seul un site arrêté est relancé.
    const r = await envoyer().catch((e) => { if (e.cause?.code !== 'ECONNREFUSED') throw e; port = null; return envoyer() })
    if (m.id === undefined) return
    if (!r.ok) throw new Error(`réponse ${r.status}`)
    const rep = await r.json()
    if (m.method === 'initialize') version = rep.result?.protocolVersion ?? null
    ecrire(rep)
  } catch (e) {
    if (m.id !== undefined) ecrire({ jsonrpc: '2.0', id: m.id, error: { code: -32000, message: `Claude Collab Mcp ne répond pas : ${e.message}` } })
  }
}
const enCours = new Set()
const lignes = createInterface({ input: process.stdin })
lignes.on('line', (l) => { const p = transmettre(l).finally(() => enCours.delete(p)); enCours.add(p) })
lignes.on('close', async () => { await Promise.allSettled(enCours); process.exitCode = 0 })

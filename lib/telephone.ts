import { createSocket } from 'node:dgram'
import { createServer, request, type Server } from 'node:http'
import { networkInterfaces } from 'node:os'
import { oublierCodes } from './acces.ts'
import { changerReglages, lireReglages } from './reglages.ts'
import { tr } from './langue.ts'

/** Adresses utilisées seulement à l'intérieur d'un réseau privé. */
export const estPrivee = (ip: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d+\.\d+(\.\d+)?$/.test(ip)
const VIRTUEL = /vethernet|virtual|vmware|docker|wsl|tailscale|zerotier|^(br-|veth|virbr|utun|tun|tap|wg)/i

export function adressesPrivees(cartes = networkInterfaces()) {
  return Object.entries(cartes).flatMap(([nom, l]) => (VIRTUEL.test(nom) ? [] : (l ?? []).filter((x) => x.family === 'IPv4' && !x.internal && estPrivee(x.address)).map((x) => x.address)))
}
/** L'adresse de cet ordinateur sur le Wi-Fi. `connect` choisit la carte réseau sans rien envoyer. */
export async function adresseReseau() {
  const l = adressesPrivees()
  const ip = await new Promise<string>((ok) => {
    const s = createSocket('udp4')
    s.once('error', () => { s.close(); ok('') })
    s.connect(9, '192.0.2.1', () => { const { address } = s.address(); s.close(); ok(address) })
  })
  return l.includes(ip) ? ip : l[0] ?? null
}

/** Le site n'écoute que sur l'ordinateur. Ce relais lui transmet les demandes d'une seule adresse du réseau privé. */
export function relayer(ip: string, port: number, vers = port) {
  const s = createServer((q, r) => {
    if (!estPrivee((q.socket.remoteAddress ?? '').replace('::ffff:', '')) || q.headers.host !== `${ip}:${port}`) { r.writeHead(421).end(); return }
    // En-têtes de confiance : seul un vrai serveur intermédiaire aurait le droit de les écrire.
    const headers = Object.fromEntries(Object.entries(q.headers).filter(([n]) => !/^(x-(?!nextjs-)|forwarded$|authorization$|connection$|upgrade$|keep-alive$)/.test(n)))
    const d = request({ host: '127.0.0.1', port: vers, path: q.url, method: q.method, headers }, (x) => {
      // Sans https, les navigateurs ignorent cet en-tête et le signalent comme une erreur.
      delete x.headers['cross-origin-opener-policy']
      r.writeHead(x.statusCode ?? 502, x.headers); x.pipe(r)
    })
    d.on('error', () => { if (r.headersSent) r.destroy(); else r.writeHead(502).end() })
    r.on('close', () => d.destroy())
    q.pipe(d)
  })
  s.maxConnections = 60
  s.requestTimeout = 30_000
  s.on('clientError', (_, prise) => prise.destroy())
  return s
}

type Etat = { ip: string; serveur: Server; ouvert: boolean; erreur: string }
const g = globalThis as { __relais?: Etat; __veille?: ReturnType<typeof setInterval> }
const fermer = () => { const r = g.__relais; g.__relais = undefined; r?.serveur.close(); r?.serveur.closeAllConnections() }

/** Met le relais en accord avec les réglages. Sur un autre réseau, il reste fermé. */
export async function accorder() {
  const { telephone, port } = lireReglages(), ip = telephone?.ip
  if (!ip || !port || !adressesPrivees().includes(ip)) return fermer()
  if (g.__relais?.ip === ip && g.__relais.ouvert) return
  fermer()
  const e: Etat = g.__relais = { ip, serveur: relayer(ip, port), ouvert: false, erreur: '' }
  await new Promise<void>((ok) => {
    e.serveur.on('error', () => { e.ouvert = false; e.erreur = tr('Une autre application utilise déjà cette adresse.'); ok() })
    e.serveur.listen(port, ip, () => { e.ouvert = true; ok() })
  })
}
/** Appelé au démarrage du site : l'ordinateur peut changer de réseau ou sortir de veille. */
export function veiller() {
  if (g.__veille) return
  void accorder()
  g.__veille = setInterval(() => void accorder(), 20_000)
  g.__veille.unref()
}

export async function activer() {
  const ip = await adresseReseau()
  if (!ip) return tr('Cet ordinateur n’est connecté à aucun réseau privé. Connectez-le au Wi-Fi, puis réessayez.')
  // Sur une nouvelle adresse, les anciens téléphones n'ont plus de cookie valable : ils sont oubliés.
  const { telephone } = lireReglages()
  changerReglages({ telephone: { ip }, ...(telephone?.ip !== ip && { appareils: [] }) })
  await accorder()
  return g.__relais?.ouvert ? null : g.__relais?.erreur || tr('L’accès n’a pas pu être ouvert.')
}
export async function desactiver() {
  oublierCodes()
  changerReglages({ telephone: undefined, appareils: [] })
  await accorder()
}
export const enService = () => !!g.__relais?.ouvert

import { z } from 'zod'

/** Ce que fait le Claude d'une personne, tel que ses déclencheurs Claude Code l'annoncent. */
/** `geste` : l'outil utilisé, s'il y en a un. `echec` : cette dernière action n'a pas marché. */
type Etat = { action: string; geste: (typeof gestes)[number] | ''; echec: boolean; t: number }
export type Agent = Etat & { id: string; session: string; type: string; nom: string; parent: string | null; actif: boolean; debut: number }
/** `de` et `vers` désignent un agent, une tâche (« #12 »), un fichier (« /chemin »), ou null pour le Claude lui-même. */
export type Fait = { t: number; genre: 'delegue' | 'fini' | 'fichier' | 'projet'; de: string | null; vers: string | null; texte: string }
/** Ce qui est compté chaque jour. `suivies` : actions dont on sait si elles ont réussi ou échoué. */
export const gestes = ['lire', 'ecrire', 'lancer', 'chercher', 'web'] as const
const compteurs = ['temps', 'demandes', 'agents', ...gestes, 'suivies', 'echecs'] as const
export type Jour = Record<(typeof compteurs)[number], number>
export type Jours = Record<string, Jour>
export type Suivi = Etat & {
  sessions: Record<string, { actif: boolean; t: number }>
  agents: Agent[]
  delegues: { session: string; parent: string | null; type: string; nom: string; t: number }[]
  fichiers: { chemin: string; par: string | null; t: number }[]
  faits: Fait[]
  jours: Jours
}
export const evenements = ['debut', 'delegue', 'lien', 'agent', 'agent_fini', 'outil', 'echec', 'pause', 'fin'] as const
export type Evenement = {
  evenement: (typeof evenements)[number] | 'projet'
  session?: string; agent?: string; type?: string; outil?: string; fichier?: string; dossier?: string; description?: string
  type_demande?: string; agent_cree?: string; mesure?: string; vers?: string[]
}

const MIN = 60_000
export const vide = (): Suivi => ({ sessions: {}, action: '', geste: '', echec: false, t: 0, agents: [], delegues: [], fichiers: [], faits: [], jours: {} })

/** Date locale, sous la forme 2026-01-31. */
export const jourDe = (t: number) => { const d = new Date(t); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-') }
export const jourVide = () => Object.fromEntries(compteurs.map((c) => [c, 0])) as Jour
export const JOURS_GARDES = 90
const gesteOutil = (outil: string): (typeof gestes)[number] | null =>
  /^(Edit|Write|NotebookEdit)$/.test(outil) ? 'ecrire' : outil === 'Read' ? 'lire' : /^(Grep|Glob)$/.test(outil) ? 'chercher' : /^(Bash|PowerShell)$/.test(outil) ? 'lancer' : /^Web/.test(outil) ? 'web' : null

/** Un champ absent peut arriver vide ou sous la forme « ${champ} ». */
const net = (v: string | undefined, max = 120) => {
  const s = (v ?? '').replace(/\s+/g, ' ').trim()
  return !s || s.startsWith('${') ? '' : s.slice(0, max)
}
/** Chemin dans le projet, ou vide si le fichier est ailleurs sur l'ordinateur. */
export function cheminDansProjet(fichier: string, dossier: string) {
  const f = fichier.replaceAll('\\', '/'), d = dossier.replaceAll('\\', '/').replace(/\/$/, '')
  if (!f || !d || f.split('/').includes('..')) return ''
  if (f.toLowerCase().startsWith(`${d.toLowerCase()}/`)) return f.slice(d.length + 1)
  return /^([a-z]:|\/|~)/i.test(f) ? '' : f
}

export function appliquer(avant: Suivi, e: Evenement, t: number): Suivi {
  const s = structuredClone(avant)
  const session = net(e.session, 64), id = net(e.agent, 64), type = net(e.type, 60), description = net(e.description)
  const nomDe = (a?: Agent) => a?.nom || a?.type || 'agent'
  const fait = (genre: Fait['genre'], de: string | null, vers: string | null, texte: string) => s.faits.push({ t, genre, de, vers, texte })

  const compter = (c: keyof Jour, n = 1) => { (s.jours[jourDe(t)] ??= jourVide())[c] += n }
  // Le temps court entre deux événements d'une même réponse. Une attente de plus de dix minutes n'est pas du travail.
  const avantSession = s.sessions[session]
  if (avantSession?.actif && e.evenement !== 'debut' && t > avantSession.t) compter('temps', Math.min(t - avantSession.t, 10 * MIN))
  if (e.evenement === 'debut' && !id) compter('demandes')
  if (e.evenement === 'outil' || e.evenement === 'echec') {
    const geste = gesteOutil(net(e.outil))
    if (geste) {
      compter(geste)
      // Un ancien branchement ne signale pas les échecs : ses actions n'entrent pas dans le taux de réussite.
      if (e.evenement === 'echec' || e.mesure === 'oui') compter('suivies')
      if (e.evenement === 'echec') compter('echecs')
    }
  }

  // Tout événement d'un agent le fait apparaître : une annonce perdue se répare toute seule.
  let agent = id ? s.agents.find((a) => a.id === id) : undefined
  if (id && !agent && e.evenement !== 'agent_fini') {
    const i = s.delegues.findIndex((d) => d.session === session && d.type === type)
    const d = i >= 0 ? s.delegues.splice(i, 1)[0] : undefined
    agent = { id, session, type, nom: d?.nom ?? '', parent: d?.parent ?? null, actif: true, action: '', geste: '', echec: false, debut: t, t }
    s.agents.push(agent)
    compter('agents')
    fait('delegue', agent.parent, id, `lance un agent : ${nomDe(agent)}`)
  }
  if (agent) { agent.t = t; if (e.evenement === 'agent' || e.evenement === 'outil' || e.evenement === 'echec') agent.actif = true }
  if (session && e.evenement !== 'fin') s.sessions[session] = { actif: e.evenement !== 'pause' && (id ? s.sessions[session]?.actif ?? true : true), t }
  const agir = (action: string, echec = false) => Object.assign(agent ?? s, { action, geste: gesteOutil(net(e.outil)) ?? '', echec, t })

  switch (e.evenement) {
    case 'debut': agir('Lit la demande'); break
    case 'pause': Object.assign(s, { action: 'A terminé sa réponse', geste: '', echec: false, t }); break
    case 'fin':
      delete s.sessions[session]
      for (const a of s.agents) if (a.session === session && a.actif) { a.actif = false; a.t = t }
      break
    case 'delegue':
      s.delegues.push({ session, parent: id || null, type: net(e.type_demande, 60) || 'general-purpose', nom: description, t })
      agir(`Confie un travail : ${description || 'agent'}`)
      break
    case 'lien': { // Claude Code donne ici l'identifiant exact de l'agent créé : on corrige le nom et le parent.
      const a = s.agents.find((x) => x.id === net(e.agent_cree, 64))
      if (!a) break
      a.nom = description || a.nom
      a.parent = id || null
      const f = s.faits.find((x) => x.genre === 'delegue' && x.vers === a.id)
      if (f) { f.de = a.parent; f.texte = `lance un agent : ${nomDe(a)}` }
      break
    }
    case 'agent_fini':
      if (agent?.actif) { Object.assign(agent, { actif: false, action: 'Travail rendu', geste: '', echec: false }); fait('fini', id, agent.parent, `a reçu le travail de l’agent : ${nomDe(agent)}`) }
      break
    case 'outil': {
      const outil = net(e.outil), chemin = cheminDansProjet(net(e.fichier, 400), net(e.dossier, 400)).slice(0, 160)
      if (/^(Edit|Write|NotebookEdit)$/.test(outil)) {
        agir(chemin ? `Modifie ${chemin}` : 'Modifie un fichier')
        if (chemin) {
          const recent = s.fichiers.find((f) => f.chemin === chemin && f.par === (id || null))
          if (!recent || t - recent.t > MIN) fait('fichier', id || null, `/${chemin}`, `modifie ${chemin}`)
          s.fichiers = [...s.fichiers.filter((f) => f !== recent), { chemin, par: id || null, t }]
        }
      } else if (outil === 'Read') agir(chemin ? `Lit ${chemin}` : 'Lit un fichier')
      else if (/^(Grep|Glob)$/.test(outil)) agir('Cherche dans le code')
      else if (/^(Bash|PowerShell)$/.test(outil)) agir(description || 'Lance une commande')
      else if (/^Web/.test(outil)) agir('Cherche sur le web')
      break
    }
    case 'echec': agir(description || 'Reprend après une erreur', true); break
    case 'projet':
      agir(description.charAt(0).toUpperCase() + description.slice(1))
      for (const v of e.vers?.length ? e.vers.slice(0, 12) : [null]) fait('projet', null, v, description)
  }

  s.sessions = Object.fromEntries(Object.entries(s.sessions).filter(([, x]) => t - x.t < 60 * MIN).slice(-10))
  s.agents = s.agents.filter((a) => t - a.t < (a.actif ? 60 : 10) * MIN).slice(-2000)
  s.delegues = s.delegues.filter((d) => t - d.t < 2 * MIN).slice(-200)
  s.fichiers = s.fichiers.filter((f) => t - f.t < 15 * MIN).slice(-30)
  s.faits = s.faits.slice(-40)
  s.jours = Object.fromEntries(Object.entries(s.jours).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-JOURS_GARDES))
  return s
}

/** Sans nouvelle depuis un moment, on n'affirme plus que le travail continue. */
export const agentActif = (a: Agent, t: number) => a.actif && t - a.t < 20 * MIN
export const claudeActif = (s: Suivi, t: number) =>
  Object.values(s.sessions).some((x) => x.actif && t - x.t < 10 * MIN) || (t - s.t < MIN && s.action !== 'A terminé sa réponse')

const Nul = z.string().max(400).nullable(), T = z.number(), Texte = z.string().max(400)
// Absents chez une personne restée sur une ancienne version.
const Recents = { geste: z.enum(['', ...gestes]).default(''), echec: z.boolean().default(false) }
const Forme = z.object({
  sessions: z.record(z.string().max(80), z.object({ actif: z.boolean(), t: T })), action: Texte, t: T, ...Recents,
  agents: z.array(z.object({ id: Texte, session: Texte, type: Texte, nom: Texte, parent: Nul, actif: z.boolean(), action: Texte, debut: T, t: T, ...Recents })).max(2000),
  delegues: z.array(z.object({ session: Texte, parent: Nul, type: Texte, nom: Texte, t: T })).max(500),
  fichiers: z.array(z.object({ chemin: Texte, par: Nul, t: T })).max(100),
  faits: z.array(z.object({ t: T, genre: z.enum(['delegue', 'fini', 'fichier', 'projet']), de: Nul, vers: Nul, texte: Texte })).max(100),
  // Absent chez une personne restée sur une ancienne version.
  jours: z.record(z.string().regex(/^\d{4}-\d\d-\d\d$/).refine((j) => { const d = new Date(`${j}T12:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(j) }), z.object(Object.fromEntries(compteurs.map((c) => [c, z.number().nonnegative().default(0)])) as Record<keyof Jour, z.ZodDefault<z.ZodNumber>>)).default({}),
})
/** Relit l'activité reçue d'un autre ordinateur, ou null si elle n'a pas la forme attendue. */
export function lireSuivi(texte: string): Suivi | null {
  try { return Forme.parse(JSON.parse(texte)) } catch { return null }
}

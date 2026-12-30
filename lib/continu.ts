import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { lire, memoire as coffre, rafraichir, type Contenu } from './coffre.ts'
import type { Personne } from './config.ts'
import { actives, fichiersLibres, gardeActive, informer, type Decision } from './garde.ts'
import { dire, tr } from './langue.ts'
import { aRelire, avisDe, estVerifiee } from './livraison.ts'
import { base, lireReglages } from './reglages.ts'
import { lireTableau } from './salon.ts'
import { dependances, noms, zoneInconnue, zonesCroisees, type Tache } from './taches.ts'
import { entourer } from './contenu.ts'

/** Pourquoi cette personne ne peut pas prendre cette tâche maintenant, ou les tâches en cours qui partagent sa zone. */
export function obstacle(t: Tache, taches: Tache[], c: Contenu, moi: string): { refus: string } | { refus: null; partagees: Tache[] } {
  if (t.etat !== 'a-faire') return { refus: tr('La tâche #{0} est {1}{2}.', t.numero, dire(noms[t.etat]), t.responsable ? ` (${t.responsable})` : '') }
  if (t.responsable && t.responsable.toLowerCase() !== moi.toLowerCase()) return { refus: tr('La tâche #{0} est confiée à {1}.', t.numero, t.responsable) }
  if (zoneInconnue(t.texte)) return { refus: tr('La zone n’est pas précisée. Complétez la ligne « Zone : » avec modifier_tache, puis réessayez.') }
  const avant = dependances(t.texte).filter((d) => taches.some((x) => x.numero === d && x.etat !== 'termine'))
  if (avant.length) return { refus: tr('À finir d\'abord : {0}.', avant.map((d) => `#${d}`).join(', ')) }
  const partagees = taches.filter((x) => actives([x]).size && zonesCroisees(x.texte, t.texte))
  // Le partage d'une zone n'est sûr que si les deux Claude passent par la file d'attente.
  const gene = partagees.find((x) => !gardeActive() || !c.occupations[x.numero])
  if (gene) return { refus: tr('#{0} « {1} » est en cours et {2}', gene.numero, gene.titre, zoneInconnue(gene.texte) ? tr('ne précise pas ses fichiers. Attendez sa fin.') : tr('touche aux mêmes fichiers.')) }
  return { refus: null, partagees }
}

/** Ce que les tâches finies laissent à celle-ci : celles dont elle dépend d'abord, puis celles qui touchent aux mêmes fichiers. */
export function relaisPour(t: Tache, taches: Tache[]) {
  const deps = dependances(t.texte), le = (x: Tache) => Date.parse(x.livraison!.le)
  return taches.filter((x) => x.numero !== t.numero && x.etat === 'termine' && x.livraison?.relais && (deps.includes(x.numero) || (!zoneInconnue(x.texte) && zonesCroisees(x.texte, t.texte))))
    .sort((a, b) => Number(deps.includes(b.numero)) - Number(deps.includes(a.numero)) || le(b) - le(a)).slice(0, 5)
}

// Ce qui a déjà été dit à Claude sur cet ordinateur. Gardé sur le disque : rien n'est répété, et rien n'est perdu pendant une absence.
type Dits = { projet: string; dits: string[] }
type Session = { faites: number; pret: boolean }
type Memoire = { etat?: Dits; signature: string; sessions: Map<string, Session>; etapes: number }
const g = globalThis as { __continu?: Memoire }
const memoire = (): Memoire => (g.__continu ??= { signature: '', sessions: new Map(), etapes: 0 })
const chemin = () => join(base(), 'nouvelles.json')
const empreinte = (t: string) => createHash('sha256').update(t).digest('hex').slice(0, 12)
const projetDe = (c: Contenu) => `${c.equipe.createur}|${c.equipe.nom}|${c.equipe.code}`
function ouvrir(projet: string): Dits | null {
  const m = memoire()
  if (m.etat?.projet === projet) return m.etat
  try {
    const v = JSON.parse(readFileSync(chemin(), 'utf8'))
    if (v.projet === projet && Array.isArray(v.dits)) return (m.etat = { projet, dits: v.dits.filter((x: unknown) => typeof x === 'string') })
  } catch { /* première fois, ou fichier abîmé */ }
  return null
}
function garder(projet: string, dits: string[]) {
  memoire().etat = { projet, dits: [...new Set(dits)].slice(-3000) }
  mkdirSync(base(), { recursive: true })
  writeFileSync(`${chemin()}.${process.pid}`, JSON.stringify(memoire().etat), { mode: 0o600 })
  renameSync(`${chemin()}.${process.pid}`, chemin())
}
/** Claude le sait déjà : il vient de le lire ou de l'écrire. */
export async function marquerDit(...cles: string[]) {
  const c = await lire(), projet = projetDe(c), e = ouvrir(projet) ?? { projet, dits: depart(c, await lireTableau()) }
  garder(projet, [...e.dits, ...cles])
}
export const cleMessage = (n: number, id: number) => `message|${n}|${id}`
export const cleDocument = (nom: string, texte: string) => `document|${nom}|${empreinte(texte.trim())}`

/** Tout ce que le Claude de cette personne devrait savoir, avec une clé pour ne le dire qu'une fois. Sans personne : tout le projet. */
function recenser(c: Contenu, l: Tache[], moi: string): { cle: string; texte: string }[] {
  const membres = c.equipe.membres.map((p) => p.login), tous = !moi
  const r: { cle: string; texte: string }[] = []
  for (const t of l) {
    const n = t.numero, mienne = tous || t.responsable === moi, avis = avisDe(t)
    if (mienne && (t.etat === 'en-cours' || t.etat === 'a-valider')) {
      for (const m of (c.echanges[n] ?? []).slice(-20)) r.push({ cle: cleMessage(n, m.id), texte: tr('Message de {0} sur la tâche #{1} :\n{2}', m.user?.login ?? '?', n, entourer(m.body.slice(0, 1500))) })
    }
    if (mienne && avis) r.push({ cle: `avis|${n}|${avis.sha}|${avis.avis}`, texte: avis.avis === 'favorable' ? tr('Le Claude de {0} a relu la tâche #{1} : rien à corriger. Une personne doit encore la valider.', avis.par, n)
      : tr('Le Claude de {0} a relu la tâche #{1} et demande des corrections. Vérifiez chaque point, corrigez, puis rappelez finir_tache :\n{2}', avis.par, n, entourer(avis.resume)) })
    if (mienne && t.etat === 'a-valider' && t.pull && !estVerifiee(t)) r.push({ cle: `preuve|${n}|${t.pull.head.sha}`, texte: tr('La tâche #{0} est proposée sans preuve de vérification pour sa dernière version. Lancez la vérification, puis appelez finir_tache.', n) })
    if (t.etat === 'termine' && t.livraison && (tous || t.livraison.par === moi)) r.push({ cle: `validee|${n}`, texte: tr('La tâche #{0} est validée et terminée.', n) })
    if (mienne && t.responsable && t.etat === 'a-faire' && !obstacle(t, l, c, t.responsable).refus) r.push({ cle: `prete|${n}`, texte: tr('La tâche #{0} « {1} » est prête pour vous. Finissez d’abord ce que vous faites.', n, t.titre) })
    if (tous ? t.etat === 'a-valider' && !!t.pull : aRelire(t, moi, membres)) r.push({ cle: `relire|${n}|${t.pull!.head.sha}`, texte: tr('La tâche #{0} de {1} attend votre relecture. Quand votre travail en cours est fini, lisez-la avec lire_tache, puis utilisez relire_tache.', n, t.pull!.user.login) })
  }
  for (const d of c.documents) r.push({ cle: cleDocument(d.nom, d.texte), texte: tr('Le document {0} a changé. Relisez-le avec lire_documents s’il concerne votre travail.', JSON.stringify(d.nom)) })
  return r
}

/** La première fois, l'état du projet suffit : seul ce qui attend un geste de Claude reste à dire. */
const depart = (c: Contenu, l: Tache[]) => recenser(c, l, '').map((x) => x.cle).filter((k) => !/^(relire|preuve)\||\|corriger$/.test(k))

/** Dit une seule fois à Claude ce qui a changé pour lui, pendant qu'il travaille. */
export async function nouvelles(moi: Personne, evenement: 'UserPromptSubmit' | 'PostToolUse'): Promise<Decision> {
  const c = await lire(), l = await lireTableau(), m = memoire(), projet = projetDe(c)
  const lignes = fichiersLibres(moi, c, l)
  // Appelé après chaque action : sans changement, il n'y a rien à recalculer.
  const signature = `${projet}|${coffre().version}|${l.map((t) => t.pull?.head.sha ?? '').join()}|${Math.floor(Date.now() / 60_000)}|${gardeActive()}`
  if (signature !== m.signature) {
    m.signature = signature
    if (!ouvrir(projet)) garder(projet, depart(c, l))
    const e = ouvrir(projet)!, dits = new Set(e.dits), neuves = recenser(c, l, moi.login).filter((x) => !dits.has(x.cle)), dites = neuves.slice(0, 8)
    if (dites.length) { garder(projet, [...e.dits, ...dites.map((x) => x.cle)]); lignes.push(...dites.map((x) => x.texte)) }
    if (neuves.length > dites.length) m.signature = ''
  }
  return lignes.length ? informer(evenement, tr('Du nouveau dans le projet :\n{0}', lignes.map((x) => `- ${x}`).join('\n'))) : {}
}

const session = (id: string) => {
  const { sessions } = memoire(), s = sessions.get(id) ?? { faites: 0, pret: false }
  sessions.delete(id)
  if (sessions.size >= 200) sessions.delete(sessions.keys().next().value!)
  sessions.set(id, s)
  return s
}
/** Une tâche vient d'être rendue ou relue pour de vrai. Le déclencheur dira par quelle session. */
export const signalerEtape = () => { memoire().etapes = Date.now() }
export function etape(id: string) {
  const m = memoire()
  if (id && Date.now() - m.etapes < 60_000) { m.etapes = 0; session(id).pret = true }
}
/** La personne a repris la main : le compte du mode continu repart de zéro. */
export const nouvelleDemande = (id: string) => { if (id) Object.assign(session(id), { faites: 0, pret: false }) }

/** Ce que cette personne peut faire de plus utile maintenant : corriger, relire, puis prendre une tâche. */
export function prochaine(c: Contenu, l: Tache[], moi: string): { texte: string; cle: string } | null {
  const corriger = l.find((t) => t.responsable === moi && avisDe(t)?.avis === 'corriger')
  if (corriger) return { cle: `avis|${corriger.numero}|${corriger.pull!.head.sha}|corriger`, texte: tr('corrigez la tâche #{0} : lire_tache donne les corrections demandées. Vérifiez chaque point, puis rappelez finir_tache.', corriger.numero) }
  const relire = l.find((t) => aRelire(t, moi, c.equipe.membres.map((p) => p.login)))
  if (relire) return { cle: `relire|${relire.numero}|${relire.pull!.head.sha}`, texte: tr('relisez la tâche #{0} de {1} avec lire_tache, puis relire_tache.', relire.numero, relire.pull!.user.login) }
  const prendre = l.filter((t) => !obstacle(t, l, c, moi).refus).sort((a, b) => Number(!!b.responsable) - Number(!!a.responsable) || a.numero - b.numero)[0]
  return prendre ? { cle: `prete|${prendre.numero}`, texte: tr('prenez la tâche #{0} avec prendre_tache et faites-la jusqu’à finir_tache.', prendre.numero) } : null
}
/** À la fin d'une réponse : enchaîne sur la suite si la personne l'a autorisé, seulement après une tâche finie dans cette session. */
export async function enchainer(moi: Personne, id: string, fond: string): Promise<Decision> {
  const max = lireReglages().continu ?? 0, s = id ? session(id) : null
  if (!max || !s?.pret || s.faites >= max || /[{\w]/.test(fond.startsWith('${') ? '' : fond)) return {}
  s.pret = false
  await rafraichir()
  const suite = prochaine(await lire(), await lireTableau(true), moi.login)
  if (!suite) return {}
  s.faites++
  await marquerDit(suite.cle)
  return { decision: 'block', reason: tr('Mode continu, activé par {0} sur le site ({1} sur {2}). S’il n’y a rien d’autre à finir ici, {3} Si une décision revient à une personne, posez-la avec commenter_tache et arrêtez-vous.', moi.login, s.faites, max, suite.texte) }
}

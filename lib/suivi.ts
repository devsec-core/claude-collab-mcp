import { appliquer, lireSuivi, vide, type Evenement, type Suivi } from './activite.ts'
import { git, gitOk } from './commandes.ts'
import { memoire } from './coffre.ts'
import type { Personne } from './config.ts'
import { dossierCoffre, lireReglages } from './reglages.ts'
import type { Equipe } from './format.ts'

// Mon activité s'affiche tout de suite chez moi. Elle part aux autres par petits groupes, sur une
// référence Git à mon nom, remplacée à chaque fois : elle ne grossit pas l'historique du projet.
// Dans un projet à une seule personne, la référence reste sur l'ordinateur : elle garde les statistiques.
const ECART = 10_000, ECART_URGENT = 4000, ECART_SEUL = 60_000
const partage = () => !!lireReglages().projet?.depot
type Mien = { suivi?: Suivi; ouverture?: Promise<Suivi>; derniere: number; minuterie?: NodeJS.Timeout; prevue: number; lus: Map<string, Suivi | null>; attente: [number, Evenement][] }
const g = globalThis as { __suivi?: Mien }
const mien = (): Mien => (g.__suivi ??= { derniere: 0, prevue: Infinity, lus: new Map(), attente: [] })
const ref = (id: number) => `refs/activite/${id}`

async function relire(id: number) {
  const r = await git(dossierCoffre(), ['show', `${ref(id)}:suivi.json`])
  return r.code || r.out.length > 1e6 ? null : lireSuivi(r.out)
}
async function charger(id: number) {
  const m = mien()
  m.ouverture ??= relire(id).then((s) => s ?? vide(), () => vide())
  const depart = await m.ouverture
  m.suivi ??= depart
  for (const [t, e] of m.attente.splice(0)) m.suivi = appliquer(m.suivi, e, t)
  return m.suivi
}

/** Note un événement sans faire attendre Claude. */
export function noter(moi: Personne, e: Evenement) {
  const m = mien(), t = Date.now()
  memoire().usage = t
  m.attente.push([t, e])
  void charger(moi.id).catch(() => {})
  if (!lireReglages().projet) return
  const quand = Math.max(t, m.derniere + (!partage() ? ECART_SEUL : ['outil', 'echec', 'debut'].includes(e.evenement) ? ECART : ECART_URGENT))
  if (m.minuterie && m.prevue <= quand) return
  clearTimeout(m.minuterie)
  m.prevue = quand
  m.minuterie = setTimeout(() => void envoyer(moi), quand - t)
}
async function envoyer(moi: Personne) {
  const m = mien(), d = dossierCoffre()
  m.minuterie = undefined
  m.prevue = Infinity
  m.derniere = Date.now()
  try {
    const blob = (await gitOk(d, ['hash-object', '-w', '--stdin'], JSON.stringify(await charger(moi.id)))).trim()
    const arbre = (await gitOk(d, ['mktree'], `100644 blob ${blob}\tsuivi.json\n`)).trim()
    const c = (await gitOk(d, ['-c', `user.name=${moi.login}`, '-c', `user.email=${moi.id}+${moi.login}@users.noreply.github.com`, 'commit-tree', arbre, '-m', 'Activité'])).trim()
    await gitOk(d, ['update-ref', ref(moi.id), c])
    if (partage()) await gitOk(d, ['push', '--quiet', '--force', 'origin', `${c}:${ref(moi.id)}`])
  } catch { m.derniere = Date.now() + 30_000 } // réseau coupé : le prochain événement renverra tout
  m.derniere = Math.max(m.derniere, Date.now())
}
export const oublierSuivi = () => { clearTimeout(g.__suivi?.minuterie); g.__suivi = undefined }

export async function lireSuivis(moi: Personne, equipe: Equipe) {
  const suivis: Record<string, Suivi> = {}, m = mien()
  const refs = new Map((await git(dossierCoffre(), ['for-each-ref', '--format=%(refname) %(objectname)', 'refs/activite'])).out.split('\n').map((l) => l.split(' ') as [string, string]))
  await Promise.all(equipe.membres.map(async (p) => {
    if (p.id === moi.id) { const s = await charger(p.id); if (s.t) suivis[p.login] = s; return }
    const sha = refs.get(ref(p.id))
    if (!sha) return
    const cle = `${p.id}:${sha}`
    if (!m.lus.has(cle)) { for (const c of m.lus.keys()) if (c.startsWith(`${p.id}:`)) m.lus.delete(c); m.lus.set(cle, await relire(p.id)) }
    const s = m.lus.get(cle)
    if (s) suivis[p.login] = s
  }))
  return suivis
}

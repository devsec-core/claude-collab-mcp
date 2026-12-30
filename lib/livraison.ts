import { createHash } from 'node:crypto'
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { ecrire, lire, Refus } from './coffre.ts'
import { gitIci } from './commandes.ts'
import type { Personne } from './config.ts'
import { lireBranche, lirePulls, ouvrirPull } from './depot.ts'
import type { Livraison, Relecture } from './format.ts'
import { tr } from './langue.ts'
import { pullDe, versTaches, type Tache } from './taches.ts'

// La fin d'une tâche : ce qui a été vérifié, le résumé pour la suite, et l'avis d'un autre Claude.
export const cheminLivraison = (n: number) => `taches/${n}/livraison.json`
const cheminRelecture = (n: number) => `taches/${n}/relecture.json`
const texte = (v: unknown) => `${JSON.stringify(v, null, 1)}\n`

/** La vérification porte bien sur le travail proposé aujourd'hui. */
export const estVerifiee = (t: Tache) => !!t.livraison && (t.pull ? t.livraison.sha === t.pull.head.sha : t.livraison.sha === null)
/** L'avis d'un autre Claude, s'il porte sur le travail proposé aujourd'hui. */
export const avisDe = (t: Tache) => (t.pull && t.relecture?.sha === t.pull.head.sha ? t.relecture : undefined)
const RELAIS = 30 * 60_000
/** Un seul Claude est désigné pour relire. Sans nouvelles après une demi-heure, les autres peuvent le faire. */
export function aRelire(t: Tache, moi: string, membres: string[]) {
  if (t.etat !== 'a-valider' || !t.pull || avisDe(t) || !estVerifiee(t) || t.pull.user.login === moi) return false
  const autres = membres.filter((m) => m !== t.pull!.user.login)
  return autres[t.numero % autres.length] === moi || Date.now() - Date.parse(t.livraison!.le) > RELAIS
}

// Les commandes qui ont vraiment réussi, vues par les déclencheurs. Seule leur empreinte est gardée, en mémoire.
type Preuve = { t: number; racine: string; fichiers: Set<string> | null }
const g = globalThis as { __preuves?: { vue: number; l: Map<string, Preuve> } }
const preuves = () => (g.__preuves ??= { vue: 0, l: new Map() })
export const signalerPreuves = () => { preuves().vue = Date.now() }
export const preuvesActives = () => Date.now() - preuves().vue < 12 * 3600_000
const cle = (n: number, commande: string) => `${n}|${createHash('sha256').update(commande.replace(/\s+/g, ' ').trim()).digest('hex')}`
/** Vrai si la réussite affichée est bien celle de toute la commande : « tests | tail » réussit même quand les tests échouent. */
export const estFranche = (commande: string) =>
  !/[|;&\n]/.test(commande.trim().replace(/'[^']*'|"[^"]*"/g, '').replaceAll('&&', '').replace(/\d?>&\d?|&>/g, ''))
export function noterPreuve(n: number, commande: string, racine: string, fichiers: Set<string> | null) {
  const { l } = preuves(), k = cle(n, commande)
  l.delete(k)
  if (l.size >= 500) l.delete(l.keys().next().value!)
  l.set(k, { t: Date.now(), racine, fichiers })
}
/** Le travail exact que cette commande a vérifié. Refuse si quelque chose a changé depuis. */
async function verifierPreuve(n: number, commande: string, principale: string): Promise<string | null> {
  if (!estFranche(commande)) throw new Refus(tr('Lancez la vérification seule, sans « | », « ; » ni « & » : sinon, un échec peut passer inaperçu.'))
  const p = preuves().l.get(cle(n, commande))
  if (!p) throw new Refus(tr('Aucune trace de cette commande réussie pour cette tâche. Lancez-la dans le dossier du projet, sur la branche de la tâche, puis redonnez exactement le même texte.'))
  if (!p.fichiers) return null
  const lister = async (...args: string[]) => (await gitIci(p.racine, args)).out.split('\0').filter(Boolean)
  const [tete, etat, livres] = await Promise.all([gitIci(p.racine, ['rev-parse', 'HEAD']), lister('status', '--porcelain', '-z', '--untracked-files=all', '--no-renames'), lister('diff', '--name-only', '--no-renames', '-z', `origin/${principale}...HEAD`)])
  if (etat.length) throw new Refus(tr('Des fichiers ne sont pas enregistrés dans Git : {0}. Enregistrez-les ou retirez-les.', etat.slice(0, 5).map((x) => x.slice(3)).join(', ')))
  const change = livres.find((f) => { try { return !p.fichiers!.has(f) || statSync(join(p.racine, f)).mtimeMs > p.t + 50 } catch { return !p.fichiers!.has(f) } })
  if (change) throw new Refus(tr('{0} a changé depuis la vérification. Relancez-la, puis réessayez.', change))
  return tete.out.trim()
}

export type Fin = { titre?: string; description?: string; commande?: string; constat?: string; relais: string }
/** Rend une tâche finie : contrôle la preuve, propose le travail à la relecture et garde le résumé pour la suite. */
export async function finir(moi: Personne, n: number, fin: Fin): Promise<{ t: Tache; pull: string | null }> {
  const c = await lire(), { code, branche } = c.equipe
  const trouver = async (neuf: boolean) => versTaches(c.taches, await lirePulls(code, neuf), code, branche).find((x) => x.numero === n)
  const t = await trouver(!!code), commande = fin.commande?.trim() || null, constat = fin.constat?.trim() ?? ''
  if (!t || (t.etat !== 'en-cours' && t.etat !== 'a-valider') || t.responsable !== moi.login) throw new Refus(tr('Vous n’avez pas réservé cette tâche.'))
  if (!commande && !constat) throw new Refus(tr('Donnez la commande de vérification, ou ce que vous avez constaté si aucune commande ne peut le prouver.'))
  if (commande && !preuvesActives()) throw new Refus(tr('Cette session ne peut pas confirmer une commande. Proposez à {0} de rebrancher son Claude depuis la page « Mon Claude », ou décrivez ce que vous avez constaté dans constat.', moi.login))
  const vu = commande ? await verifierPreuve(n, commande, branche) : null
  let pull = t.pull, sha: string | null = null
  if (code) {
    sha = await lireBranche(code, `tache/${n}`)
    if (!sha) throw new Refus(tr('La branche tache/{0} n’est pas sur GitHub. Poussez-la d’abord.', n))
    if (vu && vu !== sha) throw new Refus(tr('GitHub n’a pas encore le travail vérifié. Poussez la branche tache/{0}, puis réessayez.', n))
    if (pull?.draft) throw new Refus(tr('La pull request de cette tâche est un brouillon. Rendez-la prête à relire, puis réessayez.'))
    if (!pull) {
      if (!fin.titre?.trim() || !fin.description?.trim()) throw new Refus(tr('Donnez le titre et la description de la pull request. Ils ne parlent que du produit.'))
      pull = await ouvrirPull(code, branche, `tache/${n}`, fin.titre.trim(), fin.description.trim())
    }
  }
  const livraison: Livraison = { par: moi.login, le: new Date().toISOString(), sha, commande: commande?.slice(0, 500) ?? null, constat: constat.slice(0, 3000), relais: fin.relais.trim().slice(0, 3000) }
  await ecrire(`Livre la tâche ${n}`, (c) => {
    const f = c.taches.find((x) => x.numero === n)
    if (!f || f.etat !== 'ouverte') throw new Refus(tr('La tâche #{0} n’est plus en cours. Prenez une tâche avant de modifier des fichiers.', n))
    return { valeur: null, fichiers: { [cheminLivraison(n)]: texte(livraison) } }
  })
  return { t, pull: pull?.html_url ?? null }
}

/** L'avis du Claude d'une autre personne. `version` : le travail qu'il a lu. */
export async function relire(moi: Personne, n: number, r: { version: string; avis: Relecture['avis']; resume: string }) {
  const { equipe } = await lire(), pulls = await lirePulls(equipe.code, true)
  const p = equipe.code ? pullDe(n, pulls, equipe.code, equipe.branche) : null
  if (!p || p.draft) throw new Refus(tr('Cette tâche n\'a plus de travail à valider.'))
  if (p.user.id === moi.id) throw new Refus(tr('C’est votre propre travail : le Claude d’une autre personne doit le relire.'))
  if (!p.head.sha.startsWith(r.version.toLowerCase())) throw new Refus(tr('Le travail a changé depuis votre lecture. Relisez la version {0}.', p.head.sha.slice(0, 12)))
  return ecrire(`Relit la tâche ${n} : ${r.avis === 'favorable' ? 'favorable' : 'à corriger'}`, (c) => {
    const t = c.taches.find((x) => x.numero === n), deja = c.relectures[n]
    if (!t) throw new Refus(tr('La tâche #{0} n\'existe pas.', n))
    if (deja?.sha === p.head.sha && deja.par !== moi.login) throw new Refus(tr('Le Claude de {0} a déjà relu cette version.', deja.par))
    return { valeur: t, fichiers: { [cheminRelecture(n)]: texte({ par: moi.login, le: new Date().toISOString(), sha: p.head.sha, avis: r.avis, resume: r.resume.trim().slice(0, 5000) } satisfies Relecture) } }
  })
}

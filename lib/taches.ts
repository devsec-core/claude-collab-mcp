import { file, tenuPar, type Occupations } from './file.ts'
import type { Livraison, Relecture } from './format.ts'
import { tr } from './langue.ts'

/** Une tâche telle qu'elle est écrite dans le coffre. `pris` : la personne dont le Claude l'a réservée. */
export type Fiche = {
  numero: number; titre: string; texte: string; responsable: string | null; pris: string | null
  etat: 'ouverte' | 'finie' | 'abandonnee'; question: boolean
  objectif: string | null
}
export type Pull = {
  number: number; title: string; body: string | null; html_url: string; draft: boolean
  user: { id: number; login: string }
  head: { ref: string; sha: string; repo: { full_name: string } | null }
  base: { ref: string }
}
export type Etat = 'a-faire' | 'en-cours' | 'a-valider' | 'termine'
export type Tache = {
  numero: number; titre: string; texte: string; etat: Etat
  responsable: string | null; question: boolean; pull: Pull | null; objectif: string | null
  /** Fichiers réservés par cette tâche, et combien d'autres tâches les attendent. */
  tient?: { fichier: string; file: number }[]
  /** Fichiers qu'elle attend. `par` : la tâche qui les utilise, ou null si son tour est venu. */
  attend?: { fichier: string; par: number | null; rang: number }[]
  livraison?: Livraison; relecture?: Relecture
}
export const noms = { 'a-faire': 'à faire', 'en-cours': 'en cours', 'a-valider': 'à valider', termine: 'terminée' }

/** La demande de validation d'une tâche : même dépôt, branche tache/N, vers la branche principale. */
export function pullDe(numero: number, pulls: Pull[], repo: string, branche = 'main') {
  return pulls.find((p) => p.head.ref === `tache/${numero}` && p.base.ref === branche &&
    p.head.repo?.full_name.toLowerCase() === repo.toLowerCase()) ?? null
}

export function versTaches(fiches: Fiche[], pulls: Pull[], repo: string | null, branche = 'main'): Tache[] {
  return fiches.filter((f) => f.etat !== 'abandonnee').map((f) => {
    const pull = repo ? pullDe(f.numero, pulls, repo, branche) : null
    const etat: Etat = f.etat === 'finie' ? 'termine' : pull && !pull.draft ? 'a-valider' : pull || f.pris ? 'en-cours' : 'a-faire'
    return { numero: f.numero, titre: f.titre, texte: f.texte, etat, pull, objectif: f.objectif, responsable: f.pris ?? f.responsable, question: f.etat === 'ouverte' && f.question }
  })
}

/** Ajoute à chaque tâche en cours les fichiers qu'elle tient et ceux qu'elle attend. */
export function avecFichiers(taches: Tache[], o: Occupations): Tache[] {
  const actives = new Set(taches.filter((t) => t.etat === 'en-cours' || t.etat === 'a-valider').map((t) => t.numero))
  return taches.map((t) => {
    const x = actives.has(t.numero) ? o[t.numero] : undefined
    if (!x) return t
    const tient = x.tient.filter((y) => tenuPar(o, actives, y.f) === t.numero).map((y) => ({ fichier: y.f, file: file(o, actives, y.f).length }))
    const attend = x.attend.map((y) => { const l = file(o, actives, y.f), rang = l.indexOf(t.numero) + 1; return { fichier: y.f, rang, par: tenuPar(o, actives, y.f) ?? (rang > 1 ? l[0] : null) } })
    return { ...t, ...(tient.length && { tient }), ...(attend.length && { attend }) }
  })
}

/** Ajoute à chaque tâche sa preuve de vérification et l'avis d'un autre Claude. */
export const avecLivraisons = (taches: Tache[], c: { livraisons: Record<number, Livraison>; relectures: Record<number, Relecture> }): Tache[] =>
  taches.map((t) => { const livraison = c.livraisons[t.numero], relecture = c.relectures[t.numero]; return livraison || relecture ? { ...t, ...(livraison && { livraison }), ...(relecture && { relecture }) } : t })
/** Un travail rendu dans un projet sans dépôt de code : une personne doit le regarder. */
export const estRendue = (t: Tache) => t.etat === 'en-cours' && t.livraison?.sha === null

/** Avancement de chaque objectif, d'après ses tâches. Les objectifs atteints viennent en dernier. */
export function avancements(taches: Tache[]) {
  const l = new Map<string, { nom: string; finies: number; total: number }>()
  for (const t of taches) if (t.objectif) {
    const o = l.get(t.objectif) ?? { nom: t.objectif, finies: 0, total: 0 }
    l.set(t.objectif, { ...o, total: o.total + 1, finies: o.finies + (t.etat === 'termine' ? 1 : 0) })
  }
  return [...l.values()].sort((a, b) => Number(a.finies === a.total) - Number(b.finies === b.total) || a.nom.localeCompare(b.nom, 'fr'))
}

/** Une question sans réponse, ou le travail de quelqu'un d'autre à relire. */
export const attendUneDecision = (t: Tache, id: number, seul = false) =>
  t.question || estRendue(t) || (t.etat === 'a-valider' && (seul || t.pull?.user.id !== id))

/** Raison pour laquelle cette personne ne peut pas valider, ou null si elle le peut. */
export function refusValidation(p: Pull | null, idPersonne: number, shaVu: string, seul = false): string | null {
  if (!p) return tr('Cette tâche n\'a plus de travail à valider.')
  if (p.draft) return tr('Ce travail est encore un brouillon.')
  if (p.user.id === idPersonne && !seul) return tr('C\'est votre propre travail : une autre personne doit le valider.')
  if (p.head.sha !== shaVu) return tr('Le travail a changé depuis que vous avez ouvert cette page. Relisez-le avant de valider.')
  return null
}

export function lireNumero(v: unknown): number | null {
  return typeof v === 'string' && /^[1-9]\d{0,8}$/.test(v) ? Number(v) : null
}

/** Texte d'une tâche, au format attendu par les Claude. */
export function ecrireDirective(d: { resultat: string; zone: string; depend: string; verification: string; consignes: string }) {
  const ou = (v: string) => v || 'à préciser par Claude'
  return [
    `Résultat : ${d.resultat}`, `Zone : ${ou(d.zone)}`, `Dépend de : ${ou(d.depend)}`,
    `Vérification : ${ou(d.verification)}`, ...(d.consignes ? [`Consignes : ${d.consignes}`] : []),
  ].join('\n\n')
}

const RUBRIQUE = /^(Résultat|Zone|Dépend de|Vérification|Consignes)\s*:\s*/
/** Les rubriques d'une directive, ou null si le texte a été écrit librement. */
export function rubriques(texte: string) {
  const l: { nom: string; valeur: string }[] = []
  for (const ligne of texte.trim().split('\n')) {
    const m = RUBRIQUE.exec(ligne)
    if (m) l.push({ nom: m[1], valeur: ligne.slice(m[0].length) })
    else if (!l.length) return null
    else l.at(-1)!.valeur += `\n${ligne}`
  }
  return l.map((r) => ({ ...r, valeur: r.valeur.trim() })).filter((r) => r.valeur)
}

const chemins = (texte: string) =>
  (/^Zone\s*:\s*(.+)$/m.exec(texte)?.[1] ?? '').split(/[,;\s]+/).map((c) => c.replace(/^\.?\//, '').replace(/\/?\*.*$/, '').replace(/\/$/, '')).filter((c) => /[./\w]/.test(c)).slice(0, 200)

/** Vrai si la zone n'est pas encore écrite. */
export const zoneInconnue = (texte: string) => !chemins(texte).length || /^Zone\s*:.*à préciser/m.test(texte)

/** Vrai si deux tâches risquent de modifier les mêmes fichiers. */
export function zonesCroisees(a: string, b: string) {
  if (zoneInconnue(a) || zoneInconnue(b)) return true
  return chemins(a).some((x) => chemins(b).some((y) => x === y || x.startsWith(`${y}/`) || y.startsWith(`${x}/`)))
}
export const dependances = (texte: string) =>
  [...(/^Dépend de\s*:\s*(.+)$/m.exec(texte)?.[1] ?? '').matchAll(/#(\d+)/g)].map((m) => Number(m[1])).slice(0, 100)

import { anglais } from './anglais.ts'

/** Le français du code sert de clé : un texte sans traduction est refusé à la compilation. */
export type Cle = keyof typeof anglais
export type Langue = 'fr' | 'en'
export const langues: [Langue, string][] = [['fr', 'Français'], ['en', 'English']]

const g = globalThis as { __langue?: Langue }
/** Un ordinateur a une seule langue : le site la garde ici, et la page la lit dans sa balise html. */
export const langue = (): Langue => (typeof document === 'undefined' ? g.__langue ?? 'fr' : document.documentElement.lang === 'en' ? 'en' : 'fr')
export const parler = (l: Langue | undefined) => { g.__langue = l === 'en' ? 'en' : 'fr' }
/** Langue de l'ordinateur, pour une première installation. */
export const langueSysteme = (): Langue => ((process.env.COLLAB_LANGUE || Intl.DateTimeFormat().resolvedOptions().locale).startsWith('fr') ? 'fr' : 'en')

const remplir = (t: string, v: (string | number)[]) => (v.length ? t.replace(/\{(\d)\}/g, (_, i) => String(v[Number(i)] ?? '')) : t)
export const tr = (fr: Cle, ...v: (string | number)[]) => remplir(langue() === 'en' ? anglais[fr] : fr, v)
/** Pour un texte connu seulement à l'exécution. */
export const dire = (fr: string) => (langue() === 'en' && Object.hasOwn(anglais, fr) ? anglais[fr as Cle] : fr)

const local = () => (langue() === 'en' ? 'en-US' : 'fr-FR')
export function dates(o: Intl.DateTimeFormatOptions) {
  const faits = new Map<string, Intl.DateTimeFormat>()
  return { format: (d: Date | number) => { const l = local(); if (!faits.has(l)) faits.set(l, new Intl.DateTimeFormat(l, o)); return faits.get(l)!.format(d) } }
}
const ECARTS: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86_400_000], ['hour', 3_600_000], ['minute', 60_000]]
/** « il y a 3 minutes ». Rien en dessous d'une minute. */
export function ilYa(t: number) {
  const e = Date.now() - t, u = ECARTS.find(([, d]) => e >= d)
  return u ? new Intl.RelativeTimeFormat(local(), { numeric: 'always' }).format(-Math.floor(e / u[1]), u[0]) : null
}
export const nombres = { format: (n: number) => n.toLocaleString(local()) }

// Le dossier partagé garde toujours la même écriture, car deux personnes d'une équipe peuvent avoir choisi
// deux langues. Ce qui vient de lui est traduit ici, au moment de l'afficher.
const ACTIVITE: [RegExp, string][] = [
  [/^Claude de (.+)$/, '$1’s Claude'], [/^Le projet$/, 'The project'],
  [/^lance un agent : /, 'starts an agent: '], [/^a reçu le travail de l’agent : /, 'got the work from the agent: '],
  [/^Lit la demande$/, 'Reading the request'], [/^A terminé sa réponse$/, 'Finished its reply'], [/^Travail rendu$/, 'Work handed in'],
  [/^Confie un travail : /, 'Hands off work: '], [/^Modifie un fichier$/, 'Editing a file'], [/^Lit un fichier$/, 'Reading a file'],
  [/^Modifie (?=\S+$)/, 'Editing '], [/^modifie (?=\S+$)/, 'edits '], [/^Lit (?=\S+$)/, 'Reading '],
  [/^Cherche dans le code$/, 'Searching the code'], [/^Cherche sur le web$/, 'Searching the web'], [/^Lance une commande$/, 'Running a command'],
  [/^Reprend après une erreur$/, 'Recovering from an error'], [/^Aucune activité reçue$/, 'No activity received'],
  [/^Travaille$/, 'Working'], [/^En pause$/, 'Paused'], [/^Démarre$/, 'Starting'], [/^Arrêté$/, 'Stopped'],
  [/^écrit le document : /i, 'writes the document: '], [/^écrit dans la discussion$/i, 'writes in the discussion'],
  [/^crée (\d+) tâches$/i, 'creates $1 tasks'], [/^crée une tâche$/i, 'creates a task'],
  [/^prend la tâche : /i, 'takes the task: '], [/^rend la tâche : /i, 'gives back the task: '], [/^range la tâche : /i, 'files the task: '],
  [/^précise la tâche : /i, 'details the task: '], [/^pose une question sur la tâche : /i, 'asks a question on the task: '], [/^écrit sur la tâche : /i, 'writes on the task: '],
  [/^À faire(?=$|, )/, 'To do'], [/^En cours(?=$|, )/, 'In progress'], [/^À valider(?=$|, )/, 'To review'], [/^Terminée(?=$|, )/, 'Done'],
]
export function direActivite(texte: string): string {
  if (langue() !== 'en') return texte
  const age = /^(.*), sans nouvelle depuis (\d+) min$/s.exec(texte)
  if (age) return `${direActivite(age[1])}, no news for ${age[2]} min`
  for (const [forme, en] of ACTIVITE) if (forme.test(texte)) {
    const t = texte.replace(forme, en)
    return !texte.startsWith('Claude de ') && /^\p{Lu}/u.test(texte) ? t[0].toUpperCase() + t.slice(1) : t
  }
  return texte
}

const RUBRIQUES = [['Résultat', 'Result'], ['Zone', 'Area'], ['Dépend de', 'Depends on'], ['Vérification', 'Check'], ['Consignes', 'Instructions']] as const
export const direRubrique = (nom: string) => (langue() === 'en' ? RUBRIQUES.find(([fr]) => fr === nom)?.[1] ?? nom : nom)
const FIN = '(?:à préciser par Claude|rien)'
export const direValeur = (v: string) => (langue() !== 'en' ? v : v === 'à préciser par Claude' ? 'to be detailed by Claude' : v === 'rien' ? 'nothing' : v)
/** Fiche d'une tâche, dans la langue de la personne. */
export const versLangue = (texte: string) => (langue() !== 'en' ? texte : RUBRIQUES.reduce((t, [fr, en]) =>
  t.replace(new RegExp(`^${fr}\\s*:[ \\t]*(${FIN}(?=\\s*$))?`, 'gm'), (_, v?: string) => `${en}: ${v ? direValeur(v) : ''}`), texte))
/** L'inverse : une fiche écrite en anglais retrouve les rubriques que tous les ordinateurs savent lire. */
export const versFiche = (texte: string) => RUBRIQUES.reduce((t, [fr, en]) => t.replace(new RegExp(`^${en}[ \\t]*:[ \\t]*(to be detailed by Claude(?=\\s*$)|nothing(?=\\s*$))?`, 'gm'),
  (_, v?: string) => `${fr} : ${v ? (v === 'nothing' ? 'rien' : 'à préciser par Claude') : ''}`), texte)

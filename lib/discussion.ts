import { z } from 'zod'
import type { Personne } from './config.ts'
import { tr } from './langue.ts'

/** Refait à chaque branchement : les explications suivent la langue choisie. */
export const formeReponse = () => z.object({
  message: z.string().describe(tr('La réponse, en texte simple sans Markdown.')),
  question: z.object({
    texte: z.string(),
    choix: z.array(z.string()).describe(tr('De 2 à 4 réponses courtes, ou vide si la question est ouverte.')),
  }).nullable().describe(tr('La seule question à poser maintenant, ou null.')),
  directives: z.array(z.object({
    titre: z.string(),
    resultat: z.string().describe(tr("Ce que l'on pourra voir ou vérifier à la fin.")),
    zone: z.string().describe(tr('Dossiers et fichiers que la tâche peut modifier.')),
    verification: z.string(),
    consignes: z.string(),
    responsable: z.string().describe(tr('Pseudo GitHub exact.')),
    objectif: z.string().max(80).optional().describe(tr('But commun à plusieurs tâches, en quelques mots. Reprenez le nom exact d’un objectif existant.')),
    apresDirectives: z.array(z.number().int()).describe(tr('Positions, à partir de 1, de directives précédentes de cette liste à finir avant.')),
    apresTaches: z.array(z.number().int()).describe(tr('Numéros de tâches existantes à finir avant.')),
  })).describe(tr('Tâches à soumettre à leur accord. Vide tant que le besoin n’est pas clair.')),
})
export const Reponse = formeReponse()
export type Reponse = z.infer<typeof Reponse>
export type Directive = Reponse['directives'][number]

const Accord = z.object({
  proposition: z.number().int(), etat: z.literal('fait'),
  taches: z.array(z.object({ numero: z.number().int(), titre: z.string() })),
})
export type Accord = z.infer<typeof Accord>

export type Commentaire = { id: number; body: string; created_at: string; user: { id: number; login: string } | null }
type Base = { id: number; date: string; auteur: string }
export type Message =
  | Base & { genre: 'humain'; texte: string; question?: number }
  | Base & { genre: 'gerant'; reponse: Reponse }
  | Base & { genre: 'accord'; accord: Accord }

const MARQUE = /<!-- collab:(gerant|accord|reponse):([A-Za-z0-9_-]+) -->\s*$/
const cacher = (genre: string, v: unknown) => `<!-- collab:${genre}:${Buffer.from(JSON.stringify(v)).toString('base64url')} -->`

/** Texte lisible dans le dossier, suivi des données exactes pour le site. */
export function ecrireReponse(r: Reponse) {
  return [
    r.message,
    r.question && [r.question.texte, ...r.question.choix.map((c) => `- ${c}`)].join('\n'),
    r.directives.length && [tr('Tâches proposées :'), ...r.directives.map((d, i) => `${i + 1}. ${d.titre} (${d.responsable})`)].join('\n'),
    cacher('gerant', r),
  ].filter(Boolean).join('\n\n')
}
export function ecrireAccord(a: Accord) {
  const texte = tr('Tâches créées : {0}', a.taches.map((t) => `#${t.numero}`).join(', '))
  return `${texte}\n\n${cacher('accord', a)}`
}
/** Réponse d'une personne à une question précise : le lien reste, même si d'autres messages arrivent entre-temps. */
export const ecrireChoix = (texte: string, question: number) => `${texte}\n\n${cacher('reponse', { question })}`
/** Empêche un message écrit à la main de se faire passer pour le gérant. */
export const nettoyer = (t: string) => t.replaceAll('<!-- collab:', '<!-- ').trim()

export function lireMessages(cs: Commentaire[], personnes: Personne[]): Message[] {
  return cs.flatMap((c): Message[] => {
    if (!c.user) return []
    // Une personne qui a quitté l'équipe garde son nom sur ses anciens messages.
    const base = { id: c.id, date: c.created_at, auteur: personnes.find((x) => x.id === c.user!.id)?.login ?? c.user.login }
    const m = MARQUE.exec(c.body)
    if (!m) return [{ ...base, genre: 'humain', texte: c.body }]
    try {
      const v: unknown = JSON.parse(Buffer.from(m[2], 'base64url').toString())
      if (m[1] === 'reponse') return [{ ...base, genre: 'humain', texte: c.body.slice(0, m.index).trim(), question: z.object({ question: z.number().int() }).parse(v).question }]
      return m[1] === 'gerant'
        ? [{ ...base, genre: 'gerant', reponse: Reponse.parse(v) }]
        : [{ ...base, genre: 'accord', accord: Accord.parse(v) }]
    } catch { return [] }
  })
}

/** Ce que devient une question. Un message sans rapport ne la ferme pas ; elle se ferme si le même Claude passe à la suite. */
export function suiteDe(ms: Message[], id: number): { etat: 'ouverte' | 'passee' } | { etat: 'repondue'; texte: string } {
  const i = ms.findIndex((m) => m.id === id), q = ms[i]
  if (q?.genre !== 'gerant' || !q.reponse.question) return { etat: 'passee' }
  const { choix } = q.reponse.question
  for (const m of ms.slice(i + 1)) {
    if (m.genre === 'humain' && (m.question === id || (!m.question && (!choix.length || choix.includes(m.texte))))) return { etat: 'repondue', texte: m.texte }
    if (m.genre === 'gerant' && m.auteur === q.auteur) return { etat: 'passee' }
  }
  return { etat: 'ouverte' }
}
/** Questions et propositions des Claude auxquelles personne n'a encore répondu. */
export const enSuspens = (ms: Message[]) => ms.flatMap((m, i): { id: number; quoi: 'question' | 'proposition'; titre: string }[] => {
  if (m.genre !== 'gerant') return []
  const { question, directives } = m.reponse
  if (question && suiteDe(ms, m.id).etat === 'ouverte') return [{ id: m.id, quoi: 'question', titre: question.texte }]
  if (directives.length && !accordDe(ms, m.id) && !ms.slice(i + 1).some((x) => x.genre === 'gerant' && x.auteur === m.auteur))
    return [{ id: m.id, quoi: 'proposition', titre: directives.length > 1 ? tr('{0} tâches proposées', directives.length) : tr('Tâche proposée : {0}', directives[0].titre) }]
  return []
})

/** Le dernier message humain resté sans réponse, ou null. */
export function enAttente(ms: Message[]) {
  const d = ms.filter((m) => m.genre !== 'accord').at(-1)
  return d?.genre === 'humain' ? d : null
}

/** Les tâches déjà créées depuis une proposition. */
export const accordDe = (ms: Message[], proposition: number) =>
  ms.filter((m) => m.genre === 'accord' && m.accord.proposition === proposition)[0] as Extract<Message, { genre: 'accord' }> | undefined

/** Discussion en texte simple, pour les Claude branchés au site. */
export function versTexte(ms: Message[], gardes = 60) {
  return ms.slice(-gardes).flatMap((m) => {
    const tete = `[${m.date}] ${m.genre === 'gerant' ? tr('Claude de {0}', m.auteur) : m.auteur}`
    if (m.genre === 'humain') {
      const q = ms.find((x) => x.id === m.question)
      return `${tete}${q?.genre === 'gerant' && q.reponse.question ? tr(' répond à « {0} »', q.reponse.question.texte) : ''} : ${m.texte}`
    }
    if (m.genre === 'accord') return tr('{0} a créé : {1}', tete, m.accord.taches.map((t) => `#${t.numero} ${t.titre}`).join(' ; '))
    const { message, question, directives } = m.reponse
    return [`${tete} : ${message}`, question && tr('Question : {0} ({1})', question.texte, question.choix.join(' / ')),
      directives.length && tr('Tâches proposées : {0}', directives.map((d) => `${d.titre} (${d.responsable})`).join(' ; '))].filter(Boolean).join('\n')
  }).join('\n\n')
}

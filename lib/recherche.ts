import type { Contenu } from './coffre.ts'
import { lireMessages, type Message } from './discussion.ts'
import { titreDocument } from './format.ts'
import { rubriques } from './taches.ts'
import { dates, tr } from './langue.ts'

export type Trouve = { genre: 'Tâche' | 'Message' | 'Document'; titre: string; adresse: string; extrait: [string, boolean][] }

/** Sans accents ni majuscules, un caractère pour un caractère : les positions restent valables dans le texte d'origine. */
const plier = (t: string) => Array.from({ length: t.length }, (_, i) => t[i].normalize('NFD')[0].toLowerCase()[0]).join('')
export const motsDe = (q: string) => [...new Set(plier(q.normalize('NFC').slice(0, 200)).split(/\s+/).filter(Boolean))]

/** Le passage autour du premier mot trouvé, découpé pour mettre les mots en évidence. */
export function extraire(texte: string, mots: string[], long = 180): [string, boolean][] {
  const t = texte.normalize('NFC').replace(/\s+/g, ' ').trim(), p = plier(t)
  const premiers = mots.map((m) => p.indexOf(m)).filter((i) => i >= 0)
  const debut = Math.max(0, (premiers.length ? Math.min(...premiers) : 0) - 50), fin = Math.min(t.length, debut + long)
  const l: [string, boolean][] = []
  for (let i = debut; i < fin;) {
    const mot = mots.filter((m) => p.startsWith(m, i)).sort((a, b) => b.length - a.length)[0], n = mot?.length ?? 1
    if (l.at(-1)?.[1] === !!mot) l.at(-1)![0] += t.slice(i, i + n)
    else l.push([t.slice(i, i + n), !!mot])
    i += n
  }
  if (l.length && debut) l.unshift(['…', false])
  if (l.length && fin < t.length) l.push(['…', false])
  return l
}

const texteDe = (m: Message) => (m.genre === 'humain' ? m.texte : m.genre === 'accord' ? ''
  : [m.reponse.message, m.reponse.question?.texte, ...m.reponse.directives.map((d) => `${d.titre} : ${d.resultat}`)].filter(Boolean).join(' '))

/** Tout ce qui contient chacun des mots : tâches et leurs échanges, documents, puis messages du plus récent au plus ancien. */
export function chercher(c: Contenu, q: string): Trouve[] {
  const mots = motsDe(q)
  if (!mots.length) return []
  const va = (t: string) => { const p = plier(t.normalize('NFC')); return mots.every((m) => p.includes(m)) }
  const jour = dates({ dateStyle: 'medium' })
  return [
    ...c.taches.filter((t) => t.etat !== 'abandonnee').reverse().flatMap((t): Trouve[] => {
      const parties = rubriques(t.texte)?.map((r) => r.valeur) ?? [t.texte]
      const suite = [...parties, t.objectif ?? '', ...(c.echanges[t.numero] ?? []).map((e) => e.body)]
      if (!va([t.titre, ...suite].join('\n'))) return []
      // Si le titre suffit, on montre le résultat attendu ; sinon, la partie qui contient les mots.
      const ou = va(t.titre) ? parties[0] : suite.find(va) ?? suite.find((s) => mots.some((m) => plier(s.normalize('NFC')).includes(m))) ?? parties[0]
      return [{ genre: 'Tâche', titre: t.titre, adresse: `/tache/${t.numero}`, extrait: extraire(ou, mots) }]
    }),
    ...c.documents.filter((d) => va(`${d.nom}\n${d.texte}`)).map((d): Trouve => ({ genre: 'Document', titre: titreDocument(d.nom), adresse: `/documents/${encodeURIComponent(d.nom)}`, extrait: extraire(d.texte, mots) })),
    ...lireMessages(c.discussion, c.equipe.membres).reverse().filter((m) => va(texteDe(m))).map((m): Trouve => ({
      genre: 'Message', titre: `${m.genre === 'gerant' ? tr('Claude de {0}', m.auteur) : m.auteur}, ${jour.format(new Date(m.date))}`, adresse: `/?vue=discussion#m-${m.id}`, extrait: extraire(texteDe(m), mots) })),
  ]
}

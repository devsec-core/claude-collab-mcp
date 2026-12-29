import { z } from 'zod'
import type { Personne } from './config.ts'

export const Reponse = z.object({
  message: z.string().describe('La réponse, en texte simple sans Markdown.'),
  question: z.object({
    texte: z.string(),
    choix: z.array(z.string()).describe('De 2 à 4 réponses courtes, ou vide si la question est ouverte.'),
  }).nullable().describe('La seule question à poser maintenant, ou null.'),
  directives: z.array(z.object({
    titre: z.string(),
    resultat: z.string().describe("Ce que l'on pourra voir ou vérifier à la fin."),
    zone: z.string().describe('Dossiers et fichiers que la tâche peut modifier.'),
    verification: z.string(),
    consignes: z.string(),
    responsable: z.string().describe('Pseudo GitHub exact.'),
    apresDirectives: z.array(z.number().int()).describe('Positions, à partir de 1, de directives précédentes de cette liste à finir avant.'),
    apresTaches: z.array(z.number().int()).describe('Numéros de tâches existantes à finir avant.'),
  })).describe('Tâches à soumettre à leur accord. Vide tant que le besoin n’est pas clair.'),
})
export type Reponse = z.infer<typeof Reponse>
export type Directive = Reponse['directives'][number]

const Accord = z.object({
  proposition: z.number().int(), etat: z.literal('fait'),
  taches: z.array(z.object({ numero: z.number().int(), titre: z.string() })),
})
export type Accord = z.infer<typeof Accord>

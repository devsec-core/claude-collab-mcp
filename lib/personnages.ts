/**
 * L'apparence de chaque agent, sans aucun dessin.
 *
 * Rien n'est tiré au hasard : elle se calcule à partir du rang du Claude dans le projet et du numéro
 * de l'agent dans son atelier. Dans un atelier, les 24 premiers ont tous une coiffure différente.
 * D'un atelier à l'autre, une même coiffure ne revient jamais avec la même peau ni les mêmes cheveux.
 */
export type Modele = {
  coiffure: number; peau: string; cheveux: string; couleur: string; tenue: number; lunettes: number
  barbe: number; accessoire: number; pantalon: string; chaussures: string; graine: number
}

/** Une couleur par Claude : on voit d'un coup d'œil qui travaille pour qui. */
export const COULEURS = ['#2f7a64', '#4660ad', '#b25c2c', '#96406b', '#6f5fb8', '#2a8299', '#a98325', '#ad4343', '#5f8038', '#5a6172']
export const PEAUX = ['#f6d5bd', '#8a5a3e', '#e0a67f', '#5a382a', '#f1c7a8', '#b97b56', '#fbe3d2', '#a0694a', '#d3986e', '#724a35']
export const CHEVEUX = ['#2b211d', '#c98b4b', '#17151a', '#7a4a2a', '#a9a9b2', '#a8442a', '#4a342b', '#e3bd77', '#6d5a50', '#3a3f5c']
const PANTALONS = ['#34343d', '#3f5478', '#6b5c4d', '#4d5a4a', '#5a4a5e'], CHAUSSURES = ['#f2f2f4', '#d9694a', '#4b4b55', '#e2b23f']
export const COIFFURES = 24, TENUES = 8
/** La tenue réservée au Claude, qui dirige l'atelier. */
export const COSTUME = 8

export const VOILE = 16
const imberbes = new Set([1, 4, 7, 8, 9, 13, VOILE, 17, 19, 20, 22]), chapeaux = new Set([5, 12, VOILE, 20])

export function modele(rang: number, numero: number): Modele {
  const s = rang, n = numero, coiffure = (n * 5 + s * 7) % COIFFURES, tour = Math.floor(n / COIFFURES)
  const accessoire = (n * 2 + s + tour) % 6
  return {
    coiffure, couleur: COULEURS[s % 10], graine: s * 31 + n * 1.7,
    peau: PEAUX[(coiffure * 3 + s + tour * 3) % 10], cheveux: CHEVEUX[(coiffure * 7 + s * 3 + tour) % 10],
    tenue: (n + s * 3 + tour) % TENUES,
    lunettes: [0, 1, 0, 2, 0, 0, 3][(n + s * 2 + tour) % 7],
    barbe: imberbes.has(coiffure) ? 0 : [0, 1, 0, 2, 0][(n + s + tour) % 5],
    accessoire: (accessoire === 1 && chapeaux.has(coiffure)) || (accessoire === 2 && coiffure === VOILE) ? 0 : accessoire,
    pantalon: PANTALONS[(n + s) % 5], chaussures: CHAUSSURES[(n * 3 + s) % 4],
  }
}
/** Le Claude de l'atelier, en costume. Sa peau et ses cheveux diffèrent de l'agent qui porte la même coiffure. */
export function modeleChef(rang: number): Modele {
  const coiffure = [3, 17, 2, 4, 14, 1, 10, 19, 23, 7][rang % 10]
  return {
    ...modele(rang, 0), coiffure, peau: PEAUX[(coiffure * 3 + rang + 5) % 10], cheveux: CHEVEUX[(coiffure * 7 + rang * 3 + 5) % 10],
    tenue: COSTUME, accessoire: 0, barbe: 0, pantalon: PANTALONS[0], graine: rang * 7 + 3,
  }
}

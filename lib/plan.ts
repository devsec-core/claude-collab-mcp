import { REDUIT, hauteurPour, largeurPour } from './atelier.ts'

/** Le plan de l'usine, sans aucun dessin : les ateliers rangés en colonnes. On garde le plan le plus lisible pour l'écran. */
export type Carre = { x: number; y: number; l: number; h: number }
export type Plan = { grille: number; colonnes: number; rangees: number[]; ou: number[]; reduits: boolean[]; ateliers: Carre[]; l: number; h: number; note: number }
export type Besoin = {
  /** Agents à asseoir et rangées déjà occupées, par atelier. */
  monde: number[]; occupees: number[]; reduits: boolean[]
  /** Colonnes d'établis déjà occupées : personne ne change de place. */
  colonnes: number
  large: number; haut: number
}

/** En dessous, les noms font moins de douze pixels : on se déplace dans l'usine au lieu de la réduire encore. */
export const LISIBLE = 0.57
/** Place gardée en haut et en bas de l'écran pour les boutons. */
export const HAUT = 84, BAS = 74, BORD = 16
export const ECART = 32, MARGE = 4

export function planifier(b: Besoin, avant?: Plan): Plan {
  const n = b.monde.length
  const essai = (grille: number, colonnes: number): Plan => {
    const rangees = b.monde.map((m, i) => (b.reduits[i] ? 0 : Math.max(Math.ceil(m / colonnes), b.occupees[i])))
    const larg = largeurPour(colonnes), hauts = rangees.map((r, i) => (b.reduits[i] ? REDUIT : hauteurPour(r)))
    // Chacun garde sa colonne tant que l'équipe ne change pas : un atelier qui grandit ne déplace pas les autres sur le côté.
    const reste = avant?.grille === grille && avant.ou.length === n && avant.reduits.every((r, i) => r === b.reduits[i])
    const fonds = Array<number>(grille).fill(0), ou = Array<number>(n).fill(0), ateliers: Carre[] = []
    for (const i of [...hauts.keys()].sort((x, y) => Number(b.reduits[x]) - Number(b.reduits[y]) || x - y)) {
      const g = reste ? avant.ou[i] : fonds.indexOf(Math.min(...fonds))
      ou[i] = g
      ateliers[i] = { x: g * (larg + ECART), y: fonds[g], l: larg, h: hauts[i] }
      fonds[g] += hauts[i] + ECART
    }
    const l = grille * larg + (grille - 1) * ECART, h = Math.max(...fonds) - ECART
    const zl = (b.large - 2 * BORD) / (l + 2 * MARGE), z = Math.min(1.5, zl, (b.haut - HAUT - BAS) / (h + 2 * MARGE))
    // Trop grand pour l'écran : mieux vaut ne se déplacer que de haut en bas.
    const note = z >= LISIBLE ? z : zl >= LISIBLE ? LISIBLE * 0.6 + z * 0.4 : zl * 0.55
    return { grille, colonnes, rangees, ou, reduits: b.reduits, ateliers, l, h, note }
  }
  let plan = avant ? essai(Math.min(avant.grille, n), Math.max(b.colonnes, avant.colonnes)) : essai(1, b.colonnes)
  // On ne déménage que si on y gagne vraiment.
  for (let g = 1; g <= n; g++) for (let c = b.colonnes; c <= Math.max(b.colonnes, ...b.monde); c++) {
    const p = essai(g, c)
    if (p.note > plan.note * (avant ? 1.06 : 1)) plan = p
  }
  return plan
}

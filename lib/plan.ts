import { REDUIT, hauteurPour, largeurPour } from './atelier.ts'

/**
 * Le plan de l'usine, sans aucun dessin : les ateliers rangés en colonnes, et les quatre zones de tâches
 * à droite ou en dessous. On garde le plan le plus lisible pour l'écran.
 */
export type Carre = { x: number; y: number; l: number; h: number }
export type Rangement = { titres: boolean; parLigne: number; max: number; pas: number }
export type Plan = { cote: boolean; grille: number; colonnes: number; rangees: number[]; ou: number[]; reduits: boolean[]; ateliers: Carre[]; zones: Carre[]; l: number; h: number; note: number }
export type Besoin = {
  /** Agents à asseoir et rangées déjà occupées, par atelier. */
  monde: number[]; occupees: number[]; reduits: boolean[]
  /** Colonnes d'établis déjà occupées : personne ne change de place. */
  colonnes: number
  /** Tâches de chaque zone. */
  taches: number[]
  large: number; haut: number
}

/** En dessous, les noms font moins de douze pixels : on se déplace dans l'usine au lieu de la réduire encore. */
export const LISIBLE = 0.57
/** Place gardée en haut et en bas de l'écran pour les boutons. */
export const HAUT = 74, BAS = 74, BORD = 12
export const ECART = 20, ENTETE = 40, TITRE = 40, MARGE = 8
export const CASE = 46, FICHE = 58
/** Rang de la zone « À valider ». */
const A_VALIDER = 2
const COTE = 200, TROU = 12, FICHE_LARGE = 170

/** Avec les titres s'il y a la place, sinon avec les numéros. Ce qui attend une validation garde toujours son titre. */
export function ranger(z: Carre, n: number, aValider = false): Rangement {
  const haut = z.h - ENTETE - 6, parLigne = Math.max(1, Math.floor((z.l - 12) / FICHE_LARGE)), max = parLigne * Math.max(1, Math.floor(haut / FICHE))
  if (n <= max || aValider) return { titres: true, parLigne, max, pas: (z.l - 12) / parLigne }
  const cases = Math.max(1, Math.floor((z.l - 12) / CASE))
  return { titres: false, parLigne: cases, max: cases * Math.max(1, Math.floor(haut / CASE)), pas: CASE }
}

export function planifier(b: Besoin, avant?: Plan): Plan {
  const n = b.monde.length
  const essai = (cote: boolean, grille: number, colonnes: number): Plan => {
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
    const L = grille * larg + (grille - 1) * ECART, H = Math.max(...fonds) - ECART, zones: Carre[] = []
    let l = L, h = H
    if (cote) {
      l = L + ECART + COTE
      const bases = b.taches.map((x, i) => ENTETE + 6 + FICHE * (i === A_VALIDER ? Math.min(3, Math.max(1, x)) : 1)), base = bases.reduce((s, x) => s + x, 3 * TROU)
      const veut = b.taches.map((x, i) => Math.max(0, x * FICHE + ENTETE + 6 - bases[i])), total = veut.reduce((s, x) => s + x, 0)
      // Les zones descendent jusqu'en bas de l'écran si cela montre plus de titres sans rien réduire.
      const ecran = (b.haut - HAUT - BAS) / Math.min(1.5, (b.large - 2 * BORD) / (l + 2 * MARGE)) - TITRE - MARGE
      // Dans une usine plus haute que l'écran, elles restent visibles sans se déplacer.
      const zonesH = Math.max(base, Math.min(Math.max(H, Math.min(base + total, ecran)), (b.haut - HAUT - BAS) / LISIBLE - TITRE - MARGE))
      h = Math.max(H, zonesH)
      // La place qui reste va aux zones qui en manquent.
      const libre = zonesH - base
      let y = 0
      veut.forEach((v, i) => {
        const zh = bases[i] + (total > libre ? libre * v / total : v + (libre - total) / 4)
        zones.push({ x: L + ECART, y, l: COTE, h: zh }); y += zh + TROU
      })
    } else {
      const par = L >= 900 ? 4 : 2, zl = (L - (par - 1) * TROU) / par
      let y = H + ECART
      for (let r = 0; r < 4; r += par) {
        const lignes = Math.min(3, Math.max(1, ...b.taches.slice(r, r + par).map((x) => Math.ceil(x / Math.max(1, Math.floor((zl - 12) / FICHE_LARGE)))))), zh = ENTETE + 6 + lignes * FICHE
        for (let i = 0; i < par; i++) zones.push({ x: i * (zl + TROU), y, l: zl, h: zh })
        y += zh + TROU
      }
      h = y - TROU
    }
    const zl = (b.large - 2 * BORD) / (l + 2 * MARGE), z = Math.min(1.5, zl, (b.haut - HAUT - BAS) / (h + TITRE + MARGE))
    // Trop grand pour l'écran : mieux vaut ne se déplacer que de haut en bas.
    const note = z >= LISIBLE ? z : zl >= LISIBLE ? LISIBLE * 0.6 + z * 0.4 : zl * 0.55
    return { cote, grille, colonnes, rangees, ou, reduits: b.reduits, ateliers, zones, l, h, note }
  }
  let plan = avant ? essai(avant.cote, Math.min(avant.grille, n), Math.max(b.colonnes, avant.colonnes)) : essai(false, 1, b.colonnes)
  // On ne déménage que si on y gagne vraiment.
  for (const cote of [true, false]) for (let g = 1; g <= n; g++) for (let c = b.colonnes; c <= Math.max(b.colonnes, ...b.monde); c++) {
    const p = essai(cote, g, c)
    if (p.note > plan.note * (avant ? 1.06 : 1)) plan = p
  }
  return plan
}

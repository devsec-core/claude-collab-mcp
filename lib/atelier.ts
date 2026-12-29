/**
 * Les déplacements dans un atelier, sans aucun dessin.
 *
 * Tout le monde suit le même circuit à sens unique : on monte à gauche, on passe devant le bureau
 * du Claude, on descend à droite, et chaque allée ramène vers la gauche. Le circuit est découpé en
 * cases d'une personne. On n'avance que vers une case libre, donc personne ne se rentre dedans.
 */
export type Lieu = { x: number; y: number }
export type Place = { c: number; r: number }
type Case = { ou: 'entree' | 'gauche' | 'haut' | 'droite' | 'allee' | 'sortie'; x: number; y: number }
type But = 'parent' | 'place' | 'porte'
export type Ouvrier = Lieu & {
  id: string; nom: string; detail: string; parent: string; place: Place | null
  etat: 'dehors' | 'assis' | 'marche'; sort: boolean; charge: boolean; buts: But[]
  de: Case | null; vers: Case | 'siege' | null; part: Lieu; fait: number; pause: number
  angle: number; pas: number; visible: number
}

export const POSTE = 144, RANG = 140, MARGE = 60
const COULOIR = 30, HAUT = 132, PREMIER = 205, ALLEE = 70, SEUIL = 46
const VITESSE = 3.4, PAUSE = 24
/** Bien moins que le plus petit tour du circuit (26 cases) : la file ne peut pas se bloquer. */
export const MARCHEURS = 10
/** Au-delà, les suivants apparaissent à leur place : la vue ne doit pas retarder sur le travail. */
const FILE = 12

export const largeurPour = (colonnes: number) => MARGE * 2 + colonnes * POSTE
export const hauteurPour = (rangees: number) => PREMIER + ALLEE + SEUIL + (rangees - 1) * RANG
export const siege = (p: Place): Lieu => ({ x: MARGE + (p.c + 0.5) * POSTE, y: PREMIER + p.r * RANG })
export const allee = (r: number) => PREMIER + ALLEE + r * RANG
export const CHEF: Lieu = { x: MARGE + POSTE / 2, y: 40 }
export const CIRCUIT = { gauche: COULOIR, haut: HAUT }

const cle = (c: Case) => `${c.ou}:${c.x}:${c.y}`
const comptoir: Case = { ou: 'haut', x: 2, y: 0 }
const devant = (p: Place): Case => ({ ou: 'allee', x: p.c * 3 + 2, y: (p.r + 1) * 3 })
const memes = (a: Case, b: Case) => cle(a) === cle(b)

export class Atelier {
  readonly gens = new Map<string, Ouvrier>()
  colonnes = 0
  rangees = 0
  /** Les murs, qui glissent jusqu'au plan. */
  l = 0
  h = 0

  bouge() { return [...this.gens.values()].some((o) => o.etat === 'marche') }
  places() { return [...this.gens.values()].flatMap((o) => (o.place ? [o.place] : [])) }

  /** Agrandit ou réduit. Personne ne change d'établi : le plan contient toujours ceux qui sont assis. */
  prevoir(colonnes: number, rangees: number, direct: boolean) {
    this.colonnes = colonnes; this.rangees = rangees
    if (direct) { this.l = largeurPour(colonnes); this.h = hauteurPour(rangees) }
  }
  private placeLibre(): Place {
    const prises = new Set(this.places().map((p) => `${p.c}:${p.r}`))
    for (let r = 0; ; r++) for (let c = 0; c < this.colonnes; c++) if (!prises.has(`${c}:${r}`)) return { c, r }
  }
  /** Fait venir un agent. `direct` : il est déjà au travail quand on ouvre la page. */
  accueillir(id: string, infos: { nom: string; detail: string; parent: string }, direct: boolean) {
    const place = this.placeLibre()
    direct ||= [...this.gens.values()].filter((o) => o.etat === 'dehors').length >= FILE
    this.gens.set(id, {
      id, ...infos, place, etat: direct ? 'assis' : 'dehors', sort: false, charge: false, buts: direct ? [] : ['parent', 'place'],
      de: null, vers: null, part: siege(place), fait: 0, pause: 0, angle: 0, pas: 0, visible: 0, ...siege(place),
    })
  }
  /** Pas d'établi tant que les murs ne sont pas arrivés jusque-là. */
  bati(p: Place) { const s = siege(p); return s.x + POSTE / 2 + MARGE <= this.l + 1 && s.y + ALLEE + SEUIL <= this.h + 1 }

  lieu(c: Case): Lieu {
    const x = c.ou === 'gauche' || c.ou === 'entree' ? COULOIR : c.ou === 'droite' || c.ou === 'sortie' ? this.l - COULOIR : MARGE + (c.x - 0.5) * (POSTE / 3)
    if (c.ou === 'entree' || c.ou === 'sortie') return { x, y: this.h - 4 }
    return { x, y: c.y <= 3 ? HAUT + (allee(0) - HAUT) * c.y / 3 : allee(0) + RANG * (c.y - 3) / 3 }
  }
  private cible(o: Ouvrier): Case {
    const parent = this.gens.get(o.parent)
    if (o.buts[0] === 'porte') return { ou: 'sortie', x: 0, y: 0 }
    if (o.buts[0] === 'place') return devant(o.place!)
    return parent?.etat === 'assis' && parent.place ? devant(parent.place) : comptoir
  }
  private suite(c: Case, but: Case): Case {
    const bas = this.rangees * 3
    if (c.ou === 'entree') return { ou: 'gauche', x: 0, y: bas }
    if (c.ou === 'gauche') return c.y > 0 ? { ...c, y: c.y - 1 } : { ou: 'haut', x: 1, y: 0 }
    if (c.ou === 'haut') return c.x < this.colonnes * 3 ? { ...c, x: c.x + 1 } : { ou: 'droite', x: 0, y: 0 }
    if (c.ou === 'allee') return c.x > 1 ? { ...c, x: c.x - 1 } : { ou: 'gauche', x: 0, y: c.y }
    if (but.ou !== 'sortie' && c.y > 0 && c.y % 3 === 0 && (but.ou === 'haut' || but.y === c.y || c.y >= bas)) return { ou: 'allee', x: this.colonnes * 3, y: c.y }
    return c.y < bas ? { ...c, y: c.y + 1 } : { ou: 'sortie', x: 0, y: 0 }
  }

}

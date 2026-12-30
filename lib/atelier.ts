/**
 * Les déplacements dans un atelier, sans aucun dessin.
 *
 * Tout le monde suit le même circuit à sens unique : on monte à gauche, on passe devant le bureau
 * du Claude, on descend à droite, et chaque allée ramène vers la gauche. Le circuit est découpé en
 * cases d'une personne. On n'avance que vers une case libre, donc personne ne se rentre dedans.
 */
import type { Geste } from './graphe.ts'

export type Lieu = { x: number; y: number }
export type Place = { c: number; r: number }
type Case = { ou: 'entree' | 'gauche' | 'haut' | 'droite' | 'allee' | 'sortie'; x: number; y: number }
type But = 'parent' | 'place' | 'porte'
type Infos = { nom: string; detail: string; parent: string; geste?: Geste | ''; echec?: boolean }
export type Ouvrier = Lieu & Infos & {
  /** Le plus petit numéro libre de l'atelier : il décide de son apparence. */
  numero: number
  id: string; place: Place | null
  etat: 'dehors' | 'assis' | 'marche'; sort: boolean; charge: boolean; buts: But[]
  de: Case | null; vers: Case | 'siege' | null; part: Lieu; fait: number; pause: number
  angle: number; pas: number; visible: number
}

export const POSTE = 144, RANG = 172, MARGE = 60
const COULOIR = 30, HAUT = 150, PREMIER = 202, ALLEE = 118, SEUIL = 46
/** À droite de l'établi, le passage qui mène à la chaise, derrière. */
const PASSAGE = 58, VIRAGE = 26
const VITESSE = 2.6, PAUSE = 24
/** Bien moins que le plus petit tour du circuit (26 cases) : la file ne peut pas se bloquer. */
export const MARCHEURS = 10
/** Au-delà, les suivants apparaissent à leur place : la vue ne doit pas retarder sur le travail. */
const FILE = 12

export const largeurPour = (colonnes: number) => MARGE * 2 + colonnes * POSTE
/** Sans agent, il ne reste que le bureau du Claude. */
export const hauteurPour = (rangees: number) => (rangees ? PREMIER + ALLEE + SEUIL + (rangees - 1) * RANG : 124)
/** Un Claude en pause depuis un moment ne garde qu'une ligne. */
export const REDUIT = 60
/** La chaise, contre le bord arrière de l'établi. */
export const siege = (p: Place): Lieu => ({ x: MARGE + (p.c + 0.5) * POSTE, y: PREMIER + p.r * RANG })
export const allee = (r: number) => PREMIER + ALLEE + r * RANG
export const CHEF: Lieu = { x: MARGE + POSTE / 2, y: 60 }
export const CIRCUIT = { gauche: COULOIR, haut: HAUT }

const cle = (c: Case) => `${c.ou}:${c.x}:${c.y}`
const comptoir: Case = { ou: 'haut', x: 2, y: 0 }
const devant = (p: Place): Case => ({ ou: 'allee', x: p.c * 3 + 3, y: (p.r + 1) * 3 })
const memes = (a: Case, b: Case) => cle(a) === cle(b)

export class Atelier {
  readonly gens = new Map<string, Ouvrier>()
  /** L'ordre du Claude dans le projet : il donne sa couleur à toute l'équipe. */
  readonly rang: number
  constructor(rang = 0) { this.rang = rang }
  colonnes = 0
  rangees = 0
  reduit = false
  /** Les murs, qui glissent jusqu'au plan. */
  l = 0
  h = 0

  bouge() { return [...this.gens.values()].some((o) => o.etat === 'marche') }
  places() { return [...this.gens.values()].flatMap((o) => (o.place ? [o.place] : [])) }

  /** Agrandit ou réduit. Personne ne change d'établi : le plan contient toujours ceux qui sont assis. */
  prevoir(colonnes: number, rangees: number, direct: boolean, reduit = false) {
    this.colonnes = colonnes; this.rangees = rangees; this.reduit = reduit
    if (direct) { this.l = largeurPour(colonnes); this.h = this.hauteur() }
  }
  private hauteur() { return this.reduit ? REDUIT : hauteurPour(this.rangees) }
  private placeLibre(): Place {
    const prises = new Set(this.places().map((p) => `${p.c}:${p.r}`))
    for (let r = 0; ; r++) for (let c = 0; c < this.colonnes; c++) if (!prises.has(`${c}:${r}`)) return { c, r }
  }
  /** Fait venir un agent. `direct` : il est déjà au travail quand on ouvre la page. */
  accueillir(id: string, infos: Infos, direct: boolean, numero = -1) {
    const place = this.placeLibre()
    direct ||= [...this.gens.values()].filter((o) => o.etat === 'dehors').length >= FILE
    const pris = new Set([...this.gens.values()].map((o) => o.numero))
    if (numero < 0 || pris.has(numero)) for (numero = 0; pris.has(numero);) numero++
    this.gens.set(id, {
      id, numero, ...infos, place, etat: direct ? 'assis' : 'dehors', sort: false, charge: false, buts: direct ? [] : ['parent', 'place'],
      de: null, vers: null, part: siege(place), fait: 0, pause: 0, angle: 0, pas: 0, visible: 0, ...siege(place),
    })
  }
  /** Le travail fini est rapporté à celui qui l'a demandé, puis l'agent s'en va. */
  renvoyer(o: Ouvrier) {
    if (o.sort) return
    o.sort = true
    if (o.etat === 'dehors') { this.gens.delete(o.id); return }
    const presses = [...this.gens.values()].filter((x) => x.etat === 'assis' && x.buts.length).length
    if (o.etat === 'assis' && presses >= FILE) { o.buts = []; return }
    Object.assign(o, { charge: true, pause: 0, buts: ['parent', 'porte'] })
    if (o.vers === 'siege') o.buts.unshift('place') // il finit de s'asseoir avant de repartir
    else if (o.etat === 'marche' && o.de) o.place = null
  }
  /** Un agent qui partait reprend du travail. */
  rappeler(o: Ouvrier) {
    if (!o.sort) return
    o.sort = false; o.charge = false; o.pause = 0
    if (o.etat === 'assis') { o.buts = []; return }
    o.place ??= this.placeLibre()
    o.buts = ['place']
  }

  /** Pas d'établi tant que les murs ne sont pas arrivés jusque-là. */
  bati(p: Place) { const s = siege(p); return s.x + POSTE / 2 + MARGE <= this.l + 1 && s.y + ALLEE + SEUIL <= this.h + 1 }

  lieu(c: Case): Lieu {
    const x = c.ou === 'gauche' || c.ou === 'entree' ? COULOIR : c.ou === 'droite' || c.ou === 'sortie' ? this.l - COULOIR : MARGE + (c.x - 0.5) * (POSTE / 3)
    if (c.ou === 'entree' || c.ou === 'sortie') return { x, y: this.h - 4 }
    return { x, y: c.y <= 3 ? HAUT + (allee(0) - HAUT) * c.y / 3 : allee(0) + RANG * (c.y - 3) / 3 }
  }
  /** En ligne droite dans les allées, en contournant l'établi pour s'asseoir ou se lever. */
  private trajet(o: Ouvrier): Lieu[] {
    const but = o.vers === 'siege' ? siege(o.place!) : this.lieu(o.vers!)
    if (o.vers !== 'siege' && o.de) return [o.part, but]
    const s = siege(o.place!), coins = [{ x: s.x + PASSAGE, y: allee(o.place!.r) - VIRAGE }, { x: s.x + PASSAGE, y: s.y }]
    return [o.part, ...(o.vers === 'siege' ? coins : coins.reverse()), but]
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

  /** Un soixantième de seconde. */
  avancer() {
    const l = largeurPour(this.colonnes), h = this.hauteur()
    const vers = (a: number, b: number) => (Math.abs(b - a) < 0.5 ? b : a + (b - a) * 0.09)
    const avant = this.l
    this.l = vers(this.l, l); this.h = vers(this.h, h)
    const pose = this.h === h // on ne passe pas une porte qui se déplace

    // Le couloir de droite suit le mur, avec ceux qui y marchent.
    for (const o of this.gens.values()) if (o.etat === 'marche' && (o.de?.ou === 'droite' || o.de?.ou === 'sortie')) { o.x += this.l - avant; o.part.x += this.l - avant }

    const prises = new Set<string>()
    let marcheurs = 0
    for (const o of this.gens.values()) if (o.etat === 'marche') {
      marcheurs++
      if (o.de && (!o.vers || o.fait < (o.de.ou === 'entree' ? 1 : 0.5))) prises.add(cle(o.de))
      if (o.vers && o.vers !== 'siege') prises.add(cle(o.vers))
    }
    const partir = (o: Ouvrier, c: Case) => {
      if (prises.has(cle(c))) return false
      prises.add(cle(c)); o.vers = c; o.fait = 0; o.part = { x: o.x, y: o.y }
      return true
    }
    const tourner = (o: Ouvrier, but: number) => { o.angle += Math.atan2(Math.sin(but - o.angle), Math.cos(but - o.angle)) * 0.22 }

    for (const o of this.gens.values()) {
      if (o.etat === 'dehors') {
        const c: Case = { ou: 'entree', x: 0, y: 0 }
        if (!pose || marcheurs >= MARCHEURS || prises.has(cle(c))) continue
        prises.add(cle(c)); marcheurs++
        Object.assign(o, this.lieu(c), { etat: 'marche', de: c, vers: null, angle: 0, visible: 0 })
        continue
      }
      if (o.etat === 'assis') {
        const adieu = o.sort && !o.buts.length
        const attend = !!o.place && !this.bati(o.place) // son établi attend encore les murs
        o.visible = attend ? 0 : o.visible + ((adieu ? 0 : 1) - o.visible) * 0.12
        if (adieu && o.visible < 0.03) { this.gens.delete(o.id); continue }
        if (!o.buts.length) { tourner(o, 0); continue }
        if (!attend && marcheurs < MARCHEURS && partir(o, devant(o.place!))) { marcheurs++; o.etat = 'marche'; o.de = null }
        continue
      }
      const dehors = o.de?.ou === 'sortie' && !o.vers
      o.visible += ((dehors ? 0 : 1) - o.visible) * 0.15
      if (dehors) {
        if (o.visible > 0.03) continue
        if (o.sort) this.gens.delete(o.id)
        else Object.assign(o, { etat: 'dehors', de: null })
        continue
      }
      if (o.vers) {
        const t = this.trajet(o), l = t.slice(1).map((p, i) => Math.hypot(p.x - t[i].x, p.y - t[i].y)), long = l.reduce((s, x) => s + x, 0)
        o.fait = Math.min(1, o.fait + VITESSE / Math.max(1, long)); o.pas += VITESSE
        let i = 0, reste = o.fait * long
        while (i < l.length - 1 && reste > l[i]) reste -= l[i++]
        const dx = t[i + 1].x - t[i].x, dy = t[i + 1].y - t[i].y, v = l[i] ? Math.min(1, reste / l[i]) : 1
        o.x = t[i].x + dx * v; o.y = t[i].y + dy * v
        tourner(o, Math.atan2(dx, -dy))
        if (o.fait < 1) continue
        if (o.vers === 'siege') { Object.assign(o, { etat: 'assis', de: null, vers: null, charge: false }); o.buts.shift(); continue }
        if (!o.de && o.sort) o.place = null // l'établi n'est libre qu'une fois quitté
        o.de = o.vers; o.vers = null
        if (o.de.ou === 'sortie') continue
      } else if (o.de) Object.assign(o, this.lieu(o.de))
      if (o.pause > 0) {
        tourner(o, 0)
        if (--o.pause) continue
        o.charge = !o.sort // il repart avec sa mission, ou dépose le travail fini
        o.buts.shift()
      } else if (memes(o.de!, this.cible(o))) {
        if (o.buts[0] === 'parent') { o.pause = PAUSE; continue }
        if (o.buts[0] === 'place') { o.vers = 'siege'; o.fait = 0; o.part = { x: o.x, y: o.y }; continue }
      }
      const suite = this.suite(o.de!, this.cible(o))
      if (pose || suite.ou !== 'sortie') partir(o, suite)
    }
  }
}

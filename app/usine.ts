import { Atelier, CHEF, POSTE, siege, type Lieu, type Ouvrier, type Place } from '../lib/atelier.ts'
import { detailDe, gesteDe, type Geste, type Lien, type Noeud } from '../lib/graphe.ts'
import { direActivite } from '../lib/langue.ts'
import { modele, modeleChef } from '../lib/personnages.ts'
import { LISIBLE, MARGE, planifier, type Plan } from '../lib/plan.ts'
import { Personnage, type Vue } from './personnage.ts'
import { Scene, type Bornes } from './scene.ts'

type Donnees = [noeuds: Noeud[], liens: Lien[], personnes: number[]]

/**
 * Le même travail vu comme une usine. Un atelier par personne, un ouvrier par agent
 * réellement lancé. Personne ne bouge sans qu'un Claude l'ait signalé.
 * Rien d'autre : les tâches se comptent au-dessus, les fichiers et les liens sont dans la vue Réseau.
 */
const COLONNES = 3
const glisser = (a: number, b: number) => (Math.abs(b - a) < 0.5 ? b : a + (b - a) * 0.09)
export class Usine extends Scene {
  private readonly gens = new Personnage(this.c, this.k)
  private chefs: Noeud[] = []
  private ateliers = new Map<number, Atelier>()
  private cibles: (Lieu & { id: string; nom: string; r: number; ici?: boolean })[] = []
  private vignettes = new WeakMap<Ouvrier, { toile: HTMLCanvasElement; cle: string }>()
  private foule = false
  protected readonly lisible = LISIBLE
  private plan: Plan | null = null
  /** Les ateliers glissent jusqu'à leur place sur le plan. */
  private coins = new Map<number, Lieu>()
  private recu: Donnees | null = null
  /** Le visage de chaque agent, gardé quand tout le monde est rassis. */
  private visages = new Map<string, number>()
  private tours = 0
  private pret = false

  donner(...recu: Donnees) {
    this.recu = recu
    // Plan caché, sur téléphone : rien à calculer avant qu'on l'ouvre.
    if (!this.l) return
    this.reveiller()
    const [noeuds, liens, personnes] = recu
    this.chargerPhotos(personnes)
    this.chefs = noeuds.filter((n) => n.genre === 'claude')
    const parIci = new Map(noeuds.map((n) => [n.id, n])), direct = !this.pret || !this.anime
    for (const id of this.ateliers.keys()) if (!this.chefs.some((n) => n.personne === id)) { this.ateliers.delete(id); this.coins.delete(id) }
    for (const n of this.chefs) if (!this.ateliers.has(n.personne!)) {
      const pris = new Set([...this.ateliers.values()].map((a) => a.rang))
      let rang = 0
      while (pris.has(rang)) rang++
      this.ateliers.set(n.personne!, new Atelier(rang))
    }

    const agents = noeuds.filter((n) => n.genre === 'agent' && this.ateliers.has(n.personne!))
    // Ceux qui auront besoin d'un établi, pour bâtir avant de les faire entrer.
    const venus = new Map<number, number>()
    for (const n of agents) {
      const o = this.ateliers.get(n.personne!)!.gens.get(n.id)
      if (n.actif && !o?.place) venus.set(n.personne!, (venus.get(n.personne!) ?? 0) + 1)
    }
    this.planifier(venus)

    for (const n of agents) {
      const a = this.ateliers.get(n.personne!)!, o = a.gens.get(n.id)
      const infos = { nom: n.nom, detail: n.detail, geste: n.geste, echec: n.echec, parent: liens.find((l) => l.genre === 'delegue' && l.b === n.id)?.a ?? `claude:${n.personne}` }
      if (!o) { if (n.actif) a.accueillir(n.id, infos, direct, this.visages.get(n.id)); continue }
      Object.assign(o, infos)
      if (n.actif) a.rappeler(o); else a.renvoyer(o)
    }
    for (const a of this.ateliers.values()) for (const o of [...a.gens.values()]) {
      if (!parIci.has(o.id)) a.renvoyer(o)
      if (this.anime) continue
      if (o.sort) a.gens.delete(o.id)
      else if (o.place) Object.assign(o, siege(o.place), { etat: 'assis', buts: [], de: null, vers: null, pause: 0, charge: false, angle: 0 })
    }
    this.pret = true
  }
  passer() { /* Un agent lancé ou fini se voit déjà : il entre, ou s'en va. */ }

  // Les lieux d'un atelier se comptent depuis son coin, pour que ses occupants le suivent quand il bouge.
  private liste() { return this.chefs.map((n) => this.ateliers.get(n.personne!)!) }
  private salle(personne: number): Lieu { return this.coins.get(personne) ?? { x: 0, y: 0 } }
  protected bornes(): Bornes | null {
    return this.pret && this.plan && this.chefs.length ? { x0: -MARGE, y0: -MARGE, x1: this.plan.l + MARGE, y1: this.plan.h + MARGE } : null
  }
  /** De près : un atelier entier, ou un agent à son établi. */
  protected autour(id: string): Bornes | null {
    const n = this.chefs.find((x) => x.id === id || id.startsWith(`agent:${x.personne}:`))
    if (!n) return null
    const a = this.ateliers.get(n.personne!)!, o = a.gens.get(id), s = this.salle(n.personne!)
    if (n.id !== id && !o) return null
    if (!o || o.etat === 'dehors') return { x0: s.x - MARGE, x1: s.x + a.l + MARGE, y0: s.y - MARGE, y1: s.y + a.h + MARGE }
    return { x0: s.x + o.x - 230, x1: s.x + o.x + 230, y0: s.y + o.y - 130, y1: s.y + o.y + 130 }
  }

  /** L'écran a changé de taille : tout le monde se rassoit sur un nouveau plan. */
  protected disposer() {
    if (!this.recu || !this.l) return
    for (const a of this.ateliers.values()) { for (const o of a.gens.values()) this.visages.set(o.id, o.numero); a.gens.clear() }
    this.pret = false; this.plan = null
    this.donner(...this.recu)
  }
  private planifier(venus: Map<number, number>) {
    const l = this.liste()
    if (!l.length) return
    const occupes = l.map((a) => a.places()), marche = l.map((a) => a.bouge())
    const ancien = this.plan
    this.plan = planifier({
      monde: this.chefs.map((n, i) => occupes[i].length + (venus.get(n.personne!) ?? 0)),
      occupees: l.map((a, i) => Math.max(0, ...occupes[i].map((p) => p.r + 1), marche[i] ? a.rangees : 0)),
      colonnes: Math.max(COLONNES, ...occupes.flat().map((p) => p.c + 1), marche.some(Boolean) ? l[0].colonnes : 0),
      // Une personne seule garde son bureau, même en pause.
      reduits: this.chefs.map((n, i) => l.length > 1 && !!n.repos && !l[i].gens.size && !venus.get(n.personne!)),
      large: this.l, haut: this.h,
    }, ancien ?? undefined)
    // Un plan rangé autrement s'affiche d'un coup : rien ne traverse l'écran.
    const autre = !ancien || ancien.grille !== this.plan.grille || ancien.ou.length !== l.length
    if (autre) this.poser()
    const direct = !this.pret || !this.anime || autre
    l.forEach((a, i) => {
      const p = this.plan!, id = this.chefs[i].personne!
      if (direct || !this.coins.has(id)) this.coins.set(id, { x: p.ateliers[i].x, y: p.ateliers[i].y })
      a.prevoir(p.colonnes, p.rangees[i], direct || !a.l, p.reduits[i])
    })
  }

  protected avancer() {
    if (!this.pret) return
    const l = this.liste()
    let monde = 0, reste = 0
    for (const a of l) { monde += a.gens.size; a.avancer(); reste += a.gens.size }
    if (reste < monde) this.planifier(new Map())
    this.chefs.forEach((n, i) => { const p = this.coins.get(n.personne!)!, but = this.plan!.ateliers[i]; p.x = glisser(p.x, but.x); p.y = glisser(p.y, but.y) })
  }
  protected vivant() {
    if (!this.pret) return false
    const l = this.liste()
    return this.anime && this.chefs.some((n, i) => n.actif || l[i].gens.size > 0)
      || l.some((a) => a.bouge())
      || this.chefs.some((n, i) => { const p = this.coins.get(n.personne!)!, a = l[i], but = this.plan!.ateliers[i]; return p.x !== but.x || p.y !== but.y || Math.abs(a.l - but.l) + Math.abs(a.h - but.h) > 0.5 })
  }
  /** Hors de l'écran, rien n'est dessiné. */
  private dansVue(x: number, y: number, l: number, h: number) {
    const { x: vx, y: vy, z } = this.vue, gx = this.l / 2 + vx + x * z, gy = this.h / 2 + vy + y * z
    return gx < this.l && gy < this.h && gx + l * z > 0 && gy + h * z > 0
  }

  protected sous(p: Lieu) {
    return this.cibles.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < Math.max(q.r, 12 / this.vue.z))
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]?.id ?? null
  }

  protected dessiner(t: number) {
    if (!this.pret) return
    const { c, k } = this
    this.cibles = []
    this.tours++
    this.foule = this.liste().reduce((s, a) => s + a.gens.size, 0) > 60
    for (const n of this.chefs) this.atelier(n, t)
    c.globalAlpha = 1
    const q = this.cibles.find((x) => x.id === this.survol)
    if (q) this.bulle(q.nom, q.x, q.y - q.r - 6)
  }
  /** Surligne la silhouette choisie, à la couleur du texte : noire sur fond clair, blanche sur fond sombre. */
  private contour(id: string, dessiner: () => void) {
    if (id !== this.choisi) return
    const { c } = this, z = c.getTransform().a, d = devicePixelRatio || 1, cote = Math.ceil(150 * z), e = 2.5 * d
    const toile = () => { const t = document.createElement('canvas'); t.width = t.height = cote; return t.getContext('2d')! }
    const forme = toile(), bord = toile()
    forme.setTransform(z, 0, 0, z, 75 * z, 85 * z)
    this.gens.sur(forme, dessiner)
    for (let i = 0; i < 16; i++) bord.drawImage(forme.canvas, Math.cos(i * Math.PI / 8) * e, Math.sin(i * Math.PI / 8) * e)
    bord.globalCompositeOperation = 'source-in'; bord.fillStyle = this.k.encre; bord.fillRect(0, 0, cote, cote)
    bord.globalCompositeOperation = 'destination-out'; bord.drawImage(forme.canvas, 0, 0)
    const avant = c.globalAlpha
    c.globalAlpha = 1
    c.drawImage(bord.canvas, -75, -85, cote / z, cote / z)
    c.globalAlpha = avant
  }
  private calque?: CanvasRenderingContext2D
  /** Rend transparent d'un seul bloc : sinon chaque morceau laisse voir celui qu'il recouvre. */
  private fondre(part: number, dessiner: () => void) {
    if (part >= 0.98) return dessiner()
    const { c } = this, m = c.getTransform(), z = m.a, cote = Math.ceil(150 * z), x = Math.floor(m.e - 75 * z), y = Math.floor(m.f - 85 * z)
    const f = (this.calque ??= document.createElement('canvas').getContext('2d')!)
    if (f.canvas.width < cote) f.canvas.width = f.canvas.height = cote
    f.setTransform(1, 0, 0, 1, 0, 0); f.clearRect(0, 0, cote, cote); f.setTransform(z, 0, 0, z, m.e - x, m.f - y)
    this.gens.sur(f, dessiner)
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = part; c.drawImage(f.canvas, 0, 0, cote, cote, x, y, cote, cote); c.restore()
  }
  /** L'épaisseur du même trait, pour les cartes. */
  private get epais() { return 2.5 / this.vue.z }
  private atelier(n: Noeud, t: number) {
    const { c, k } = this, a = this.ateliers.get(n.personne!)!, s = this.salle(n.personne!)
    if (!this.dansVue(s.x, s.y, a.l, a.h + 4)) return
    c.save(); c.translate(s.x, s.y)
    this.cadre(0, 0, a.l, a.h, 22, k.cote)
    if (a.reduit) {
      this.pause(n, a)
      if (n.id === this.choisi) this.cadre(0, 0, a.l, a.h, 22, undefined, k.encre, this.epais)
      c.restore()
      return this.replacer(s)
    }
    const gens = [...a.gens.values()]
    this.chef(n, a, t)
    // Du fond vers l'avant : ceux de devant cachent ceux de derrière. Un établi sans personne n'est pas dessiné.
    const plans: [number, () => void][] = gens.flatMap((o) => {
      const l: [number, () => void][] = o.etat === 'marche' ? [[o.y - 0.5, () => this.marcheur(o, a.rang, t)]] : []
      if (!o.place || !a.bati(o.place)) return l
      const { x, y } = siege(o.place)
      if (this.dansVue(s.x + x - 80, s.y + y - 70, 160, 150)) l.push([y, () => this.poste(o.place!, o, a.rang, t)])
      return l
    })
    for (const [, dessin] of plans.sort((x, y) => x[0] - y[0])) dessin()
    c.restore()
    this.replacer(s)
  }
  private replacer(s: Lieu) { for (const q of this.cibles) if (q.ici) { q.x += s.x; q.y += s.y; q.ici = false } }
  /** Un Claude en pause : son nom et rien d'autre. */
  private pause(n: Noeud, a: Atelier) {
    const px = 14 / Math.min(1, Math.max(this.vue.z, 0.62)), y = a.h / 2, detail = direActivite(n.detail), place = this.large(detail, px * 0.93, 450)
    this.c.globalAlpha = 0.75
    this.portrait(n.personne!, 34, y, 16)
    this.c.globalAlpha = 1
    this.ecrire(this.courtDe(n), 62, y, px, 600, this.k.doux, a.l - 62 - place - 34, 'left')
    this.ecrire(detail, a.l - 18, y, px * 0.93, 450, this.k.doux, Infinity, 'right')
    this.viser(n.id, detailDe(n), 34, y, 24)
  }
  /** Une cible comptée depuis le coin de l'atelier. */
  private viser(id: string, nom: string, x: number, y: number, r: number) { this.cibles.push({ id, nom, x, y, r, ici: true }) }
  private readonly petit = (x: number, y: number) => this.gens.caisse(x, y, 13)
  private poste(p: Place, o: Ouvrier, rang: number, t: number) {
    const { x, y } = siege(p), assis = o.etat === 'assis', { c } = this, geste = assis && !o.buts.length ? gesteDe(o.detail, o.geste) : 'attendre'
    c.save(); c.translate(x, y)
    if (!assis || o.visible < 0.98) { this.gens.assis(null, geste, 0, false, this.petit) }
    if (assis) {
      const dessiner = () => this.gens.assis(modele(rang, o.numero), geste, t / 1000, true, this.petit)
      c.globalAlpha = o.visible
      this.contour(o.id, dessiner)
      if (this.foule) this.vignette(o, `${rang}:${o.numero}:${geste}`, dessiner); else { c.globalAlpha = 1; this.fondre(o.visible, dessiner) }
    }
    c.restore()
    c.globalAlpha = 1
    if (!assis) return
    this.viser(o.id, o.nom, x, y - 14, 20)
    c.globalAlpha = o.visible
    this.etiquette(o.nom, direActivite(o.detail), x, y + 43, POSTE - 10)
    if (o.echec) this.alerte(x + 24, y - 38, 10 / Math.min(1, Math.max(this.vue.z, 0.8)))
    c.globalAlpha = 1
  }
  /** Quand ils sont nombreux, chacun est redessiné une image sur deux et recopié le reste du temps. */
  private vignette(o: Ouvrier, cle: string, dessiner: () => void) {
    const { c } = this, m = c.getTransform(), z = m.a, l = Math.ceil(96 * z), h = Math.ceil(84 * z)
    let v = this.vignettes.get(o)
    if (!v) { v = { toile: document.createElement('canvas'), cle: '' }; this.vignettes.set(o, v) }
    const k = `${cle}:${l}:${h}:${this.k.champ}`
    if (v.cle !== k || (this.tours + o.numero) % 2 === 0) {
      if (v.toile.width !== l || v.toile.height !== h) { v.toile.width = l; v.toile.height = h }
      const x = v.toile.getContext('2d')!
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l, h); x.setTransform(z, 0, 0, z, 48 * z, 50 * z)
      this.gens.sur(x, dessiner)
      v.cle = k
    }
    c.drawImage(v.toile, -48, -50, l / z, h / z)
  }
  /** Le compte suffit : tout le monde ici est un Claude. */
  private courtDe(n: Noeud) { return n.nom.replace('Claude de ', '') }
  private chef(n: Noeud, a: Atelier, t: number) {
    const { c, k } = this, { x, y } = CHEF, geste: Geste = n.actif ? gesteDe(n.detail, n.geste) : 'attendre'
    c.save(); c.translate(x, y); c.scale(1.2, 1.2)
    const dessiner = () => this.gens.assis(modeleChef(a.rang), geste, n.actif ? t / 1000 : 0.5, n.actif, this.petit)
    this.contour(n.id, dessiner)
    this.fondre(n.actif ? 1 : 0.6, dessiner)
    c.restore()
    c.globalAlpha = 1
    this.viser(n.id, detailDe(n), x, y - 16, 24)
    const px = 14 / Math.min(1, Math.max(this.vue.z, 0.62)), gx = x + 74, r = px * 1.05, max = a.l - gx - 2 * r - 34, ty = 46
    c.globalAlpha = n.actif ? 1 : 0.6
    this.portrait(n.personne!, gx + r, ty + px * 0.7, r)
    c.globalAlpha = 1
    if (n.echec) this.alerte(gx + r * 1.75, ty + px * 1.4, r * 0.5)
    else if (n.actif) this.rond(gx + r * 1.75, ty + px * 1.45, r * 0.3, k.vert, k.champ, 2)
    this.ecrire(this.courtDe(n), gx + 2 * r + 9, ty, px, 650, n.actif ? k.encre : k.doux, max, 'left')
    this.ecrire(detailDe(n), gx + 2 * r + 9, ty + px * 1.4, px * 0.93, 450, k.doux, max, 'left')
  }
  /** De près, le nom et l'action ; de loin, le nom entier sur deux lignes. */
  private etiquette(nom: string, detail: string, x: number, y: number, max: number) {
    const { k } = this, px = 13 / Math.min(1, Math.max(this.vue.z, 0.62))
    if (this.vue.z >= 1.05) {
      this.ecrire(nom, x, y, px, 600, k.encre, max)
      return this.ecrire(detail, x, y + px * 1.3, px * 0.94, 450, k.doux, max)
    }
    const [un, deux] = this.couper(nom, px, 600, max)
    this.ecrire(un, x, y, px, 600, k.encre, max)
    if (deux) this.ecrire(deux, x, y + px * 1.15, px, 600, k.encre, max)
  }
  private marcheur(o: Ouvrier, rang: number, t: number) {
    const { c } = this, droite = Math.sin(o.angle), vue: Vue = Math.abs(droite) > 0.7 ? 'cote' : Math.cos(o.angle) > 0 ? 'dos' : 'face'
    c.globalAlpha = o.visible
    c.save(); c.translate(o.x, o.y)
    const dessiner = () => this.gens.debout(modele(rang, o.numero), vue, droite < 0 ? -1 : 1, o.pas / 9, !o.pause && !!o.vers, t / 1000, o.charge ? this.petit : undefined)
    this.contour(o.id, dessiner)
    c.globalAlpha = 1
    this.fondre(o.visible, dessiner)
    c.restore()
    c.globalAlpha = 1
    this.viser(o.id, o.nom, o.x, o.y - 22, 20)
  }

  /** Un texte sur deux lignes au plus, coupé entre deux mots. */
  private couper(texte: string, px: number, gras: number, max: number): [string, string] {
    const mots = texte.split(' ')
    let un = mots.shift()!
    while (mots.length && this.large(`${un} ${mots[0]}`, px, gras) <= max) un += ` ${mots.shift()}`
    return [un, mots.join(' ')]
  }
}

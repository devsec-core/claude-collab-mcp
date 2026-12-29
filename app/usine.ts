import { Atelier, CHEF, CIRCUIT, POSTE, allee, hauteurPour, largeurPour, siege, type Lieu, type Ouvrier, type Place } from '../lib/atelier.ts'
import { detailDe, gesteDe, nomDe, type Geste, type Lien, type Noeud } from '../lib/graphe.ts'
import { dire, direActivite, tr } from '../lib/langue.ts'
import { modele, modeleChef } from '../lib/personnages.ts'
import type { Etat } from '../lib/taches.ts'
import { Personnage, type Vue } from './personnage.ts'
import { Scene, type Bornes } from './scene.ts'

/**
 * Le même travail vu comme une usine. Un atelier par personne, un ouvrier par agent
 * réellement lancé, un colis par tâche. Personne ne bouge sans qu'un Claude l'ait signalé.
 */
/** `x` et `y` : le chemin qu'il lui reste à glisser jusqu'à sa case. */
type Colis = Lieu & { id: string; nom: string; etat: Etat; personne?: number; cachee: boolean }

const ECART = 20, COLONNES = 3, LIGNE = 168, CASE = 46, TITRE = 40, ENTETE = 40
const zones: [Etat, string][] = [['a-faire', 'À faire'], ['en-cours', 'En cours'], ['a-valider', 'À valider'], ['termine', 'Terminées']]

export class Usine extends Scene {
  private readonly gens = new Personnage(this.c, this.k)
  private chefs: Noeud[] = []
  private projet: Noeud | null = null
  private ateliers = new Map<number, Atelier>()
  private caisses = new Map<string, Colis>()
  private feuilles = new Map<string, Noeud[]>()
  private neuves = new Map<string, number>()
  private colis: { de: string; vers: string; debut: number }[] = []
  private cibles: (Lieu & { id: string; nom: string; r: number; ici?: boolean })[] = []
  private vignettes = new WeakMap<Ouvrier, { toile: HTMLCanvasElement; cle: string }>()
  private foule = false
  private tours = 0
  private pret = false
  private empile = false
  private ligne = 1
  private surplus: number[] = [0, 0, 0, 0]

  private anciennes = 0
  donner(noeuds: Noeud[], liens: Lien[], personnes: number[], anciennes: number) {
    this.anciennes = anciennes
    this.chargerPhotos(personnes)
    this.chefs = noeuds.filter((n) => n.genre === 'claude')
    this.projet = noeuds.find((n) => n.genre === 'projet') ?? null
    const parIci = new Map(noeuds.map((n) => [n.id, n])), direct = !this.pret || !this.anime
    for (const id of this.ateliers.keys()) if (!this.chefs.some((n) => n.personne === id)) this.ateliers.delete(id)
    for (const n of this.chefs) if (!this.ateliers.has(n.personne!)) {
      const pris = new Set([...this.ateliers.values()].map((a) => a.rang))
      let rang = 0
      while (pris.has(rang)) rang++
      this.ateliers.set(n.personne!, new Atelier(rang))
    }

    this.feuilles.clear()
    for (const l of liens) if (l.genre === 'modifie') this.feuilles.set(l.a, [...(this.feuilles.get(l.a) ?? []), parIci.get(l.b)!].slice(-4))

    const agents = noeuds.filter((n) => n.genre === 'agent' && this.ateliers.has(n.personne!))
    // Ceux qui auront besoin d'un établi, pour bâtir avant de les faire entrer.
    const venus = new Map<number, number>()
    for (const n of agents) {
      const o = this.ateliers.get(n.personne!)!.gens.get(n.id)
      if (n.actif && !o?.place) venus.set(n.personne!, (venus.get(n.personne!) ?? 0) + 1)
    }
    const avant = new Map([...this.caisses.values()].map((b) => [b.id, this.placeDe(b)]))
    this.lireTaches(noeuds, liens)
    this.planifier(venus)

    for (const n of agents) {
      const a = this.ateliers.get(n.personne!)!, o = a.gens.get(n.id)
      const infos = { nom: n.nom, detail: n.detail, parent: liens.find((l) => l.genre === 'delegue' && l.b === n.id)?.a ?? `claude:${n.personne}` }
      if (!o) { if (n.actif) a.accueillir(n.id, infos, direct); continue }
      Object.assign(o, infos)
      if (n.actif) a.rappeler(o); else a.renvoyer(o)
    }
    for (const a of this.ateliers.values()) for (const o of [...a.gens.values()]) {
      if (!parIci.has(o.id)) a.renvoyer(o)
      if (this.anime) continue
      if (o.sort) a.gens.delete(o.id)
      else if (o.place) Object.assign(o, siege(o.place), { etat: 'assis', buts: [], de: null, vers: null, pause: 0, charge: false, angle: 0 })
    }
    for (const b of this.caisses.values()) {
      const a = avant.get(b.id), p = this.placeDe(b)
      if (a && this.anime) { b.x = a.x - p.x; b.y = a.y - p.y }
    }
    this.pret = true
  }
  private lireTaches(noeuds: Noeud[], liens: Lien[]) {
    const taches = noeuds.filter((n) => n.genre === 'tache'), ici = new Set(taches.map((n) => n.id))
    for (const id of this.caisses.keys()) if (!ici.has(id)) this.caisses.delete(id)
    for (const n of taches) {
      const qui = liens.find((l) => l.b === n.id && (l.genre === 'travaille' || l.genre === 'confiee'))
      const suite = { nom: n.nom, etat: n.etat!, personne: qui ? Number(qui.a.split(':')[1]) : undefined }
      const deja = this.caisses.get(n.id)
      if (deja) Object.assign(deja, suite)
      else this.caisses.set(n.id, { id: n.id, x: 0, y: 0, cachee: false, ...suite })
    }
  }

  passer(de: string, vers: string, retard: number) {
    const debut = performance.now() + retard
    if (vers.startsWith('fichier:')) this.neuves.set(vers, debut)
    else if (this.anime && !vers.startsWith('agent:') && !de.startsWith('agent:')) this.colis.push({ de, vers, debut })
  }

  // Plan de l'usine. Les lieux d'un atelier se comptent depuis son coin, pour que ses occupants le suivent quand il bouge.
  private liste() { return this.chefs.map((n) => this.ateliers.get(n.personne!)!) }
  private salle(personne: number): Lieu {
    const i = Math.max(0, this.chefs.findIndex((n) => n.personne === personne)), avant = this.liste().slice(0, i)
    return this.empile ? { x: 0, y: avant.reduce((s, a) => s + a.h + ECART, 0) } : { x: avant.reduce((s, a) => s + a.l + ECART, 0), y: 0 }
  }
  private ici(personne: number, p: Lieu): Lieu { const s = this.salle(personne); return { x: s.x + p.x, y: s.y + p.y } }
  private tapis() {
    const l = this.liste(), larg = Math.max(...l.map((a) => a.l)), haut = Math.max(...l.map((a) => a.h)), trous = (l.length - 1) * ECART
    return this.empile ? { x: larg + ECART, y: 0, l: LIGNE, h: l.reduce((s, a) => s + a.h, trous) }
      : { x: 0, y: haut + ECART, l: l.reduce((s, a) => s + a.l, trous), h: ENTETE + 10 + this.ligne * CASE }
  }
  private zone(i: number) {
    const t = this.tapis(), e = 12, l = (t.l - 3 * e) / 4, h = (t.h - 3 * e) / 4
    return this.empile ? { x: t.x, y: t.y + i * (h + e), l: t.l, h } : { x: t.x + i * (l + e), y: t.y, l, h: t.h }
  }
  protected bornes(): Bornes | null {
    if (!this.pret || !this.chefs.length) return null
    const t = this.tapis()
    return { x0: -8, y0: -TITRE, x1: t.x + t.l + 8, y1: t.y + t.h + 8 }
  }

  protected disposer() { if (this.pret) this.planifier(new Map()) }
  /** Choisit le nombre d'établis qui se lit le mieux à l'écran, sans jamais déplacer quelqu'un d'assis. */
  private planifier(venus: Map<number, number>) {
    const l = this.liste(), n = l.length
    if (!n) return
    const monde = this.chefs.map((x, i) => l[i].places().length + (venus.get(x.personne!) ?? 0))
    const marche = l.some((a) => a.bouge()), occupes = l.map((a) => a.places())
    const parZone = zones.map(([e]) => [...this.caisses.values()].filter((c) => c.etat === e).length)
    const min = Math.max(COLONNES, ...occupes.flat().map((p) => p.c + 1), marche ? l[0].colonnes : 0)
    const essai = (empile: boolean, colonnes: number) => {
      let rangees = l.map((a, i) => Math.max(1, Math.ceil(monde[i] / colonnes), ...occupes[i].map((p) => p.r + 1), marche ? a.rangees : 0))
      if (!empile) rangees = rangees.map(() => Math.max(...rangees))
      const L = largeurPour(colonnes), H = rangees.map(hauteurPour), total = n * L + (n - 1) * ECART
      const ligne = Math.min(3, Math.max(1, ...parZone.map((z) => Math.ceil(z / Math.floor(((total - 36) / 4 - 12) / CASE)))))
      const [x1, y1] = empile ? [L + ECART + LIGNE, H.reduce((s, h) => s + h + ECART, -ECART)] : [total, H[0] + ECART + ENTETE + 10 + ligne * CASE]
      return { empile, colonnes, rangees, ligne, z: this.echelle({ x0: -8, y0: -TITRE, x1: x1 + 8, y1: y1 + 8 }) }
    }
    let plan = essai(this.empile, Math.max(min, l[0].colonnes))
    // On ne déménage que si on y gagne vraiment.
    for (const e of [false, true]) for (let c = min; c <= Math.max(min, ...monde); c++) { const p = essai(e, c); if (p.z > plan.z * 1.06) plan = p }
    const direct = !this.pret || !this.anime || plan.empile !== this.empile
    this.empile = plan.empile; this.ligne = plan.ligne
    l.forEach((a, i) => a.prevoir(plan.colonnes, plan.rangees[i], direct || !a.l))
    this.ranger()
  }
  private ranger() {
    zones.forEach(([e], i) => {
      const z = this.zone(i), max = Math.floor((z.l - 12) / CASE) * Math.max(1, Math.floor((z.h - ENTETE) / CASE))
      const l = [...this.caisses.values()].filter((c) => c.etat === e)
      this.surplus[i] = Math.max(0, l.length - max)
      l.forEach((c, j) => { c.cachee = j >= max })
    })
  }
  private placeDe(c: Colis): Lieu {
    const i = zones.findIndex(([e]) => e === c.etat), z = this.zone(i), n = Math.max(1, Math.floor((z.l - 12) / CASE))
    const j = [...this.caisses.values()].filter((x) => x.etat === c.etat).indexOf(c)
    return { x: z.x + 10 + CASE / 2 + (j % n) * CASE + c.x, y: z.y + ENTETE + 2 + CASE / 2 + Math.floor(j / n) * CASE + c.y }
  }

  protected avancer() {
    if (!this.pret) return
    const l = this.liste(), taille = () => l.reduce((s, a) => s + a.l + a.h, 0), avant = taille()
    let monde = 0, reste = 0
    for (const a of l) { monde += a.gens.size; a.avancer(); reste += a.gens.size }
    if (reste < monde) this.planifier(new Map())
    else if (taille() !== avant) this.ranger()
    for (const b of this.caisses.values()) { b.x *= this.anime ? 0.94 : 0; b.y *= this.anime ? 0.94 : 0 }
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
    this.titre()
    for (const n of this.chefs) this.atelier(n, t)
    this.production(t)
    this.transports()
    c.globalAlpha = 1
    const s = this.cibles.find((x) => x.id === this.choisi)
    if (s) this.rond(s.x, s.y, s.r + 5, undefined, k.accent, 2)
    const q = this.cibles.find((x) => x.id === this.survol) ?? (s && !s.id.startsWith('claude:') ? s : undefined)
    if (q) this.bulle(q.nom, q.x, q.y - q.r - 6)
  }
  private titre() {
    if (!this.projet) return
    const px = 17 / Math.min(1, Math.max(this.vue.z, 0.6)), l = Math.min(420, this.large(this.projet.nom, px, 650))
    this.ecrire(this.projet.nom, 2, -20, px, 650, this.k.encre, 420, 'left')
    this.cibles.push({ id: 'projet', nom: detailDe(this.projet), x: 2 + l / 2, y: -20, r: 18 })
  }

  private atelier(n: Noeud, t: number) {
    const { c, k } = this, a = this.ateliers.get(n.personne!)!, s = this.salle(n.personne!)
    c.save(); c.translate(s.x, s.y)
    this.cadre(0, 2, a.l, a.h, 18, k.trait)
    this.cadre(0, 0, a.l, a.h, 18, n.actif ? k.champ : k.cote, k.trait, 1.5)
    this.allees(a, n.actif)
    const gens = [...a.gens.values()], prises = new Map(gens.flatMap((o) => (o.place ? [[`${o.place.c}:${o.place.r}`, o] as const] : [])))
    this.chef(n, a, t)
    // Du fond vers l'avant : ceux de devant cachent ceux de derrière.
    const plans: [number, () => void][] = gens.filter((o) => o.etat === 'marche').map((o) => [o.y - 0.5, () => this.marcheur(o, a.rang, t)])
    for (let r = 0; r < a.rangees; r++) for (let i = 0; i < a.colonnes; i++) if (a.bati({ c: i, r })) plans.push([siege({ c: i, r }).y, () => this.poste({ c: i, r }, prises.get(`${i}:${r}`), a.rang, t)])
    for (const [, dessin] of plans.sort((x, y) => x[0] - y[0])) dessin()
    c.restore()
    for (const q of this.cibles) if (q.ici) { q.x += s.x; q.y += s.y; q.ici = false }
  }
  /** Une cible comptée depuis le coin de l'atelier. */
  private viser(id: string, nom: string, x: number, y: number, r: number) { this.cibles.push({ id, nom, x, y, r, ici: true }) }
  /** Le circuit que tout le monde suit, dessiné au sol. */
  private allees(a: Atelier, vif: boolean) {
    const { c, k } = this, g = CIRCUIT.gauche, m = 18
    c.save()
    c.beginPath(); c.roundRect(0, 0, a.l, a.h, 18); c.clip()
    this.cadre(g - m, CIRCUIT.haut - m, a.l - 2 * (g - m), a.h, 14, vif ? k.cote : k.gris)
    for (let r = 0; r < a.rangees && allee(r) < a.h; r++) {
      const y = (r ? allee(r - 1) : CIRCUIT.haut) + m
      this.cadre(g + m, y, a.l - 2 * (g + m), allee(r) - m - y, 12, vif ? k.champ : k.cote)
    }
    c.restore()
  }
  private readonly petit = (x: number, y: number) => this.gens.caisse(x, y, 13)
  private poste(p: Place, o: Ouvrier | undefined, rang: number, t: number) {
    const { x, y } = siege(p), assis = o?.etat === 'assis', { c } = this, geste = assis && !o.buts.length ? gesteDe(o.detail) : 'attendre'
    c.save(); c.translate(x, y)
    if (!assis || o.visible < 0.98) { c.globalAlpha = o ? 1 : 0.55; this.gens.assis(null, geste, 0, false, this.petit) }
    if (assis) {
      const dessiner = () => this.gens.assis(modele(rang, o.numero), geste, t / 1000, true, this.petit)
      c.globalAlpha = o.visible
      if (this.foule) this.vignette(o, `${rang}:${o.numero}:${geste}`, dessiner); else dessiner()
    }
    c.restore()
    c.globalAlpha = 1
    if (!assis) return
    this.viser(o.id, o.nom, x, y - 14, 20)
    this.papiers(o.id, x + 34, y + 11)
    c.globalAlpha = o.visible
    this.etiquette(o.nom, direActivite(o.detail), x, y + 43, POSTE - 10)
    c.globalAlpha = 1
  }
  /** Quand ils sont nombreux, chacun est redessiné une image sur quatre et recopié le reste du temps. */
  private vignette(o: Ouvrier, cle: string, dessiner: () => void) {
    const { c } = this, m = c.getTransform(), z = m.a, l = Math.ceil(96 * z), h = Math.ceil(84 * z)
    let v = this.vignettes.get(o)
    if (!v) { v = { toile: document.createElement('canvas'), cle: '' }; this.vignettes.set(o, v) }
    const k = `${cle}:${l}:${h}:${this.k.champ}`
    if (v.cle !== k || (this.tours + o.numero) % 4 === 0) {
      if (v.toile.width !== l || v.toile.height !== h) { v.toile.width = l; v.toile.height = h }
      const x = v.toile.getContext('2d')!
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l, h); x.setTransform(z, 0, 0, z, 48 * z, 50 * z)
      this.gens.sur(x, dessiner)
      v.cle = k
    }
    c.drawImage(v.toile, -48, -50, l / z, h / z)
  }
  private chef(n: Noeud, a: Atelier, t: number) {
    const { c, k } = this, { x, y } = CHEF, geste: Geste = n.actif ? gesteDe(n.detail) : 'attendre'
    c.globalAlpha = n.actif ? 1 : 0.6
    c.save(); c.translate(x, y); c.scale(1.2, 1.2)
    this.gens.assis(modeleChef(a.rang), geste, n.actif ? t / 1000 : 0.5, n.actif, this.petit)
    c.restore()
    c.globalAlpha = 1
    this.viser(n.id, detailDe(n), x, y - 16, 24)
    this.papiers(n.id, x + 41, y + 13)
    const px = 14 / Math.min(1, Math.max(this.vue.z, 0.62)), gx = x + 74, r = px * 1.05, max = a.l - gx - 2 * r - 34, ty = 46
    c.globalAlpha = n.actif ? 1 : 0.6
    this.portrait(n.personne!, gx + r, ty + px * 0.7, r)
    c.globalAlpha = 1
    if (n.actif) this.rond(gx + r * 1.75, ty + px * 1.45, r * 0.3, k.vert, k.champ, 2)
    this.ecrire(nomDe(n), gx + 2 * r + 9, ty, px, 650, n.actif ? k.encre : k.doux, max, 'left')
    this.ecrire(detailDe(n), gx + 2 * r + 9, ty + px * 1.4, px * 0.93, 450, k.doux, max, 'left')
  }
  /** De près, le nom et l'action ; de loin, le nom entier sur deux lignes. */
  private etiquette(nom: string, detail: string, x: number, y: number, max: number) {
    const { k } = this, px = 13 / Math.min(1, Math.max(this.vue.z, 0.62))
    if (this.vue.z >= 0.8) {
      this.ecrire(nom, x, y, px, 600, k.encre, max)
      return this.ecrire(detail, x, y + px * 1.3, px * 0.94, 450, k.doux, max)
    }
    const mots = nom.split(' ')
    let un = mots.shift()!
    while (mots.length && this.large(`${un} ${mots[0]}`, px, 600) <= max) un += ` ${mots.shift()}`
    this.ecrire(un, x, y, px, 600, k.encre, max)
    if (mots.length) this.ecrire(mots.join(' '), x, y + px * 1.15, px, 600, k.encre, max)
  }
  private papiers(auteur: string, x: number, y: number) {
    const { c, k } = this, ici = performance.now();
    (this.feuilles.get(auteur) ?? []).forEach((n, i) => {
      const px = x + (i % 2) * 7 - 3, py = y - 6 + i * 4, neuf = (ici - (this.neuves.get(n.id) ?? -1e9)) / 900
      const g = neuf >= 0 && neuf < 1 ? 1 + Math.sin(neuf * Math.PI) * 0.7 : 1
      c.save(); c.translate(px, py); c.rotate((i - 1.5) * 0.12); c.scale(g, g)
      this.cadre(-7, -9, 14, 18, 2, k.fond, neuf >= 0 && neuf < 1 ? k.accent : k.bord, 1.25)
      c.strokeStyle = k.bord; c.beginPath(); c.moveTo(-4, -4); c.lineTo(4, -4); c.moveTo(-4, 0); c.lineTo(4, 0); c.stroke()
      c.restore()
      this.viser(n.id, detailDe(n), px, py, 7)
    })
  }

  private marcheur(o: Ouvrier, rang: number, t: number) {
    const { c } = this, droite = Math.sin(o.angle), vue: Vue = Math.abs(droite) > 0.7 ? 'cote' : Math.cos(o.angle) > 0 ? 'dos' : 'face'
    c.globalAlpha = o.visible
    c.save(); c.translate(o.x, o.y)
    this.gens.debout(modele(rang, o.numero), vue, droite < 0 ? -1 : 1, o.pas / 9, !o.pause && !!o.vers, t / 1000, o.charge ? this.petit : undefined)
    c.restore()
    c.globalAlpha = 1
    this.viser(o.id, o.nom, o.x, o.y - 22, 20)
  }

  private production(t: number) {
    const { c, k } = this, roule = this.chefs.some((n) => n.actif), px = 13 / Math.min(1, Math.max(this.vue.z, 0.7))
    zones.forEach(([etat, nom], i) => {
      const q = this.zone(i), n = [...this.caisses.values()].filter((x) => x.etat === etat).length
      this.cadre(q.x, q.y + 2, q.l, q.h, 14, k.trait)
      this.cadre(q.x, q.y, q.l, q.h, 14, k.champ)
      // Le tapis n'avance que si quelqu'un travaille.
      c.save(); c.clip()
      c.fillStyle = k.cote; c.fillRect(q.x, q.y + ENTETE - 4, q.l, q.h)
      c.strokeStyle = k.trait; c.lineWidth = 1.5; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath()
      const d = roule ? (t / 70) % 26 : 0, y0 = q.y + ENTETE + 2, m = (y0 + q.y + q.h) / 2 - 2
      if (this.empile) for (let y = y0 - 26 + d; y < q.y + q.h; y += 26) { const x = q.x + q.l / 2; c.moveTo(x - 7, y); c.lineTo(x, y + 6); c.lineTo(x + 7, y) }
      else for (let x = q.x - 26 + d; x < q.x + q.l; x += 26) { c.moveTo(x, m - 7); c.lineTo(x + 6, m); c.lineTo(x, m + 7) }
      c.stroke()
      c.fillStyle = k.champ; c.fillRect(q.x, q.y, q.l, ENTETE - 4)
      c.restore()
      this.cadre(q.x, q.y, q.l, q.h, 14, undefined, k.trait, 1.5)
      this.pastille(q.x + 18, q.y + 18, 6.5, etat)
      const total = n + (etat === 'termine' ? this.anciennes : 0), vues = n - this.surplus[i], compte = vues < total ? tr('{0} sur {1}', vues, total) : String(total), place = q.l - 32 - this.large(compte, px, 450) - 20
      this.ecrire(dire(nom), q.x + 32, q.y + 19, px, 600, k.encre, place, 'left')
      this.ecrire(compte, q.x + q.l - 13, q.y + 19, px, 450, k.doux, Infinity, 'right')
    })
    for (const b of this.caisses.values()) {
      if (b.cachee) continue
      const { x, y } = this.placeDe(b)
      this.cadre(x - 17, y - 15, 34, 34, 9, k.trait)
      this.cadre(x - 17, y - 17, 34, 34, 9, k.champ, k.bord, 1.25)
      this.ecrire(b.id.split(':')[1], x, y + 0.5, 13, 600, k.encre)
      if (b.personne) { this.rond(x + 14, y + 13, 9, k.champ); this.portrait(b.personne, x + 14, y + 13, 7.5) }
      this.cibles.push({ id: b.id, nom: b.nom, x, y, r: 21 })
    }
  }
  private transports() {
    const t = performance.now()
    this.colis = this.colis.filter((q) => t - q.debut < 1500)
    for (const q of this.colis) {
      const ou = (id: string): Lieu | undefined => id.startsWith('claude:') ? this.ici(Number(id.split(':')[1]), CHEF) : this.cibles.find((x) => x.id === id)
      const a = ou(q.de), b = ou(q.vers), v = (t - q.debut) / 1500
      if (!a || !b || v < 0) continue
      const e = v < 0.5 ? 2 * v * v : 1 - (2 - 2 * v) ** 2 / 2, haut = Math.sin(e * Math.PI)
      this.gens.caisse(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - haut * 26, 18 + haut * 8)
    }
  }
}

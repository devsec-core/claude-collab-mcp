import { Atelier, CHEF, CIRCUIT, POSTE, allee, hauteurPour, largeurPour, siege, type Lieu, type Ouvrier, type Place } from '../lib/atelier.ts'
import { detailDe, gesteDe, nomDe, type Geste, type Lien, type Noeud } from '../lib/graphe.ts'
import { dire, direActivite, tr } from '../lib/langue.ts'
import type { Etat } from '../lib/taches.ts'
import { Scene, type Bornes } from './scene.ts'

/**
 * Le même travail vu comme une usine, du dessus. Un atelier par personne, un ouvrier par agent
 * réellement lancé, un colis par tâche. Personne ne bouge sans qu'un Claude l'ait signalé.
 */
/** `x` et `y` : le chemin qu'il lui reste à glisser jusqu'à sa case. */
type Colis = Lieu & { id: string; nom: string; etat: Etat; personne?: number; cachee: boolean }

const ECART = 20, COLONNES = 3, LIGNE = 168, CASE = 46, TITRE = 40, ENTETE = 40
const zones: [Etat, string][] = [['a-faire', 'À faire'], ['en-cours', 'En cours'], ['a-valider', 'À valider'], ['termine', 'Terminées']]

export class Usine extends Scene {
  private chefs: Noeud[] = []
  private projet: Noeud | null = null
  private ateliers = new Map<number, Atelier>()
  private caisses = new Map<string, Colis>()
  private feuilles = new Map<string, Noeud[]>()
  private neuves = new Map<string, number>()
  private colis: { de: string; vers: string; debut: number }[] = []
  private cibles: (Lieu & { id: string; nom: string; r: number; ici?: boolean })[] = []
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
    for (const n of this.chefs) if (!this.ateliers.has(n.personne!)) this.ateliers.set(n.personne!, new Atelier())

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
    for (let r = 0; r < a.rangees; r++) for (let i = 0; i < a.colonnes; i++) if (a.bati({ c: i, r })) this.poste({ c: i, r }, prises.get(`${i}:${r}`), t)
    this.chef(n, a, t)
    for (const o of gens.sort((x, y) => x.y - y.y)) if (o.etat !== 'dehors') this.ouvrier(o, t)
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
  private poste(p: Place, o: Ouvrier | undefined, t: number) {
    const { x, y } = siege(p), la = o?.etat === 'assis', { c } = this
    c.globalAlpha = o ? 1 : 0.55
    this.table(x, y - 30, 88, 34)
    c.globalAlpha = 1
    if (!o || !la) return
    c.globalAlpha = o.visible
    if (!o.buts.length) this.materiel(gesteDe(o.detail), x - 12, y - 30, t, true)
    this.papiers(o.id, x + 32, y - 30)
    c.globalAlpha = o.visible
    this.etiquette(o.nom, direActivite(o.detail), x, y + 25, POSTE - 10)
    c.globalAlpha = 1
  }
  private chef(n: Noeud, a: Atelier, t: number) {
    const { c, k } = this, { x, y } = CHEF, geste: Geste = n.actif ? gesteDe(n.detail) : 'attendre'
    this.table(x, y + 40, 128, 34)
    this.materiel(geste, x - 14, y + 40, t, n.actif)
    this.papiers(n.id, x + 46, y + 40)
    c.globalAlpha = n.actif ? 1 : 0.6
    this.bras(x, y, Math.PI, geste, t, 1.15)
    c.beginPath(); c.ellipse(x, y - 2, 24, 12, 0, 0, 7); c.fillStyle = k.encre; c.fill()
    this.rond(x, y, 18, k.champ, n.actif ? k.encre : k.bord, 1.5)
    this.portrait(n.personne!, x, y, 16)
    c.globalAlpha = 1
    if (n.actif) this.rond(x + 14, y - 12, 5, k.vert, k.champ, 2)
    this.viser(n.id, detailDe(n), x, y, 22)
    const px = 14 / Math.min(1, Math.max(this.vue.z, 0.62)), gx = x + 80, max = a.l - gx - 24
    this.ecrire(nomDe(n), gx, 38, px, 650, n.actif ? k.encre : k.doux, max, 'left')
    this.ecrire(detailDe(n), gx, 38 + px * 1.4, px * 0.93, 450, k.doux, max, 'left')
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
  private table(x: number, y: number, l: number, h: number) {
    this.cadre(x - l / 2, y - h / 2 + 2, l, h, 9, this.k.trait)
    this.cadre(x - l / 2, y - h / 2, l, h, 9, this.k.champ, this.k.trait, 1.5)
  }

  /** L'outil posé sur l'établi dépend de ce que Claude Code vient réellement d'utiliser. */
  private materiel(g: Geste, x: number, y: number, t: number, vif: boolean) {
    const { c, k } = this, s = vif ? t / 1000 : 0
    c.lineCap = 'round'
    if (g === 'ecrire') {
      this.cadre(x - 13, y - 13, 26, 26, 3, k.fond, k.bord)
      const n = (s * 0.9) % 4
      c.strokeStyle = k.encre; c.lineWidth = 2
      for (let i = 0; i < 4; i++) { const v = Math.min(1, Math.max(0, n - i)); if (v > 0) { c.beginPath(); c.moveTo(x - 8, y - 7 + i * 5); c.lineTo(x - 8 + 16 * v * (i === 3 ? 0.6 : 1), y - 7 + i * 5); c.stroke() } }
    } else if (g === 'lire') {
      this.cadre(x - 19, y - 12, 38, 24, 3, k.fond, k.bord)
      c.strokeStyle = k.bord; c.lineWidth = 1.5
      for (const d of [-15, 4]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x + d, y - 6 + i * 6); c.lineTo(x + d + 11, y - 6 + i * 6); c.stroke() }
      const f = Math.cos(((s * 0.5) % 1) * Math.PI) // la page qui tourne
      c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x + 18 * f, y - 10); c.lineTo(x + 18 * f, y + 10); c.lineTo(x, y + 12); c.closePath(); c.fillStyle = k.gris; c.fill(); c.stroke()
    } else if (g === 'chercher') {
      for (let i = 0; i < 4; i++) this.cadre(x - 25 + i * 13, y - 11, 11, 22, 2, k.gris, k.bord)
      const lx = x - 1 + Math.sin(s * 1.6) * 18
      c.strokeStyle = k.encre; c.lineWidth = 3
      c.beginPath(); c.moveTo(lx + 5, y + 5); c.lineTo(lx + 11, y + 11); c.stroke()
      this.rond(lx, y, 7, undefined, k.encre, 2.5)
    } else if (g === 'web') {
      this.rond(x, y, 12, k.fond, k.encre, 2)
      for (let i = 0; i < 3; i++) { const r = Math.abs(Math.cos(s * 0.9 + i * Math.PI / 3)) * 12; c.beginPath(); c.ellipse(x, y, r, 12, 0, 0, 7); c.strokeStyle = k.bord; c.lineWidth = 1.25; c.stroke() }
      c.beginPath(); c.moveTo(x - 12, y); c.lineTo(x + 12, y); c.stroke()
    } else if (g === 'lancer') {
      this.cadre(x - 26, y - 13, 52, 26, 5, k.gris, k.bord)
      this.roue(x - 11, y, 9, s * 1.8); this.roue(x + 8, y, 7, -s * 2.3 + 0.3)
      this.rond(x + 21, y - 7, 2.5, vif && Math.sin(s * 6) > 0 ? k.accent : k.bord)
    } else if (g === 'confier') this.caisse(x, y, 20)
  }
  private roue(x: number, y: number, r: number, a: number) {
    const { c, k } = this
    c.strokeStyle = k.encre; c.lineWidth = 3
    for (let i = 0; i < 4; i++) { const b = a + i * Math.PI / 4; c.beginPath(); c.moveTo(x - Math.cos(b) * r, y - Math.sin(b) * r); c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); c.stroke() }
    this.rond(x, y, r * 0.68, k.encre); this.rond(x, y, r * 0.26, k.gris)
  }
  /** Un colis : une petite carte, comme les tâches du site. */
  private caisse(x: number, y: number, l: number) {
    this.cadre(x - l / 2, y - l / 2 + 1.5, l, l, l * 0.24, this.k.trait)
    this.cadre(x - l / 2, y - l / 2, l, l, l * 0.24, this.k.champ, this.k.encre, 1.5)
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

  private bras(x: number, y: number, angle: number, g: Geste, t: number, taille = 1) {
    const { c, k } = this, s = t / 1000
    const [gx, gy, dx, dy] = g === 'ecrire' ? [-6, -21, 5 + Math.sin(s * 9) * 5, -21] : g === 'chercher' ? [-9, -18, Math.sin(s * 1.6) * 14 + 4, -20]
      : g === 'lancer' ? [-10, -19 - Math.max(0, Math.sin(s * 5)) * 4, 10, -19 - Math.max(0, -Math.sin(s * 5)) * 4]
      : g === 'attendre' ? [-9, -9, 9, -9] : [-11, -20 + Math.sin(s * 2) * 1.5, 11, -20 - Math.sin(s * 2) * 1.5]
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(taille, taille)
    c.strokeStyle = k.encre; c.lineWidth = 4.5; c.lineCap = 'round'; c.lineJoin = 'round'
    c.beginPath(); c.moveTo(-12, 0); c.lineTo(-14, -8); c.lineTo(gx, gy); c.moveTo(12, 0); c.lineTo(14, -8); c.lineTo(dx, dy); c.stroke()
    this.rond(gx, gy, 3, k.champ, k.encre, 1.5); this.rond(dx, dy, 3, k.champ, k.encre, 1.5)
    c.restore()
  }
  private ouvrier(o: Ouvrier, t: number) {
    const { c, k } = this, marche = o.etat === 'marche', geste: Geste = marche || o.buts.length ? 'attendre' : gesteDe(o.detail)
    c.globalAlpha = o.visible
    c.save(); c.translate(o.x, o.y); c.rotate(o.angle)
    if (marche) {
      const e = o.pause ? 0 : Math.sin(o.pas / 8) * 6
      for (const [x, y] of [[-5, e], [5, -e]]) { c.beginPath(); c.ellipse(x, y, 3.5, 6, 0, 0, 7); c.fillStyle = k.bord; c.fill() }
      if (o.charge) this.caisse(0, -17, 15)
    }
    c.restore()
    this.bras(o.x, o.y, o.angle, geste, t)
    c.save(); c.translate(o.x, o.y); c.rotate(o.angle)
    c.beginPath(); c.ellipse(0, 1, 15, 8, 0, 0, 7); c.fillStyle = k.encre; c.fill()
    // Casque clair, visière devant
    c.beginPath(); c.ellipse(0, -5, 6.5, 5.5, 0, 0, 7); c.fillStyle = k.encre; c.fill()
    this.rond(0, 0, 8.5, k.champ, k.encre, 1.75)
    c.beginPath(); c.moveTo(0, -4.5); c.lineTo(0, 4.5); c.strokeStyle = k.encre; c.lineWidth = 1.75; c.lineCap = 'round'; c.stroke()
    c.restore()
    c.globalAlpha = 1
    this.viser(o.id, o.nom, o.x, o.y, 18)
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
      this.caisse(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - haut * 26, 18 + haut * 8)
    }
  }
}

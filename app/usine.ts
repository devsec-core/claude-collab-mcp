import { Atelier, CHEF, CIRCUIT, POSTE, allee, siege, type Lieu, type Ouvrier, type Place } from '../lib/atelier.ts'
import { detailDe, gesteDe, nomDe, type Geste, type Lien, type Noeud } from '../lib/graphe.ts'
import { dire, direActivite, tr } from '../lib/langue.ts'
import { modele, modeleChef } from '../lib/personnages.ts'
import { CASE, ENTETE, FICHE, LISIBLE, MARGE, TITRE, planifier, ranger, type Carre, type Plan, type Rangement } from '../lib/plan.ts'
import type { Etat } from '../lib/taches.ts'
import { Personnage, type Vue } from './personnage.ts'
import { Scene, type Bornes } from './scene.ts'

type Donnees = [noeuds: Noeud[], liens: Lien[], personnes: number[], anciennes: number]

/**
 * Le même travail vu comme une usine. Un atelier par personne, un ouvrier par agent
 * réellement lancé, un colis par tâche. Personne ne bouge sans qu'un Claude l'ait signalé.
 */
/** `x` et `y` : le chemin qu'il lui reste à glisser jusqu'à sa case. */
type Colis = Lieu & { id: string; nom: string; etat: Etat; personne?: number; cachee: boolean }

const COLONNES = 3, POP = 900, TRAJET = 1500
const glisser = (a: number, b: number) => (Math.abs(b - a) < 0.5 ? b : a + (b - a) * 0.09)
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
  private cibles: (Lieu & { id: string; nom: string; r: number; l?: number; ici?: boolean })[] = []
  private vignettes = new WeakMap<Ouvrier, { toile: HTMLCanvasElement; cle: string }>()
  private foule = false
  protected readonly lisible = LISIBLE
  private plan: Plan | null = null
  /** Les ateliers et les zones glissent jusqu'à leur place sur le plan. */
  private coins = new Map<number, Lieu>()
  private aires: Carre[] = []
  private rangements: Rangement[] = []
  private recu: Donnees | null = null
  /** Le visage de chaque agent, gardé quand tout le monde est rassis. */
  private visages = new Map<string, number>()
  private tours = 0
  private pret = false
  private surplus: number[] = [0, 0, 0, 0]

  private anciennes = 0
  donner(...recu: Donnees) {
    this.recu = recu
    // Plan caché, sur téléphone : rien à calculer avant qu'on l'ouvre.
    if (!this.l) return
    this.reveiller()
    const [noeuds, liens, personnes, anciennes] = recu
    this.anciennes = anciennes
    this.chargerPhotos(personnes)
    this.chefs = noeuds.filter((n) => n.genre === 'claude')
    this.projet = noeuds.find((n) => n.genre === 'projet') ?? null
    const parIci = new Map(noeuds.map((n) => [n.id, n])), direct = !this.pret || !this.anime
    for (const id of this.ateliers.keys()) if (!this.chefs.some((n) => n.personne === id)) { this.ateliers.delete(id); this.coins.delete(id) }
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
    const plan = this.plan, avant = new Map([...this.caisses.values()].map((b) => [b.id, this.placeDe(b)]))
    this.lireTaches(noeuds, liens)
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
    for (const b of this.caisses.values()) {
      const a = avant.get(b.id), p = this.placeDe(b)
      if (a && this.anime && this.plan?.cote === plan?.cote && this.plan?.grille === plan?.grille) { b.x = a.x - p.x; b.y = a.y - p.y }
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
    if (!this.l) return
    const debut = performance.now() + retard
    if (vers.startsWith('fichier:')) this.neuves.set(vers, debut)
    else if (this.anime && !vers.startsWith('agent:') && !de.startsWith('agent:')) this.colis.push({ de, vers, debut })
  }

  // Les lieux d'un atelier se comptent depuis son coin, pour que ses occupants le suivent quand il bouge.
  private liste() { return this.chefs.map((n) => this.ateliers.get(n.personne!)!) }
  private salle(personne: number): Lieu { return this.coins.get(personne) ?? { x: 0, y: 0 } }
  private ici(personne: number, p: Lieu): Lieu { const s = this.salle(personne); return { x: s.x + p.x, y: s.y + p.y } }
  protected bornes(): Bornes | null {
    return this.pret && this.plan && this.chefs.length ? { x0: -MARGE, y0: -TITRE, x1: this.plan.l + MARGE, y1: this.plan.h + MARGE } : null
  }
  /** De près : un atelier entier, un agent à son établi, ou la zone d'une tâche. */
  protected autour(id: string): Bornes | null {
    const b = this.caisses.get(id)
    if (b) {
      if (b.cachee) return null
      const p = this.placeDe(b)
      return { x0: p.x - 230, x1: p.x + 230, y0: p.y - 150, y1: p.y + 150 }
    }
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
      taches: zones.map(([e]) => this.pile(e).length), large: this.l, haut: this.h,
    }, ancien ?? undefined)
    // Un plan rangé autrement s'affiche d'un coup : rien ne traverse l'écran.
    const autre = !ancien || ancien.cote !== this.plan.cote || ancien.grille !== this.plan.grille || ancien.ou.length !== l.length
    if (autre) this.poser()
    const direct = !this.pret || !this.anime || autre
    l.forEach((a, i) => {
      const p = this.plan!, id = this.chefs[i].personne!
      if (direct || !this.coins.has(id)) this.coins.set(id, { x: p.ateliers[i].x, y: p.ateliers[i].y })
      a.prevoir(p.colonnes, p.rangees[i], direct || !a.l, p.reduits[i])
    })
    if (direct) this.aires = this.plan.zones.map((z) => ({ ...z }))
    this.rangements = this.plan.zones.map((z, i) => ranger(z, this.pile(zones[i][0]).length, zones[i][0] === 'a-valider'))
    zones.forEach(([e], i) => {
      const pile = this.pile(e)
      this.surplus[i] = Math.max(0, pile.length - this.rangements[i].max)
      pile.forEach((c, j) => { c.cachee = j >= this.rangements[i].max })
    })
  }
  private pile(e: Etat) { return [...this.caisses.values()].filter((c) => c.etat === e) }
  /** Le centre d'une tâche dans sa zone. */
  private placeDe(c: Colis): Lieu {
    const i = zones.findIndex(([e]) => e === c.etat), z = this.aires[i], g = this.rangements[i]
    if (!z || !g) return { x: c.x, y: c.y }
    const j = this.pile(c.etat).indexOf(c), haut = g.titres ? FICHE : CASE
    return { x: z.x + 6 + (j % g.parLigne + 0.5) * g.pas + c.x, y: z.y + ENTETE + (Math.floor(j / g.parLigne) + 0.5) * haut + c.y }
  }

  protected avancer() {
    if (!this.pret) return
    const l = this.liste()
    let monde = 0, reste = 0
    for (const a of l) { monde += a.gens.size; a.avancer(); reste += a.gens.size }
    if (reste < monde) this.planifier(new Map())
    this.chefs.forEach((n, i) => { const p = this.coins.get(n.personne!)!, but = this.plan!.ateliers[i]; p.x = glisser(p.x, but.x); p.y = glisser(p.y, but.y) })
    this.aires.forEach((z, i) => { const but = this.plan!.zones[i]; for (const k of ['x', 'y', 'l', 'h'] as const) z[k] = glisser(z[k], but[k]) })
    for (const b of this.caisses.values()) { b.x = Math.abs(b.x) < 0.5 || !this.anime ? 0 : b.x * 0.94; b.y = Math.abs(b.y) < 0.5 || !this.anime ? 0 : b.y * 0.94 }
  }
  protected vivant() {
    if (!this.pret) return false
    const l = this.liste(), t = performance.now()
    return this.colis.length > 0 || this.anime && this.chefs.some((n, i) => n.actif || l[i].gens.size > 0)
      || l.some((a) => a.bouge()) || [...this.neuves.values()].some((d) => t < d + POP) || [...this.caisses.values()].some((b) => b.x || b.y)
      || this.chefs.some((n, i) => { const p = this.coins.get(n.personne!)!, a = l[i], but = this.plan!.ateliers[i]; return p.x !== but.x || p.y !== but.y || Math.abs(a.l - but.l) + Math.abs(a.h - but.h) > 0.5 })
      || this.aires.some((z, i) => { const but = this.plan!.zones[i]; return z.x !== but.x || z.y !== but.y || z.l !== but.l || z.h !== but.h })
  }
  /** Hors de l'écran, rien n'est dessiné. */
  private dansVue(x: number, y: number, l: number, h: number) {
    const { x: vx, y: vy, z } = this.vue, gx = this.l / 2 + vx + x * z, gy = this.h / 2 + vy + y * z
    return gx < this.l && gy < this.h && gx + l * z > 0 && gy + h * z > 0
  }

  protected sous(p: Lieu) {
    return this.cibles.filter((q) => Math.abs(q.x - p.x) < (q.l ?? 0) && Math.abs(q.y - p.y) < q.r || Math.hypot(q.x - p.x, q.y - p.y) < Math.max(q.r, 12 / this.vue.z))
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

    const q = this.cibles.find((x) => x.id === this.survol) ?? (s && !s.id.startsWith('claude:') ? s : undefined)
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
  /** L'épaisseur du même trait, pour les cartes. */
  private get epais() { return 2.5 / this.vue.z }
  private titre() {
    if (!this.projet) return
    const px = 17 / Math.min(1, Math.max(this.vue.z, 0.6)), l = Math.min(420, this.large(this.projet.nom, px, 650))
    this.ecrire(this.projet.nom, 2, -20, px, 650, this.k.encre, 420, 'left')
    if (this.choisi === 'projet') this.cadre(2, -20 + px * 0.65, l, this.epais, 1, this.k.encre)
    this.cibles.push({ id: 'projet', nom: detailDe(this.projet), x: 2 + l / 2, y: -20, r: 18 })
  }

  private atelier(n: Noeud, t: number) {
    const { c, k } = this, a = this.ateliers.get(n.personne!)!, s = this.salle(n.personne!)
    if (!this.dansVue(s.x, s.y, a.l, a.h + 4)) return
    c.save(); c.translate(s.x, s.y)
    this.cadre(0, 2, a.l, a.h, 18, k.trait)
    this.cadre(0, 0, a.l, a.h, 18, n.actif ? k.champ : k.cote, k.trait, 1.5)
    if (a.reduit) {
      this.pause(n, a)
      if (n.id === this.choisi) this.cadre(0, 0, a.l, a.h, 18, undefined, k.encre, this.epais)
      c.restore()
      return this.replacer(s)
    }
    this.allees(a, n.actif)
    const gens = [...a.gens.values()], prises = new Map(gens.flatMap((o) => (o.place ? [[`${o.place.c}:${o.place.r}`, o] as const] : [])))
    this.chef(n, a, t)
    // Du fond vers l'avant : ceux de devant cachent ceux de derrière.
    const plans: [number, () => void][] = gens.filter((o) => o.etat === 'marche').map((o) => [o.y - 0.5, () => this.marcheur(o, a.rang, t)])
    for (let r = 0; r < a.rangees; r++) for (let i = 0; i < a.colonnes; i++) if (a.bati({ c: i, r }) && this.dansVue(s.x + siege({ c: i, r }).x - 80, s.y + siege({ c: i, r }).y - 70, 160, 150)) plans.push([siege({ c: i, r }).y, () => this.poste({ c: i, r }, prises.get(`${i}:${r}`), a.rang, t)])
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
    this.ecrire(nomDe(n), 62, y, px, 600, this.k.doux, a.l - 62 - place - 34, 'left')
    this.ecrire(detail, a.l - 18, y, px * 0.93, 450, this.k.doux, Infinity, 'right')
    this.viser(n.id, nomDe(n), 34, y, 24)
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
    const { x, y } = siege(p), assis = o?.etat === 'assis', { c } = this, geste = assis && !o.buts.length ? gesteDe(o.detail, o.geste) : 'attendre'
    c.save(); c.translate(x, y)
    if (!assis || o.visible < 0.98) { c.globalAlpha = o ? 1 : 0.55; this.gens.assis(null, geste, 0, false, this.petit) }
    if (assis) {
      const dessiner = () => this.gens.assis(modele(rang, o.numero), geste, t / 1000, true, this.petit)
      c.globalAlpha = o.visible
      this.contour(o.id, dessiner)
      if (this.foule) this.vignette(o, `${rang}:${o.numero}:${geste}`, dessiner); else dessiner()
    }
    c.restore()
    c.globalAlpha = 1
    if (!assis) return
    this.viser(o.id, o.nom, x, y - 14, 20)
    this.papiers(o.id, x + 34, y + 11)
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
  private chef(n: Noeud, a: Atelier, t: number) {
    const { c, k } = this, { x, y } = CHEF, geste: Geste = n.actif ? gesteDe(n.detail, n.geste) : 'attendre'
    c.globalAlpha = n.actif ? 1 : 0.6
    c.save(); c.translate(x, y); c.scale(1.2, 1.2)
    const dessiner = () => this.gens.assis(modeleChef(a.rang), geste, n.actif ? t / 1000 : 0.5, n.actif, this.petit)
    this.contour(n.id, dessiner)
    dessiner()
    c.restore()
    c.globalAlpha = 1
    this.viser(n.id, detailDe(n), x, y - 16, 24)
    this.papiers(n.id, x + 41, y + 13)
    const px = 14 / Math.min(1, Math.max(this.vue.z, 0.62)), gx = x + 74, r = px * 1.05, max = a.l - gx - 2 * r - 34, ty = 46
    c.globalAlpha = n.actif ? 1 : 0.6
    this.portrait(n.personne!, gx + r, ty + px * 0.7, r)
    c.globalAlpha = 1
    if (n.echec) this.alerte(gx + r * 1.75, ty + px * 1.4, r * 0.5)
    else if (n.actif) this.rond(gx + r * 1.75, ty + px * 1.45, r * 0.3, k.vert, k.champ, 2)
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
    const [un, deux] = this.couper(nom, px, 600, max)
    this.ecrire(un, x, y, px, 600, k.encre, max)
    if (deux) this.ecrire(deux, x, y + px * 1.15, px, 600, k.encre, max)
  }
  private papiers(auteur: string, x: number, y: number) {
    const { c, k } = this, ici = performance.now();
    (this.feuilles.get(auteur) ?? []).forEach((n, i) => {
      const px = x + (i % 2) * 7 - 3, py = y - 6 + i * 4, neuf = (ici - (this.neuves.get(n.id) ?? -1e9)) / POP
      const g = neuf >= 0 && neuf < 1 ? 1 + Math.sin(neuf * Math.PI) * 0.7 : 1
      c.save(); c.translate(px, py); c.rotate((i - 1.5) * 0.12); c.scale(g, g)
      if (n.id === this.choisi) this.cadre(-7, -9, 14, 18, 2, undefined, k.encre, this.epais * 2)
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
    const dessiner = () => this.gens.debout(modele(rang, o.numero), vue, droite < 0 ? -1 : 1, o.pas / 9, !o.pause && !!o.vers, t / 1000, o.charge ? this.petit : undefined)
    this.contour(o.id, dessiner)
    dessiner()
    c.restore()
    c.globalAlpha = 1
    this.viser(o.id, o.nom, o.x, o.y - 22, 20)
  }

  private production(t: number) {
    const { c, k } = this, roule = this.chefs.some((n) => n.actif), gros = 1 / Math.min(1, Math.max(this.vue.z, LISIBLE)), px = 13 * gros
    zones.forEach(([etat, nom], i) => {
      const q = this.aires[i]
      if (!this.dansVue(q.x, q.y, q.l, q.h + 4)) return
      const n = this.pile(etat).length, attend = etat === 'a-valider' && n > 0
      this.cadre(q.x, q.y + 2, q.l, q.h, 14, k.trait)
      this.cadre(q.x, q.y, q.l, q.h, 14, k.champ)
      // Le tapis n'avance que si quelqu'un travaille.
      c.save(); c.clip()
      c.fillStyle = k.cote; c.fillRect(q.x, q.y + ENTETE - 4, q.l, q.h)
      c.strokeStyle = k.trait; c.lineWidth = 1.5; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath()
      const d = roule ? (t / 70) % 26 : 0, y0 = q.y + ENTETE + 2, m = (y0 + q.y + q.h) / 2 - 2
      if (this.plan!.cote) for (let y = y0 - 26 + d; y < q.y + q.h; y += 26) { const x = q.x + q.l / 2; c.moveTo(x - 7, y); c.lineTo(x, y + 6); c.lineTo(x + 7, y) }
      else for (let x = q.x - 26 + d; x < q.x + q.l; x += 26) { c.moveTo(x, m - 7); c.lineTo(x + 6, m); c.lineTo(x, m + 7) }
      c.stroke()
      c.fillStyle = attend ? k.pale : k.champ; c.fillRect(q.x, q.y, q.l, ENTETE - 4)
      c.restore()
      this.cadre(q.x, q.y, q.l, q.h, 14, undefined, attend ? k.accent : k.trait, attend ? 2 : 1.5)
      this.pastille(q.x + 18, q.y + 18, 6.5, etat)
      const total = n + (etat === 'termine' ? this.anciennes : 0), vues = n - this.surplus[i], reste = (s: string) => q.l - 52 - this.large(s, px, 450)
      let compte = vues < total ? tr('{0} sur {1}', vues, total) : String(total)
      if (vues < total && this.large(dire(nom), px, 600) > reste(compte)) compte = `${vues}/${total}`
      const place = reste(compte)
      this.ecrire(dire(nom), q.x + 32, q.y + 19, px, 600, attend ? k.accent : k.encre, place, 'left')
      this.ecrire(compte, q.x + q.l - 13, q.y + 19, px, attend ? 650 : 450, attend ? k.accent : k.doux, Infinity, 'right')
    })
    for (const b of this.caisses.values()) {
      if (b.cachee) continue
      const { x, y } = this.placeDe(b), g = this.rangements[zones.findIndex(([e]) => e === b.etat)], l = g.titres ? g.pas - 6 : 34, h = g.titres ? FICHE - 6 : 34
      if (!this.dansVue(x - l / 2, y - h / 2, l, h)) continue
      const attend = b.etat === 'a-valider'
      this.cadre(x - l / 2, y - h / 2 + 2, l, h, 9, k.trait)
      this.cadre(x - l / 2, y - h / 2, l, h, 9, k.champ, b.id === this.choisi ? k.encre : attend ? k.accent : k.bord, b.id === this.choisi ? this.epais : attend ? 1.75 : 1.25)
      if (g.titres) {
        const r = 10, max = l - 18 - (b.personne ? 2 * r + 4 : 0), [un, deux] = this.couper(b.nom, px, 550, max)
        this.ecrire(un, x - l / 2 + 9, y - (deux ? px * 0.58 : 0), px, 550, k.encre, max, 'left')
        if (deux) this.ecrire(deux, x - l / 2 + 9, y + px * 0.62, px, 550, k.encre, max, 'left')
        if (b.personne) this.portrait(b.personne, x + l / 2 - r - 6, y, r)
      } else {
        const numero = b.id.split(':')[1], grand = Math.min(px, 13 * 28 / Math.max(1, this.large(numero, 13, 600)))
        this.ecrire(numero, x, y + 0.5, grand, 600, k.encre)
        if (b.personne) { this.rond(x + 14, y + 13, 9, k.champ); this.portrait(b.personne, x + 14, y + 13, 7.5) }
      }
      this.cibles.push({ id: b.id, nom: b.nom, x, y, r: g.titres ? 26 : 21, l: g.titres ? l / 2 : 0 })
    }
  }
  /** Un texte sur deux lignes au plus, coupé entre deux mots. */
  private couper(texte: string, px: number, gras: number, max: number): [string, string] {
    const mots = texte.split(' ')
    let un = mots.shift()!
    while (mots.length && this.large(`${un} ${mots[0]}`, px, gras) <= max) un += ` ${mots.shift()}`
    return [un, mots.join(' ')]
  }
  private transports() {
    const t = performance.now()
    this.colis = this.colis.filter((q) => t - q.debut < TRAJET)
    for (const q of this.colis) {
      const ou = (id: string): Lieu | undefined => id.startsWith('claude:') ? this.ici(Number(id.split(':')[1]), CHEF) : this.cibles.find((x) => x.id === id)
      const a = ou(q.de), b = ou(q.vers), v = (t - q.debut) / TRAJET
      if (!a || !b || v < 0) continue
      const e = v < 0.5 ? 2 * v * v : 1 - (2 - 2 * v) ** 2 / 2, haut = Math.sin(e * Math.PI)
      this.gens.caisse(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - haut * 26, 18 + haut * 8)
    }
  }
}

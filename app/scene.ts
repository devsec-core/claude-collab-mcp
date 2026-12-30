import type { Lien, Noeud } from '../lib/graphe.ts'
import type { Etat } from '../lib/taches.ts'

import type { Lieu } from '../lib/atelier.ts'
import { BAS, BORD, HAUT } from '../lib/plan.ts'
export type { Lieu }
export type Bornes = { x0: number; y0: number; x1: number; y1: number }
/** Images par seconde : assez pour les gestes, et le double quand la vue se déplace. */
const CALME = 30, VIVE = 60

/** Ce que l'usine et le réseau partagent : couleurs du site, photos, déplacement, zoom et sélection. */
export abstract class Scene {
  protected readonly c: CanvasRenderingContext2D
  protected k: Record<string, string> = {}
  protected police = 'sans-serif'
  protected photos = new Map<number, HTMLImageElement>()
  protected vue = { x: 0, y: 0, z: 1 }
  protected survol: string | null = null
  /** Suit le réglage de l'ordinateur, sauf si la personne a choisi elle-même. */
  get anime() { return this.mouvement }
  set anime(v: boolean) { this.mouvement = v; this.reveiller() }
  private mouvement = true
  /** L'élément choisi, que la vue peut suivre. */
  get choisi() { return this.retenu }
  set choisi(id: string | null) { this.retenu = id; this.reveiller() }
  private retenu: string | null = null
  private vise: string | null = null
  /** Place à garder en bas, pour les boutons et le message d'une usine vide. */
  get bas() { return this.pied }
  set bas(v: number) { this.pied = v; this.reveiller() }
  private pied = BAS
  /** La vue d'ensemble ne descend pas sous cette taille : on se déplace. */
  protected readonly lisible: number = 0
  private glissement = false
  private minuterie?: ReturnType<typeof setTimeout>
  private libre = false
  private pose = false
  private image = 0
  private avant = 0
  private dessine = 0
  private tenu: { id: string | null; x: number; y: number; bouge: boolean } | null = null
  private doigts = new Map<number, Lieu>()
  private readonly taille: ResizeObserver
  private readonly theme = new MutationObserver(() => this.lireCouleurs())
  private readonly fin = new AbortController()

  constructor(protected readonly toile: HTMLCanvasElement, private readonly choisir: (id: string | null) => void) {
    this.c = toile.getContext('2d')!
    this.lireCouleurs()
    const signal = this.fin.signal
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.lireCouleurs(), { signal })
    this.theme.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    this.taille = new ResizeObserver(() => { this.ajuster(); this.disposer(); this.reveiller() })
    toile.addEventListener('pointerdown', (e) => this.appui(e), { signal })
    toile.addEventListener('pointermove', (e) => this.glisse(e), { signal })
    toile.addEventListener('pointerleave', () => { this.survol = null; this.reveiller() }, { signal })
    for (const t of ['pointerup', 'pointercancel'] as const) toile.addEventListener(t, (e) => this.lache(e), { signal })
    toile.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomer(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY) }, { signal, passive: false })
    this.ajuster()
  }
  demarrer() { this.taille.observe(this.toile); this.reveiller() }
  /** Quand plus rien ne bouge, plus rien n'est dessiné jusqu'au prochain changement. */
  protected reveiller() { if (!this.image && !this.fin.signal.aborted) this.image = requestAnimationFrame(this.boucle) }
  arreter() { cancelAnimationFrame(this.image); clearTimeout(this.minuterie); this.taille.disconnect(); this.theme.disconnect(); this.fin.abort() }

  abstract donner(noeuds: Noeud[], liens: Lien[], personnes: number[], anciennes: number): void
  /** Un vrai événement va d'un élément à un autre. */
  abstract passer(de: string, vers: string, retard: number): void
  protected abstract disposer(): void
  /** Un soixantième de seconde. */
  protected abstract avancer(): void
  protected abstract bornes(): Bornes | null
  protected abstract dessiner(t: number): void
  /** Vrai tant que quelque chose bouge à l'écran. */
  protected abstract vivant(): boolean
  /** La partie à montrer de près pour cet élément. */
  protected abstract autour(id: string): Bornes | null
  protected abstract sous(p: Lieu): string | null
  /** Déplace un élément à la main ; faux si la scène ne le permet pas. */
  protected tirer(_id: string, _p: Lieu) { return false }

  protected get l() { return this.toile.clientWidth }
  protected get h() { return this.toile.clientHeight }
  private lireCouleurs() {
    this.police = getComputedStyle(this.toile).fontFamily
    const s = document.createElement('i')
    this.toile.parentElement!.append(s)
    for (const v of ['fond', 'cote', 'gris', 'champ', 'trait', 'bord', 'encre', 'doux', 'accent', 'pale', 'sur', 'vert', 'rouge']) {
      s.style.color = `var(--${v})`
      this.k[v] = getComputedStyle(s).color
    }
    s.remove()
    this.reveiller()
  }
  private ajuster() {
    const d = devicePixelRatio || 1
    this.toile.width = this.l * d
    this.toile.height = this.h * d
  }
  protected chargerPhotos(personnes: number[]) {
    for (const id of personnes) if (!this.photos.has(id)) {
      const i = new Image()
      i.onload = () => this.reveiller()
      i.src = `https://avatars.githubusercontent.com/u/${id}?s=104`
      this.photos.set(id, i)
    }
  }

  /** La prochaine image montre la vue à sa place, sans y glisser. */
  protected poser() { this.pose = false }
  recentrer() { this.libre = false; this.vise = null; this.reveiller() }
  /** Va jusqu'à un élément et le suit, ou revient à la vue d'ensemble. */
  approcher(id: string | null) { if (id || this.vise) { this.vise = id; this.libre = false; this.reveiller() } }
  zoomer(f: number, x = this.l / 2, y = this.h / 2) {
    const z = Math.min(4, Math.max(0.1, this.vue.z * f)), k = z / this.vue.z
    const cx = x - this.l / 2, cy = y - this.h / 2
    this.vue = { z, x: cx - (cx - this.vue.x) * k, y: cy - (cy - this.vue.y) * k }
    this.libre = true
    this.reveiller()
  }
  private echelle(b: Bornes) {
    return Math.min(1.5, Math.max(0.1, Math.min((this.l - 2 * BORD) / (b.x1 - b.x0), (this.h - HAUT - this.bas) / (b.y1 - b.y0))))
  }
  private cadrer() {
    this.glissement = false
    const pres = this.vise ? this.autour(this.vise) : null, b = pres ?? this.bornes()
    if (this.libre || !b || !this.l) return
    const z = pres ? this.echelle(b) : Math.max(this.lisible, this.echelle(b)), k = this.pose && this.anime ? 0.08 : 1
    const but = { z, x: -(b.x0 + b.x1) / 2 * z, y: -(b.y0 + b.y1) / 2 * z + (HAUT - this.bas) / 2 }
    // Trop grand pour l'écran : on commence en haut à gauche.
    if ((b.x1 - b.x0) * z > this.l - 2 * BORD + 1) but.x = BORD - this.l / 2 - b.x0 * z
    if ((b.y1 - b.y0) * z > this.h - HAUT - this.bas + 1) but.y = HAUT - this.h / 2 - b.y0 * z
    if (Math.abs(but.x - this.vue.x) + Math.abs(but.y - this.vue.y) < 0.5 && Math.abs(but.z / this.vue.z - 1) < 0.001) { this.vue = but; this.pose = true; return }
    this.glissement = k < 1
    this.vue = { z: this.vue.z + (but.z - this.vue.z) * k, x: this.vue.x + (but.x - this.vue.x) * k, y: this.vue.y + (but.y - this.vue.y) * k }
    this.pose = true
  }

  private boucle = (t: number) => {
    this.image = 0
    // Le plan est caché : il reprendra quand il aura de nouveau une taille.
    if (!this.l) return
    const cadence = 1000 / (this.glissement || this.doigts.size ? VIVE : CALME), attente = this.dessine + cadence - t
    if (attente > 3) { this.image = -1; this.minuterie = setTimeout(() => { this.image = requestAnimationFrame(this.boucle) }, attente - 3); return }
    this.dessine = t
    // Pas fixes : la vitesse ne dépend pas de l'écran.
    const pas = Math.min(5, Math.floor((t - this.avant) * 0.06))
    for (let i = 0; i < pas; i++) { this.avancer(); this.cadrer() }
    if (pas) this.avant = pas === 5 ? t : this.avant + pas / 0.06
    const { c, vue } = this, d = devicePixelRatio || 1
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, this.l, this.h)
    c.translate(this.l / 2 + vue.x, this.h / 2 + vue.y)
    c.scale(vue.z, vue.z)
    this.dessiner(this.anime ? t : 0)
    c.globalAlpha = 1
    if (this.glissement || this.vivant()) this.reveiller()
  }

  // Outils de dessin, aux formes du site
  protected cadre(x: number, y: number, l: number, h: number, r: number, fond?: string, bord?: string, trait = 1) {
    const { c } = this
    c.beginPath(); c.roundRect(x, y, l, h, r)
    if (fond) { c.fillStyle = fond; c.fill() }
    if (bord) { c.strokeStyle = bord; c.lineWidth = trait; c.stroke() }
  }
  protected rond(x: number, y: number, r: number, fond?: string, bord?: string, trait = 1) {
    const { c } = this
    c.beginPath(); c.arc(x, y, r, 0, 7)
    if (fond) { c.fillStyle = fond; c.fill() }
    if (bord) { c.strokeStyle = bord; c.lineWidth = trait; c.stroke() }
  }
  /** Écrit un texte, coupé s'il dépasse la largeur donnée. */
  protected ecrire(s: string, x: number, y: number, px: number, gras: number, couleur: string, max = Infinity, cote: CanvasTextAlign = 'center') {
    const { c } = this
    c.font = `${gras} ${px}px ${this.police}`
    c.textAlign = cote; c.textBaseline = 'middle'; c.fillStyle = couleur
    if (c.measureText(s).width > max) {
      let n = s.length
      while (n > 1 && c.measureText(`${s.slice(0, n)}…`).width > max) n--
      s = `${s.slice(0, n).trimEnd()}…`
    }
    c.fillText(s, x, y)
  }
  protected large(s: string, px: number, gras: number) { this.c.font = `${gras} ${px}px ${this.police}`; return this.c.measureText(s).width }
  protected portrait(personne: number, x: number, y: number, r: number) {
    const { c } = this, i = this.photos.get(personne)
    this.rond(x, y, r, this.k.gris)
    if (!i?.complete || !i.naturalWidth) return
    c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.drawImage(i, x - r, y - r, r * 2, r * 2); c.restore()
  }
  /** La même icône d'état que dans la liste des tâches. */
  protected pastille(x: number, y: number, r: number, etat: Etat) {
    const { c, k } = this
    const couleur = etat === 'termine' ? k.vert : etat === 'a-valider' ? k.accent : etat === 'en-cours' ? k.encre : k.bord
    this.rond(x, y, r, etat === 'termine' ? k.vert : k.champ, couleur, r * 0.22)
    if (etat === 'en-cours') { c.beginPath(); c.arc(x, y, r, Math.PI / 2, Math.PI * 1.5); c.fillStyle = couleur; c.fill() }
    if (etat === 'a-valider') this.rond(x, y, r * 0.42, couleur)
    if (etat === 'termine') { c.beginPath(); c.moveTo(x - r * 0.42, y); c.lineTo(x - r * 0.1, y + r * 0.34); c.lineTo(x + r * 0.45, y - r * 0.32); c.strokeStyle = k.sur; c.lineWidth = r * 0.24; c.stroke() }
  }
  /** Un point d'exclamation rouge : la dernière action a échoué. */
  protected alerte(x: number, y: number, r: number) {
    this.rond(x, y, r, this.k.rouge, this.k.champ, r * 0.25)
    this.ecrire('!', x, y + r * 0.08, r * 1.5, 750, this.k.sur)
  }
  protected bulle(s: string, x: number, y: number) {
    const px = 13 / this.vue.z, l = Math.min(this.large(s, px, 600), 260 / this.vue.z), m = 9 / this.vue.z, h = 28 / this.vue.z
    this.cadre(x - l / 2 - m, y - h, l + m * 2, h, 8 / this.vue.z, this.k.encre)
    this.ecrire(s, x, y - h / 2, px, 600, this.k.sur, l + 1)
  }

  private lieu(e: PointerEvent): Lieu {
    return { x: (e.offsetX - this.l / 2 - this.vue.x) / this.vue.z, y: (e.offsetY - this.h / 2 - this.vue.y) / this.vue.z }
  }
  private appui(e: PointerEvent) {
    this.reveiller()
    this.toile.setPointerCapture(e.pointerId)
    this.doigts.set(e.pointerId, { x: e.offsetX, y: e.offsetY })
    this.tenu = this.doigts.size > 1 ? null : { id: this.sous(this.lieu(e)), x: e.offsetX, y: e.offsetY, bouge: false }
  }
  private glisse(e: PointerEvent) {
    this.reveiller()
    const avant = this.doigts.get(e.pointerId), ici = { x: e.offsetX, y: e.offsetY }
    if (!avant) { this.survol = this.sous(this.lieu(e)); this.toile.style.cursor = this.survol ? 'pointer' : 'grab'; return }
    if (this.doigts.size === 2) {
      const autre = [...this.doigts].find(([id]) => id !== e.pointerId)![1]
      const ecart = (p: Lieu) => Math.hypot(p.x - autre.x, p.y - autre.y) || 1
      this.zoomer(ecart(ici) / ecart(avant), (ici.x + autre.x) / 2, (ici.y + autre.y) / 2)
    } else if (this.tenu) {
      if (Math.hypot(ici.x - this.tenu.x, ici.y - this.tenu.y) > 4) this.tenu.bouge = true
      if (this.tenu.bouge) {
        this.libre = true
        if (!this.tenu.id || !this.tirer(this.tenu.id, this.lieu(e))) { this.vue.x += ici.x - avant.x; this.vue.y += ici.y - avant.y }
      }
    }
    this.doigts.set(e.pointerId, ici)
  }
  private lache(e: PointerEvent) {
    if (this.tenu && !this.tenu.bouge && e.type === 'pointerup') this.choisir(this.tenu.id)
    this.doigts.delete(e.pointerId)
    this.tenu = null
  }
}

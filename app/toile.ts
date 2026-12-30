import { detailDe, nomDe, type Lien, type Noeud } from '../lib/graphe.ts'
import { Scene, type Lieu } from './scene.ts'

/** Le réseau : chaque élément est une carte du site, reliée à celles avec qui elle travaille. */
type Point = Noeud & Lieu & { vx: number; vy: number; l: number; h: number; taille: number; parti: boolean }

const longueur = { appartient: 190, travaille: 165, confiee: 175, delegue: 165, modifie: 115, attend: 150 }
const DUREE = 1100

export class Toile extends Scene {
  private points = new Map<string, Point>()
  private liens: Lien[] = []
  private passages: { de: string; vers: string; debut: number }[] = []
  private chaleur = 1
  private etroit = false

  private mesurer(p: Point) {
    const e = this.etroit, m = (s: string, px: number, g: number, max: number) => Math.min(max, this.large(s, px, g))
    if (p.genre === 'projet') return { l: m(p.nom, 14, 650, 160) + 30, h: 36 }
    if (p.genre === 'claude') return e ? { l: m(p.nom.replace('Claude de ', ''), 15, 650, 110) + 50, h: 40 } : { l: Math.max(m(nomDe(p), 14, 650, 190), m(detailDe(p), 13, 450, 190)) + 64, h: 50 }
    if (p.genre === 'agent') return e ? { l: m(p.nom, 14, 600, 100) + 32, h: 32 } : { l: Math.max(m(p.nom, 13, 650, 165), m(detailDe(p), 12.5, 450, 165)) + 36, h: 46 }
    if (p.genre === 'tache') return e || p.etat === 'termine' ? { l: 26, h: 26 } : { l: m(p.nom, 13, 500, 150) + 42, h: 32 }
    return e ? { l: 16, h: 20 } : { l: m(p.nom, 12.5, 500, 120) + 18, h: 26 }
  }
  protected disposer() {
    this.etroit = this.l < 560
    for (const p of this.points.values()) Object.assign(p, this.mesurer(p))
    this.chaleur = 1
  }

  donner(noeuds: Noeud[], liens: Lien[], personnes: number[]) {
    this.chargerPhotos(personnes)
    this.etroit = this.l < 560
    this.reveiller()
    const debut = !this.points.size, garde = new Set(noeuds.map((n) => n.id))
    let neuf = false
    for (const n of noeuds) {
      let p = this.points.get(n.id)
      if (p) Object.assign(p, n, { parti: false })
      else {
        neuf = true
        // Un nouvel élément naît à côté de celui qui l'a créé.
        const parent = this.points.get(liens.filter((l) => l.b === n.id).at(-1)?.a ?? '')
        const angle = this.points.size * 2.4, r = parent ? 40 : 60 + this.points.size * 12
        p = { ...n, x: (parent?.x ?? 0) + Math.cos(angle) * r, y: (parent?.y ?? 0) + Math.sin(angle) * r, vx: 0, vy: 0, l: 0, h: 0, taille: !this.anime || debut ? 1 : 0, parti: false }
        this.points.set(n.id, p)
      }
      const m = this.mesurer(p)
      if (Math.abs(m.l - p.l) > 30) this.chaleur = Math.max(this.chaleur, 0.4)
      Object.assign(p, m)
    }
    for (const p of this.points.values()) if (!garde.has(p.id)) { neuf ||= !p.parti; p.parti = true }
    this.liens = liens
    if (neuf) this.chaleur = 1
    if (debut || !this.anime) for (let i = 0; i < 300; i++) this.bouger()
  }
  passer(de: string, vers: string, retard: number) {
    if (this.anime && this.l) this.passages.push({ de, vers, debut: performance.now() + retard })
  }
  protected tirer(id: string, p: Lieu) {
    const n = this.points.get(id)
    if (n) Object.assign(n, p, { vx: 0, vy: 0 })
    this.chaleur = Math.max(this.chaleur, 0.6)
    return !!n
  }

  private bouger() {
    const ps = [...this.points.values()], f0 = this.chaleur
    // ponytail: toutes les paires sont comparées ; suffisant pour environ 150 éléments.
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j]
      let dx = b.x - a.x, dy = b.y - a.y
      if (!dx && !dy) { dx = 0.1 * (i + 1); dy = 0.1 }
      const d2 = Math.max(400, dx * dx + dy * dy), f = 8000 / d2 / Math.sqrt(d2) * f0
      a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f
      // Deux cartes ne se recouvrent pas.
      const ex = (a.l + b.l) / 2 + 16 - Math.abs(dx), ey = (a.h + b.h) / 2 + 14 - Math.abs(dy)
      if (ex > 0 && ey > 0) {
        if (ex < ey) { const s = Math.sign(dx) * ex * 0.12; a.x -= s; b.x += s } else { const s = Math.sign(dy) * ey * 0.12; a.y -= s; b.y += s }
      }
    }
    for (const l of this.liens) {
      const a = this.points.get(l.a), b = this.points.get(l.b)
      if (!a || !b) continue
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1
      const f = (d - longueur[l.genre] * (this.etroit ? 0.6 : 1)) / d * (l.genre === 'appartient' ? 0.012 : 0.035) * f0
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f
    }
    // Le réseau prend la forme de l'écran.
    const large = this.l > this.h
    for (const p of ps) {
      p.vx -= p.x * (large ? 0.003 : 0.006) * f0; p.vy -= p.y * (large ? 0.006 : 0.003) * f0
      p.vx *= 0.82; p.vy *= 0.82
      p.x += p.vx; p.y += p.vy
    }
    this.chaleur = Math.max(0, f0 * 0.992 - 0.0004)
  }
  protected avancer() {
    if (this.chaleur > 0) this.bouger()
    for (const p of this.points.values()) {
      p.taille += ((p.parti ? 0 : 1) - p.taille) * (!this.anime ? 1 : 0.1)
      if (p.parti && p.taille < 0.02) this.points.delete(p.id)
    }
  }
  protected vivant() {
    return this.chaleur > 0 || this.passages.length > 0 || [...this.points.values()].some((p) => p.parti || p.taille < 0.99)
      || this.anime && this.liens.some((l) => (l.genre === 'delegue' ? this.points.get(l.b)?.actif : l.genre === 'travaille' && this.points.get(l.a)?.actif))
  }
  protected autour(id: string) {
    const p = this.points.get(id)
    return p ? { x0: p.x - 230, x1: p.x + 230, y0: p.y - 170, y1: p.y + 170 } : null
  }
  protected bornes() {
    const ps = [...this.points.values()].filter((p) => !p.parti)
    if (!ps.length) return null
    return { x0: Math.min(...ps.map((p) => p.x - p.l / 2)) - 12, x1: Math.max(...ps.map((p) => p.x + p.l / 2)) + 12, y0: Math.min(...ps.map((p) => p.y - p.h / 2)) - 12, y1: Math.max(...ps.map((p) => p.y + p.h / 2)) + 12 }
  }
  protected sous(q: Lieu) {
    return [...this.points.values()].reverse().find((p) => !p.parti && Math.abs(p.x - q.x) < Math.max(p.l / 2, 14 / this.vue.z) && Math.abs(p.y - q.y) < Math.max(p.h / 2, 14 / this.vue.z))?.id ?? null
  }

  protected dessiner(t: number) {
    const { c, k } = this
    const voisins = this.choisi && this.points.has(this.choisi) ? new Set([this.choisi, ...this.liens.flatMap((l) => (l.a === this.choisi ? [l.b] : l.b === this.choisi ? [l.a] : []))]) : null
    for (const l of this.liens) {
      const a = this.points.get(l.a), b = this.points.get(l.b)
      if (!a || !b) continue
      const vivant = l.genre === 'delegue' ? b.actif : l.genre === 'travaille' && a.actif
      c.globalAlpha = Math.min(a.taille, b.taille) * (voisins && l.a !== this.choisi && l.b !== this.choisi ? 0.2 : 1)
      c.strokeStyle = vivant ? k.encre : l.genre === 'attend' ? k.bord : k.trait
      c.lineWidth = 1.5
      c.setLineDash(vivant ? [5, 6] : l.genre === 'attend' ? [2, 5] : [])
      c.lineDashOffset = vivant ? -t / 45 : 0
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke()
    }
    c.setLineDash([])
    const ici = performance.now()
    this.passages = this.passages.filter((q) => ici - q.debut < DUREE)
    for (const q of this.passages) {
      const a = this.points.get(q.de), b = this.points.get(q.vers), v = (ici - q.debut) / DUREE
      if (!a || !b || v < 0) continue
      const e = v < 0.5 ? 2 * v * v : 1 - (2 - 2 * v) ** 2 / 2
      c.globalAlpha = 1
      this.cadre(a.x + (b.x - a.x) * e - 6, a.y + (b.y - a.y) * e - 6, 12, 12, 3.5, k.accent, k.fond, 2)
    }
    for (const p of this.points.values()) {
      c.save()
      c.globalAlpha = p.taille * (voisins && !voisins.has(p.id) ? 0.3 : 1)
      c.translate(p.x, p.y); c.scale(p.taille, p.taille)
      this.carte(p)
      c.restore()
    }
    const s = this.points.get(this.survol ?? '')
    if (s && (s.l < 30 || s.genre === 'fichier')) this.bulle(s.genre === 'fichier' ? s.detail : s.nom, s.x, s.y - s.h / 2 - 6)
  }
  private carte(p: Point) {
    const { k, etroit } = this, x = -p.l / 2, y = -p.h / 2, choisi = p.id === this.choisi
    const bord = choisi ? k.encre : k.trait, trait = choisi ? 2 : 1.25
    if (p.genre === 'projet') { this.cadre(x, y, p.l, p.h, 10, k.encre, choisi ? k.accent : undefined, 2); return this.ecrire(p.nom, 0, 1, 14, 650, k.sur, p.l - 28) }
    if (p.genre === 'fichier') {
      this.cadre(x, y, p.l, p.h, etroit ? 3 : 7, k.gris, choisi ? k.encre : etroit ? k.bord : undefined, trait)
      if (!etroit) this.ecrire(p.nom, 0, 0.5, 12.5, 500, k.doux, p.l - 16)
      return
    }
    if (p.genre === 'tache') {
      if (p.l < 30) { this.pastille(0, 0, 10, p.etat!); if (choisi) this.rond(0, 0, 15, undefined, k.encre, 2); return }
      this.cadre(x, y, p.l, p.h, 10, k.champ, bord, trait)
      this.pastille(x + 17, 0, 7, p.etat!)
      return this.ecrire(p.nom, x + 31, 0.5, 13, 500, k.encre, p.l - 40, 'left')
    }
    const claude = p.genre === 'claude'
    this.cadre(x, y, p.l, p.h, claude ? p.h / 2 : 12, k.champ, choisi || p.actif && claude ? k.encre : bord, trait)
    const g = claude ? x + p.h : x + 24
    if (claude) {
      this.portrait(p.personne!, x + p.h / 2, 0, p.h / 2 - 6)
      if (p.echec) this.alerte(x + p.h - 11, p.h / 2 - 11, 7)
      else if (p.actif) this.rond(x + p.h - 11, p.h / 2 - 10, 5, k.vert, k.champ, 2)
    } else if (p.echec) this.alerte(x + 13, etroit ? 0 : -9, 6.5)
    else this.rond(x + 13, etroit ? 0 : -9, 4, p.actif ? k.vert : k.bord)
    const max = p.l - (g - x) - (claude ? 14 : 10)
    if (etroit) return this.ecrire(claude ? p.nom.replace('Claude de ', '') : p.nom, g, 0.5, claude ? 15 : 14, claude ? 650 : 600, p.actif ? k.encre : k.doux, max + 6, 'left')
    this.ecrire(nomDe(p), g, -9, claude ? 14 : 13, 650, p.actif || claude ? k.encre : k.doux, max, 'left')
    this.ecrire(detailDe(p), g, 10, claude ? 13 : 12.5, 450, k.doux, max, 'left')
  }
}

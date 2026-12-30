import type { Geste } from '../lib/graphe.ts'
import { COSTUME, VOILE, type Modele } from '../lib/personnages.ts'

/** Dessine les gens de l'usine, de face, de dos ou de profil. L'origine est au sol, entre les pieds. */
export type Vue = 'face' | 'dos' | 'cote'
type Poser = (x: number, y: number) => void
const TOUR = Math.PI * 2, { sin, cos, max, min, abs, hypot } = Math
const mix = (a: number, b: number, p: number) => a + (b - a) * p

const tons = new Map<string, string>()
/** La même couleur, plus sombre sous 1, plus claire au-dessus. */
function ton(h: string, f: number) {
  const cle = h + f, deja = tons.get(cle)
  if (deja) return deja
  const n = parseInt(h.slice(1), 16)
  const t = `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)).toString(16).padStart(2, '0')).join('')}`
  tons.set(cle, t)
  return t
}

type Devant = 'meche' | 'raie' | 'volume' | 'boucles' | 'tire' | 'frange' | 'ras' | 'chauve' | 'pics' | 'crete' | 'dreads'
type Plus = 'chignon' | 'chignons' | 'queue' | 'couettes' | 'tresses' | 'afro' | 'bonnet' | 'casquette' | 'chapeau' | 'voile' | 'bandeau'
/** Le devant, la longueur derrière et ce qui s'y ajoute. L'ordre est celui de `Modele.coiffure`. */
const coupes: [Devant, number, Plus?][] = [
  ['meche', 0], ['raie', 2], ['volume', 0], ['boucles', 1], ['tire', 0, 'chignon'], ['ras', 0, 'bonnet'], ['boucles', 0, 'afro'], ['frange', 1],
  ['tire', 0, 'queue'], ['raie', 0, 'couettes'], ['ras', 0], ['chauve', 0], ['meche', 0, 'casquette'], ['tire', 0, 'tresses'], ['raie', 0], ['crete', 0],
  ['tire', 0, 'voile'], ['frange', 2], ['volume', 1], ['tire', 0, 'chignons'], ['raie', 1, 'chapeau'], ['dreads', 2], ['raie', 2, 'bandeau'], ['pics', 0],
]

export class Personnage {
  constructor(private c: CanvasRenderingContext2D, private readonly k: Record<string, string>) {}

  /** Dessine ailleurs que sur la toile de l'usine. */
  sur(c: CanvasRenderingContext2D, dessiner: () => void) { const avant = this.c; this.c = c; dessiner(); this.c = avant }
  /** Un colis : une petite carte, comme les tâches du site. */
  caisse(x: number, y: number, l: number) {
    this.boite(this.k.trait, x - l / 2, y - l / 2 + 1.5, l, l, l * 0.24)
    this.boite(this.k.champ, x - l / 2, y - l / 2, l, l, l * 0.24)
    this.trait(this.k.encre, 1.5, () => this.c.roundRect(x - l / 2, y - l / 2, l, l, l * 0.24))
  }

  private plein(couleur: string, trace: () => void) { const { c } = this; c.beginPath(); trace(); c.fillStyle = couleur; c.fill() }
  private boite(couleur: string, x: number, y: number, l: number, h: number, r: number) { this.plein(couleur, () => this.c.roundRect(x, y, l, h, r)) }
  private disque(couleur: string, x: number, y: number, r: number) { this.plein(couleur, () => this.c.arc(x, y, r, 0, TOUR)) }
  private trait(couleur: string, l: number, trace: () => void) { const { c } = this; c.beginPath(); trace(); c.strokeStyle = couleur; c.lineWidth = l; c.lineCap = c.lineJoin = 'round'; c.stroke() }
  private ligne(couleur: string, l: number, ...p: number[]) { this.trait(couleur, l, () => { this.c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) this.c.lineTo(p[i], p[i + 1]) }) }

  /** Un bras de longueur fixe. `cote` choisit de quel côté sort le coude. */
  private bras(ax: number, ay: number, mx: number, my: number, cote: number, a: number, b: number, l: number, manche: string, peau: string) {
    const { c } = this
    let dx = mx - ax, dy = my - ay, d = hypot(dx, dy)
    const long = a + b - 0.3
    if (d > long) { dx *= long / d; dy *= long / d; d = long; mx = ax + dx; my = ay + dy }
    const p = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(max(0, a * a - p * p))
    const cx = ax + (dx / d) * p - (dy / d) * h * cote, cy = ay + (dy / d) * p + (dx / d) * h * cote
    this.plein(peau, () => c.ellipse(mx + (mx - cx) * 0.1, my + (my - cy) * 0.1, 2.55, 2.75, 0, 0, TOUR))
    this.trait(manche, l, () => {
      c.moveTo(ax, ay); c.lineTo(mix(ax, cx, 0.72), mix(ay, cy, 0.72))
      c.quadraticCurveTo(cx, cy, mix(cx, mx, 0.28), mix(cy, my, 0.28)); c.lineTo(mix(cx, mx, 0.84), mix(cy, my, 0.84))
    })
    c.lineCap = 'butt'; c.strokeStyle = ton(manche, 0.8); c.beginPath(); c.moveTo(mix(cx, mx, 0.76), mix(cy, my, 0.76)); c.lineTo(mix(cx, mx, 0.9), mix(cy, my, 0.9)); c.stroke()
  }

  // ---------- la tête, centrée sur l'origine

  private tete(m: Modele, vue: Vue, s: number, rx = 0) {
    const { c } = this, [devant, long, plus] = coupes[m.coiffure], ch = m.cheveux, clair = ton(ch, 1.14), pe = m.peau, ombre = ton(pe, 0.86)
    this.derriere(vue, long, plus, devant, m)
    if (vue === 'dos') {
      this.boite(pe, -7.6, -8.3, 15.2, 16.6, 7.4)
      if (devant === 'chauve') this.disque(ton(pe, 1.3), -2.5, -5, 1.8)
      else if (devant === 'crete') { this.boite(ton(pe, 0.9), -8, -9, 16, 13, 7); this.boite(ch, -2.6, -13.5, 5.2, 19, 2.6) }
      else this.boite(devant === 'ras' ? ton(ch, 1.25) : ch, -8.4, -9.6, 16.8, [14.6, 18.5, 24][long], 7.6)
      this.dessus(vue, plus, devant, m)
      return
    }
    if (vue === 'cote') {
      this.boite(ombre, -2, 5, 5, 6, 2)
      this.plein(pe, () => {
        c.moveTo(-6, -6); c.quadraticCurveTo(0, -10, 5.6, -6); c.quadraticCurveTo(7.4, -3, 7.2, -1); c.lineTo(8.7, 1.3); c.quadraticCurveTo(8.8, 2.3, 7.4, 2.4)
        c.quadraticCurveTo(7.4, 8, 1.5, 8.4); c.quadraticCurveTo(-7, 8, -7, 0)
      })
      if (m.barbe === 1) this.plein(ch, () => { c.moveTo(-3, 2); c.quadraticCurveTo(0, 5, 7.4, 4); c.quadraticCurveTo(7, 9.6, 1.5, 9.4); c.quadraticCurveTo(-3.6, 9, -3, 2) })
      if (m.barbe === 2) this.boite(ch, 4.4, 2.6, 3.4, 1.6, 0.8)
      if (devant === 'crete') this.plein(ch, () => { c.moveTo(6, -6.4); c.quadraticCurveTo(5, -14.6, -3, -13.6); c.quadraticCurveTo(-10.4, -11, -8.6, 1); c.quadraticCurveTo(-5.4, -8, 6, -6.4) })
      else if (devant !== 'chauve') {
        const bas = [5.2, 9.5, 14.5][long], haut = devant === 'volume' ? -12.6 : devant === 'ras' ? -9.4 : -10.2
        this.plein(devant === 'ras' ? ton(ch, 1.25) : ch, () => {
          c.moveTo(6.9, -4.6); c.quadraticCurveTo(devant === 'volume' ? 9 : 5.4, haut - 0.4, -1.5, haut); c.quadraticCurveTo(-9.4, haut + 0.6, -8.8, 0)
          c.quadraticCurveTo(-8.8, bas - 0.7, -5.6, bas); if (long) c.lineTo(-2.4, bas - 1.5); c.lineTo(-3, 1.8); c.quadraticCurveTo(-1.5, -4.4, 2, devant === 'frange' ? -2.6 : -4.6)
        })
        if (devant === 'boucles') for (const [x, y, r] of [[-6, -6.6, 3.4], [-2, -9, 3.6], [3, -8.4, 3.2]]) this.disque(ch, x, y, r)
        if (devant === 'pics') for (const [x, y] of [[-6, -9], [-2, -11], [2.4, -10.4]]) this.plein(ch, () => { c.moveTo(x - 3, y + 3); c.lineTo(x + 1, y - 4); c.lineTo(x + 3.4, y + 3) })
      }
      this.plein(ombre, () => c.ellipse(-1.6, 1, 1.5, 2.1, 0, 0, TOUR))
      this.dessus(vue, plus, devant, m)
      this.yeux([4.6], s, m)
      if (m.lunettes) { this.lunette(4.8, m, 4); this.ligne('#2a2a30', 0.8, 2.6, -0.3, -1.6, 0) }
      if (m.accessoire === 2) this.disque('#e2b23f', -1.6, 3.8, 0.95)
      if (m.accessoire === 1) this.casque(vue)
      return
    }
    this.plein(ombre, () => { c.ellipse(-7.9, 0.9, 1.7, 2.2, 0, 0, TOUR); c.ellipse(7.9, 0.9, 1.7, 2.2, 0, 0, TOUR) })
    this.boite(pe, -7.7, -8.6, 15.4, 17.2, 7.4)
    if (m.barbe === 1) this.plein(ch, () => { c.moveTo(-7.7, 0.4); c.quadraticCurveTo(-5.6, 2.6, 0, 2); c.quadraticCurveTo(5.6, 2.6, 7.7, 0.4); c.quadraticCurveTo(8.2, 10, 0, 10); c.quadraticCurveTo(-8.2, 10, -7.7, 0.4) })
    if (m.accessoire === 3) for (const x of [-5.6, -4.2, -4.9, 4.2, 5.6, 4.9]) this.disque(ton(pe, 0.7), x, abs(x) === 4.9 ? 3.6 : 2.5, 0.42)
    this.cheveux(devant, ch, clair, pe)
    this.dessus(vue, plus, devant, m)
    this.yeux([-3.1 + rx, 3.1 + rx], s, m)
    if (m.lunettes) { for (const x of [-3.2, 3.2]) this.lunette(x + rx * 0.6, m, 5); this.ligne('#2a2a30', 0.85, -0.7 + rx * 0.6, -0.2, 0.7 + rx * 0.6, -0.2) }
    if (m.barbe === 2) this.plein(ch, () => { c.moveTo(-3.6, 4); c.quadraticCurveTo(-1.8, 1.8, 0, 2.7); c.quadraticCurveTo(1.8, 1.8, 3.6, 4); c.quadraticCurveTo(1.8, 4.4, 0, 3.7); c.quadraticCurveTo(-1.8, 4.4, -3.6, 4) })
    this.trait(m.barbe === 1 ? ton(pe, 1.1) : ton(pe, 0.6), 0.9, () => c.arc(rx * 0.8, m.barbe === 2 ? 4.2 : 3.1, 1.7, 0.35, Math.PI - 0.35))
    if (m.accessoire === 2) for (const x of [-8.2, 8.2]) this.disque('#e2b23f', x, 3.8, 0.95)
    if (m.accessoire === 1) this.casque(vue)
  }
  /** Un Claude inactif a les yeux fermés. */
  private repos = false
  private yeux(l: number[], s: number, m: Modele) {
    if (this.repos) { for (const x of l) this.trait('#1f1a1c', 0.8, () => this.c.arc(x, -0.5, 1.4, 0.35, Math.PI - 0.35)); return }
    const ouvert = (s * 0.31 + m.graine * 0.37) % 1 >= 0.035
    for (const x of l) {
      this.plein('#1f1a1c', () => this.c.ellipse(x, 0.2, 1.12, ouvert ? 1.35 : 0.16, 0, 0, TOUR))
      if (ouvert) this.disque('#ffffffcc', x + 0.35, -0.25, 0.36)
    }
  }
  private lunette(x: number, m: Modele, l: number) {
    if (m.lunettes === 3) { this.boite('#2a2a30', x - l / 2, -2, l, 4, 1.6); this.ligne('#ffffff66', 0.6, x - 1, -1, x - 0.2, -1); return }
    this.trait(m.lunettes === 1 ? '#2a2a30' : ton(m.couleur, 0.6), 0.85, () => this.c.roundRect(x - l / 2, -2.2, l, m.lunettes === 1 ? 4.6 : 3.8, m.lunettes === 1 ? 2.2 : 0.8))
  }
  private casque(vue: Vue) {
    const { c } = this
    this.trait('#2f2f38', 1.7, () => c.arc(0, -0.5, 10.4, Math.PI * (vue === 'cote' ? 1.28 : 1.04), Math.PI * (vue === 'cote' ? 1.62 : 1.96)))
    if (vue === 'cote') { this.disque('#2f2f38', -1.6, 1, 3.2); this.disque('#d9694a', -1.6, 1, 1.5) } else for (const x of [-10.2, 7.2]) this.boite('#2f2f38', x, -2, 3, 6.4, 1.4)
  }
  /** Les cheveux du dessus, de face. */
  private cheveux(d: Devant, ch: string, clair: string, pe: string) {
    const { c } = this
    if (d === 'chauve') return this.plein(ton(pe, 1.35), () => c.ellipse(-3, -6, 2, 1.1, -0.5, 0, TOUR))
    if (d === 'ras') return this.plein(ton(ch, 1.25), () => { c.moveTo(-7.9, -1.6); c.quadraticCurveTo(-8.4, -9.4, 0, -9.4); c.quadraticCurveTo(8.4, -9.4, 7.9, -1.6); c.quadraticCurveTo(6.6, -5.2, 0, -5.2); c.quadraticCurveTo(-6.6, -5.2, -7.9, -1.6) })
    if (d === 'crete') {
      this.plein(ton(pe, 0.88), () => { c.moveTo(-7.8, -2); c.quadraticCurveTo(-8, -8.8, 0, -8.8); c.quadraticCurveTo(8, -8.8, 7.8, -2); c.quadraticCurveTo(6, -5.4, 0, -5.4); c.quadraticCurveTo(-6, -5.4, -7.8, -2) })
      return this.plein(ch, () => { c.moveTo(-3, -4.6); c.quadraticCurveTo(-4, -14.6, 0, -15); c.quadraticCurveTo(4, -14.6, 3, -4.6); c.quadraticCurveTo(0, -6, -3, -4.6) })
    }
    if (d === 'boucles') return this.plein(ch, () => { for (const [x, y, r] of [[-5.6, -6.2, 3.5], [-1.8, -8, 3.8], [2.6, -8, 3.7], [6, -5.8, 3.4]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TOUR) } })
    if (d === 'pics') return this.plein(ch, () => { c.moveTo(-8.2, -1.4); c.lineTo(-9.4, -7.6); c.lineTo(-6, -7.4); c.lineTo(-5.6, -13); c.lineTo(-1.8, -9.6); c.lineTo(0.8, -14.4); c.lineTo(3, -9.6); c.lineTo(7, -12.4); c.lineTo(6.8, -7.4); c.lineTo(9.6, -7); c.lineTo(8.2, -1.4); c.quadraticCurveTo(6.4, -5, 0, -4.8); c.quadraticCurveTo(-6.4, -5, -8.2, -1.4) })
    this.plein(ch, () => {
      const h = d === 'volume' ? -12.4 : -10.4
      c.moveTo(-8.3, -0.4)
      if (d === 'volume') { c.quadraticCurveTo(-8.8, -7, -6, -8.8); c.quadraticCurveTo(-3, h - 0.6, 4.6, h + 1) } else { c.quadraticCurveTo(-9.2, h, 0, h) }
      c.quadraticCurveTo(9.4, d === 'volume' ? -9.6 : h, 8.3, -0.4)
      if (d === 'frange') { c.lineTo(6.8, -2.8); c.quadraticCurveTo(0, -1.9, -6.8, -2.8) }
      else if (d === 'raie') { c.quadraticCurveTo(7.4, -5, 1, -8.2); c.quadraticCurveTo(-5.6, -6.4, -7, -2.4) }
      else if (d === 'volume') { c.quadraticCurveTo(7.6, -4, 6.2, -5.2); c.quadraticCurveTo(-1, -3.8, -5.6, -6.2) }
      else if (d === 'meche') { c.quadraticCurveTo(7.2, -3.4, 6.6, -4.6); c.quadraticCurveTo(1, -3.2, -2.4, -6); c.quadraticCurveTo(-5, -4, -7, -3.4) }
      else { c.quadraticCurveTo(7, -5.4, 0, -5.6); c.quadraticCurveTo(-7, -5.4, -8.3, -0.4) }
    })
    if (d === 'dreads') for (const x of [-4.4, -1.5, 1.5, 4.4]) this.ligne(ton(ch, 1.25), 0.8, x, -9.4, x * 1.1, -6)
    else this.trait(clair, 0.9, () => c.arc(-1, -2, 7, 3.9, 4.7))
  }
  /** Ce qui passe derrière la tête. */
  private derriere(vue: Vue, long: number, plus: Plus | undefined, d: Devant, m: Modele) {
    const { c } = this, ch = m.cheveux, profil = vue === 'cote'
    if (plus === 'afro') { this.disque(ch, profil ? -1.5 : 0, -4, 12.2); return }
    if (plus === 'voile') return this.plein(ton(m.couleur, 0.82), () => { c.moveTo(-9, -3); c.quadraticCurveTo(-11, 8, -8.6, 13); c.lineTo(profil ? 5 : 8.6, 13); c.quadraticCurveTo(profil ? 6 : 11, 8, profil ? 3 : 9, -3) })
    if (plus === 'chignon') { this.disque(ch, profil ? -4 : 0, -11.6, 4.3); this.disque(ton(ch, 1.14), profil ? -5 : -1, -12.6, 1.9) }
    if (plus === 'chignons') for (const x of profil ? [-3.5] : [-6.4, 6.4]) { this.disque(ch, x, -10.2, 3.9); this.disque(ton(ch, 1.14), x - 0.9, -11, 1.6) }
    if (plus === 'queue' && vue !== 'dos') this.plein(ch, () => { if (profil) { c.moveTo(-6, -7); c.quadraticCurveTo(-17, -8, -14.4, 8); c.quadraticCurveTo(-11, 5, -7.6, -1) } else { c.moveTo(4, -9); c.quadraticCurveTo(14, -12, 12.4, 5); c.quadraticCurveTo(9.4, 3, 7, -4) } })
    if (plus === 'couettes') for (const q of profil ? [-1] : [-1, 1]) this.plein(ch, () => { c.moveTo(q * 7.4, -4); c.quadraticCurveTo(q * 15, -5, q * 12.4, 8); c.quadraticCurveTo(q * 8.4, 6, q * 7.4, 0) })
    if (plus === 'tresses' && !profil) for (const q of [-1, 1]) for (let i = 0; i < 5; i++) this.disque(i % 2 ? ton(ch, 1.18) : ch, q * (8 + (i > 2 ? 0.4 : 0)), 1 + i * 2.8, 2.2 - i * 0.16)
    if (vue !== 'face') return
    if (d === 'dreads') { for (const x of [-9.6, -7.4, 7.4, 9.6]) this.ligne(ch, 2.3, x * 0.8, -5, x, 6 + (abs(x) < 9 ? 5 : 2)); return }
    if (d === 'boucles' && long) for (const [x, y, r] of [[-7, -4, 4.4], [7, -4, 4.4], [-7.8, 1.4, 3.8], [7.8, 1.4, 3.8], [-7, 6, 3], [7, 6, 3]]) this.disque(ch, x, y, r)
    else if (long) for (const q of [-1, 1]) this.plein(ch, () => { const b = long === 1 ? 6.6 : 11; c.moveTo(q * 3, -8); c.quadraticCurveTo(q * 11.6, -4, q * 9.8, b); c.quadraticCurveTo(q * 7, b + 1.6, q * 4.6, b - 1); c.lineTo(q * 3, 0) })
  }
  /** Chapeaux et bandeaux, par-dessus les cheveux. */
  private dessus(vue: Vue, plus: Plus | undefined, d: Devant, m: Modele) {
    const { c } = this, co = m.couleur, dome = (h: number, couleur: string, bas = -3.6) => this.plein(couleur, () => { c.moveTo(-8.8, bas); c.quadraticCurveTo(-9, h, 0, h); c.quadraticCurveTo(9, h, 8.8, bas) })
    if (plus === 'bonnet') { dome(-12.6, co); this.boite(ton(co, 0.8), -9.2, -5.6, 18.4, 3.6, 1.6); this.disque(ton(co, 1.4), 0, -13, 2.1) }
    if (plus === 'casquette') {
      dome(-12, co, -4)
      if (vue === 'cote') this.boite(ton(co, 0.75), 4, -5.6, 10, 2.1, 1); else if (vue === 'face') { this.plein(ton(co, 0.75), () => c.ellipse(0, -4.4, 9, 2.5, 0, 0, TOUR)); this.disque('#ffffffcc', 0, -8.4, 1.9) }
    }
    if (plus === 'chapeau') { dome(-12.6, '#d8c39a', -4.4); this.plein('#c9b185', () => c.ellipse(0, -4, 12, 2.7, 0, 0, TOUR)); this.boite(co, -8.6, -6.8, 17.2, 2, 0.8) }
    if (plus === 'bandeau') this.boite(ton(co, 1.25), -8.5, -7, 17, 2.7, 1.3)
    if (plus === 'queue' && vue === 'dos') { this.boite(ton(m.cheveux, 1.18), -2.6, -7, 5.2, 19, 2.6); this.boite(co, -2.8, -6.6, 5.6, 2, 1) }
    if (plus === 'tresses' && vue === 'cote') for (let i = 0; i < 5; i++) this.disque(i % 2 ? ton(m.cheveux, 1.18) : m.cheveux, -6, 3 + i * 2.6, 2.1 - i * 0.16)
    if (m.coiffure === VOILE) {
      if (vue === 'dos') return this.boite(co, -9, -10.4, 18, 23, 8)
      this.plein(co, () => {
        if (vue === 'face') {
          c.moveTo(-9.2, 2); c.quadraticCurveTo(-10, -11, 0, -11); c.quadraticCurveTo(10, -11, 9.2, 2); c.quadraticCurveTo(9.4, 11.5, 0, 11.6); c.quadraticCurveTo(-9.4, 11.5, -9.2, 2)
          c.moveTo(-6.6, 0); c.quadraticCurveTo(-6.4, 7.6, 0, 7.8); c.quadraticCurveTo(6.4, 7.6, 6.6, 0); c.quadraticCurveTo(6.4, -6.2, 0, -6.4); c.quadraticCurveTo(-6.4, -6.2, -6.6, 0)
        } else { c.moveTo(6.6, -5); c.quadraticCurveTo(4, -11.4, -2, -11); c.quadraticCurveTo(-10.4, -10, -9.4, 2); c.quadraticCurveTo(-9.6, 11, 0, 11.4); c.lineTo(5.4, 8.6); c.quadraticCurveTo(0.6, 7, 0.4, 1); c.quadraticCurveTo(0.6, -4, 6.6, -5) }
      })
    }
    if (d === 'dreads' && vue !== 'face') for (const x of vue === 'dos' ? [-6, -2, 2, 6] : [-6.6, -4]) this.ligne(ton(m.cheveux, 1.22), 0.9, x, -4, x, 11)
  }

  // ---------- le corps

  private manche(m: Modele) { return m.tenue === 4 ? '#e9e4da' : m.tenue === 6 ? '#d8d8df' : ton(m.couleur, 0.88) }
  private buste(m: Modele, vue: Vue) {
    const { c } = this, w = vue === 'cote' ? 6 : 8.6, co = m.couleur, base = m.tenue === 4 ? '#f1ece2' : m.tenue === 2 ? ton(co, 1.16) : m.tenue === COSTUME ? ton(co, 0.8) : co
    const silhouette = () => {
      c.moveTo(-w + 2.4, -26.6); c.quadraticCurveTo(0, -28.2, w - 2.4, -26.6); c.quadraticCurveTo(w + 0.4, -25.6, w + 0.3, -22); c.lineTo(w - 0.7, -11.6); c.quadraticCurveTo(w - 1, -10, w - 2.6, -10)
      c.lineTo(-w + 2.6, -10); c.quadraticCurveTo(-w + 1, -10, -w + 0.7, -11.6); c.lineTo(-w - 0.3, -22); c.quadraticCurveTo(-w - 0.4, -25.6, -w + 2.4, -26.6)
    }
    this.boite(ton(m.peau, 0.84), -2.2, -29.5, 4.4, 5, 1.8)
    if (m.tenue === 1) this.boite(ton(co, 0.76), -w + 1.6, -29.2, 2 * w - 3.2, 5.4, 2.7)
    this.plein(base, silhouette)
    if (m.tenue === 3) { c.save(); c.beginPath(); silhouette(); c.clip(); for (const y of [-24.4, -20.2, -16]) { c.fillStyle = '#ffffffd9'; c.fillRect(-w - 1, y, 2 * w + 2, 1.9) } c.restore() }
    if (m.tenue === 4) { this.boite(co, -w + 2.4, vue === 'dos' ? -19 : -21, 2 * w - 4.8, 11, 1.2); for (const q of vue === 'cote' ? [0] : [-1, 1]) this.ligne(co, 1.7, q * 4.6, -26.4, q * 4.4, -20) }
    if (m.tenue === 5) this.boite(ton(co, 0.8), -3.4, -29.4, 6.8, 3.6, 1.4)
    if (vue === 'face') {
      const col = (fond: string) => { this.plein(fond, () => { c.moveTo(-3.4, -27.3); c.quadraticCurveTo(0, -21.6, 3.4, -27.3) }); this.plein(m.peau, () => { c.moveTo(-2.2, -27.6); c.quadraticCurveTo(0, -24.2, 2.2, -27.6) }) }
      if (m.tenue === 0) { col('#fbfbfc'); this.boite(ton(co, 1.32), 2.2, -21.4, 3.8, 3.2, 0.9); this.ligne(ton(co, 0.8), 0.8, 0, -23.2, 0, -10.6) }
      if (m.tenue === 1) { this.ligne('#fbfbfc', 0.8, -1.7, -26, -1.9, -21.4); this.ligne('#fbfbfc', 0.8, 1.7, -26, 1.9, -20.6); this.boite(ton(co, 0.84), -4.6, -16.8, 9.2, 4.4, 1.8) }
      if (m.tenue === 2) { this.plein('#fbfbfc', () => { c.moveTo(-4, -27.2); c.lineTo(0, -24.4); c.lineTo(-2.8, -22.6); c.moveTo(4, -27.2); c.lineTo(0, -24.4); c.lineTo(2.8, -22.6) }); for (const y of [-21, -17.6, -14.2]) this.disque('#fbfbfc', 0, y, 0.65) }
      if (m.tenue === 4) this.boite(ton(co, 0.82), -2.4, -17.6, 4.8, 3.4, 0.8)
      if (m.tenue === 6) { col('#d8d8df'); this.ligne('#fbfbfc', 0.9, 0, -23, 0, -10.6); for (const x of [-5.4, 2.4]) this.boite(ton(co, 0.82), x, -16, 3, 1.1, 0.5) }
      if (m.tenue === 7) { this.disque('#fbfbfc', 0, -19, 3.2); this.disque(ton(co, 0.82), 0, -19, 1.5) }
      if (m.tenue === COSTUME) { this.plein('#fbfbfc', () => { c.moveTo(-3.6, -27.2); c.lineTo(0, -17.4); c.lineTo(3.6, -27.2) }); this.plein(ton(co, 1.2), () => { c.moveTo(-1.2, -26); c.lineTo(1.2, -26); c.lineTo(1.5, -20.6); c.lineTo(0, -18.4); c.lineTo(-1.5, -20.6) }); this.ligne(ton(co, 0.62), 0.8, 0, -17.2, 0, -10.6) }
    }
    if (m.accessoire === 4 && m.coiffure !== VOILE && m.tenue !== COSTUME) { this.boite('#e2b23f', -5, -29, 10, 4, 2); if (vue !== 'dos') this.boite('#cf9f30', 1.4, -26.4, 3, 7.4, 1.2) }
    this.boite(ton(m.tenue === 4 ? co : base, 0.82), -w + 0.9, -11.8, 2 * w - 1.8, 1.9, 0.9)
  }

  /** Debout ou en marche. `sens` : vers la droite ou vers la gauche, de profil. */
  debout(m: Modele, vue: Vue, sens: number, pas: number, marche: boolean, s: number, colis?: Poser) {
    const { c } = this, e = marche ? sin(pas) : 0, r = marche ? abs(cos(pas)) * 1.1 : 0, manche = this.manche(m), semelle = '#9a9aa4'
    c.save()
    this.plein('#0000001c', () => c.ellipse(0, 0.4, 10.5, 3.4, 0, 0, TOUR))
    c.scale(vue === 'cote' ? sens : 1, 1)
    if (vue === 'cote') {
      for (const q of [-1, 1]) {
        const a = e * q * 0.62, k = marche ? max(0, -cos(pas) * q) * 0.75 : 0, hy = -11.5 - r, gx = sin(a) * 6, gy = hy + cos(a) * 6, fx = gx + sin(a - k) * 5.6, fy = gy + cos(a - k) * 5.6
        this.ligne(q < 0 ? ton(m.pantalon, 0.8) : m.pantalon, 5.2, 0, hy, gx, gy, fx, fy)
        c.save(); c.translate(fx, fy); c.rotate(-(a - k) * 0.8)
        this.boite(q < 0 ? ton(m.chaussures, 0.86) : m.chaussures, -2.8, -0.6, 7.4, 3.4, 1.6); this.boite(semelle, -2.8, 1.9, 7.4, 1, 0.5)
        c.restore()
      }
      c.translate(0, -r)
      if (!colis) this.bras(0, -24, -e * 8.4, -14.5, 1, 6.2, 6.4, 4.9, ton(manche, 0.88), ton(m.peau, 0.9))
      this.buste(m, vue)
      c.save(); c.translate(0.8, -35.5); this.tete(m, vue, s); c.restore()
      colis?.(11.5, -18.5)
      if (colis) this.bras(0, -24, 9.4, -12.4, 1, 8, 8.4, 5, manche, m.peau); else this.bras(0, -24, e * 8.4, -14.5, 1, 6.2, 6.4, 5, manche, m.peau)
    } else {
      for (const q of [-1, 1]) {
        const l = max(0, e * q) * 3.4
        this.boite(m.pantalon, q * 3.5 - 2.7, -13.5 - r, 5.4, 12.4 - l + r, 2.4)
        this.boite(vue === 'dos' ? ton(m.chaussures, 0.86) : m.chaussures, q * 3.5 - 3, -3 - l, 6, 3.9, 1.8); this.boite(semelle, q * 3.5 - 3, -0.1 - l, 6, 1, 0.5)
      }
      c.translate(0, -r)
      const bras = () => { for (const q of [-1, 1]) if (colis) this.bras(q * 8.4, -24, q * 8.6, -12.4, -q, 6.4, 6.6, 4.4, manche, m.peau); else this.bras(q * 7.8, -24, q * 9.4, -13.1 + e * q * 1.5, -q, 5.8, 6, 4.9, manche, m.peau) }
      if (vue === 'dos') { colis?.(0, -18); bras() }
      this.buste(m, vue)
      if (vue === 'face') { colis?.(0, -16.5); bras() }
      c.save(); c.translate(e * 0.35, -35.5); this.tete(m, vue, s); c.restore()
    }
    c.restore()
  }

  /** Assis derrière l'établi. L'origine est le bord arrière du plateau. */
  assis(m: Modele | null, g: Geste, s: number, vif: boolean, colis: Poser, l = 88) {
    const { c, k } = this, n = (s * 0.9) % 1, tour = (s * 0.45) % 1, page = tour < 0.4 ? tour / 0.4 : 1, lx = sin(s * 1.5) * 17
    const pose = { ecrire: [-1.1 + n * 0.9, 0.8, 0.12], lire: [sin(s * 1.3), 0.6, 0], chercher: [lx * 0.09, 0.9, lx * 0.004], lancer: [sin(s * 0.8), 0.3, 0], web: [sin(s * 0.9) * 0.7, 0.4, 0], confier: [0, 0.5, 0], attendre: [sin(s * 0.6 + (m?.graine ?? 0)) * 1.3, 0, sin(s * 0.6) * 0.03] }[g]
    const [rx, creux, penche] = pose
    if (m) {
      this.boite(k.bord, -10.5, -19, 21, 20, 6); this.boite(k.gris, -9.2, -17.8, 18.4, 18, 5)
      c.save(); c.translate(0, 11 + sin(s * 1.9 + m.graine) * 0.3 + creux); c.rotate(penche * 0.35)
      this.buste(m, 'face')
      c.translate(rx * 0.5, -29); c.rotate(penche); c.translate(0, -6.2); this.repos = !vif; this.tete(m, 'face', s, rx); this.repos = false
      c.restore()
    }
    for (const x of [-l / 2 + 4, l / 2 - 8]) this.boite(k.bord, x, 22, 4, 8, 1.5)
    this.boite(k.trait, -l / 2, 1.5, l, 24.5, 7)
    this.boite(k.champ, -l / 2, -1, l, 23, 7)
    this.trait(k.trait, 1.2, () => c.roundRect(-l / 2, -1, l, 23, 7))
    if (!m) return
    const ombre = (x: number, y: number, w: number, h: number) => this.boite('#00000017', x + 0.8, y + 1.6, w, h, 2)
    const bras = (q: number, x: number, y: number) => this.bras(q * 8.2, -12.4 + creux, x, y, -q, 11, 11.4, 5.2, this.manche(m), m.peau)
    if (g === 'ecrire') {
      ombre(-14, 3, 25, 16); this.boite(k.fond, -14, 3, 25, 16, 1.6); this.trait(k.bord, 0.8, () => c.roundRect(-14, 3, 25, 16, 1.6))
      const i = Math.floor((s * 0.9) % 3), px = -10 + 17 * n, py = 7 + i * 4
      for (let j = 0; j <= i; j++) { const w = j < i ? [17, 14, 16][j] : 17 * n; if (w > 0.2) this.ligne(k.encre, 1.2, -10, 7 + j * 4, -10 + w, 7 + j * 4) }
      bras(-1, -13, 8); this.ligne('#e8a13a', 1.7, px, py - 0.6, px + 4.6, py - 7.4); bras(1, px + 3.4, py - 4 + sin(s * 18) * 0.4)
    } else if (g === 'lire') {
      ombre(-18, 3, 36, 17); this.boite(ton(m.couleur, 0.9), -18, 2.4, 36, 17.6, 2.4)
      this.boite(k.fond, -16.6, 2.6, 16.4, 15.6, 1.4); this.boite(k.fond, 0.2, 2.6, 16.4, 15.6, 1.4)
      for (const d of [-13.8, 2.8]) for (let j = 0; j < 4; j++) this.ligne(k.bord, 0.8, d, 5.8 + j * 3.1, d + (j === 3 ? 6.5 : 10.6), 5.8 + j * 3.1)
      const w = cos(page * Math.PI) * 16.4, h = sin(page * Math.PI)
      if (page < 1) this.plein(k.gris, () => { c.moveTo(0, 2.6); c.quadraticCurveTo(w * 0.5, 2.6 - h * 6, w, 2.6 - h * 3); c.lineTo(w, 18.2 - h * 3); c.quadraticCurveTo(w * 0.5, 18.2 - h * 6, 0, 18.2) })
      bras(-1, -17, 9); bras(1, page < 1 ? mix(15, 2, sin(page * Math.PI / 2)) : 17, page < 1 ? 8 - h * 5 : 9)
    } else if (g === 'chercher') {
      for (let j = 0; j < 5; j++) {
        const x = -28 + j * 11.4, pres = max(0, 1 - abs(lx - (x + 5)) / 8), y = 4 - pres * 2
        ombre(x, y, 10, 14); this.boite(j % 2 ? k.gris : k.fond, x, y, 10, 14, 1.6); this.trait(k.bord, 0.8, () => c.roundRect(x, y, 10, 14, 1.6))
        this.ligne(pres > 0.4 ? k.accent : k.bord, 1.1, x + 2.2, y + 3.5, x + 7.8, y + 3.5); this.ligne(k.bord, 0.8, x + 2.2, y + 6.5, x + 5.8, y + 6.5)
      }
      bras(-1, -14, 3)
      this.disque('#bfe0ff55', lx, 8, 5.4); this.trait(k.encre, 1.9, () => c.arc(lx, 8, 5.6, 0, TOUR)); this.ligne(k.encre, 2.6, lx + 4.2, 4, lx + 7, 1.2)
      bras(1, lx + 7.4, 0.6)
    } else if (g === 'lancer') {
      ombre(-25, 1, 46, 18); this.boite('#4a4a55', -25, 0, 46, 18.5, 4); this.boite('#24242b', -22.4, 2.6, 27, 13.4, 2.6)
      this.roue(-15, 9.3, 4, s * 1.7); this.roue(-4.6, 9.3, 3.2, -s * 2.1 + 0.35)
      const z = Math.floor(s * 1.4) % 4, lv = sin(s * 2.2) * 0.5, hx = 13.5 + sin(lv) * 7, hy = 14 - cos(lv) * 7
      for (let j = 0; j < 3; j++) this.disque(j < z ? '#5fd08f' : '#6a6a76', 9.4 + j * 4, 5.2, 1.35)
      this.ligne('#c9c9d2', 1.8, 13.5, 14, hx, hy); bras(-1, -19, 2); this.disque(m.couleur, hx, hy, 2.2); bras(1, hx + 1, hy - 2)
    } else if (g === 'web') {
      // Un ordinateur portable, vu de derrière
      bras(-1, -11, 3); bras(1, 11, 3)
      ombre(-15, 0, 30, 17); this.boite(k.gris, -14, -3, 28, 18.5, 2.4); this.trait(k.bord, 0.9, () => c.roundRect(-14, -3, 28, 18.5, 2.4)); this.boite(k.bord, -16, 15.4, 32, 2.6, 1.3)
      this.trait(k.encre, 1.1, () => c.arc(0, 6, 4.6, 0, TOUR))
      for (let i = 0; i < 2; i++) this.trait(k.encre, 0.8, () => c.ellipse(0, 6, max(0.1, abs(cos(s * 0.9 + i * Math.PI / 2)) * 4.6), 4.6, 0, 0, TOUR))
      this.ligne(k.encre, 0.8, -4.6, 6, 4.6, 6)
    } else if (g === 'confier') { colis(0, 7); bras(-1, -8, 7); bras(1, 8, 7) }
    else {
      // Une pause : la tasse tenue à deux mains, au milieu.
      this.plein('#00000017', () => c.ellipse(0.8, 13, 7.4, 2.4, 0, 0, TOUR))
      this.boite(ton(m.couleur, 1.35), -5, 0.6, 10, 12.2, 2.6); this.plein(ton(m.couleur, 1.65), () => c.ellipse(0, 2.2, 4.6, 1.8, 0, 0, TOUR)); this.plein('#6b4430', () => c.ellipse(0, 2.4, 3.7, 1.2, 0, 0, TOUR))
      if (vif) for (const q of [0, 1]) this.trait(k.bord, 0.8, () => { for (let j = 0; j <= 6; j++) c.lineTo(-1.3 + q * 2.6 + sin(s * 2 + j * 0.9 + q) * 0.9, -0.6 - j * 1.1) })
      bras(-1, -6, 8.4); bras(1, 6, 8.4)
    }
  }
  private roue(x: number, y: number, r: number, a: number) {
    const { c } = this
    for (let j = 0; j < 4; j++) { const b = a + j * Math.PI / 4, X = cos(b) * (r + 1), Y = sin(b) * (r + 1); this.ligne('#d9d9e0', 1.9, x - X, y - Y, x + X, y + Y) }
    this.disque('#d9d9e0', x, y, r); this.plein('#24242b', () => c.arc(x, y, r * 0.38, 0, TOUR))
  }
}

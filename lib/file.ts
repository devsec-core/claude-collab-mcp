/**
 * La file d'attente des fichiers, sans disque ni réseau. Un fichier appartient à une seule tâche à la fois,
 * jusqu'à ce que cette tâche soit finie ou libérée : le suivant part ainsi de la dernière version.
 */
export type Occupation = {
  tient: { f: string; t: number }[]
  /** `libre` : depuis quand ce fichier libre est refusé à cette tâche, car une autre est devant elle. */
  attend: { f: string; t: number; libre?: number }[]
}
export type Occupations = Record<number, Occupation>

/** Passé ce délai, un fichier libre n'attend plus celui qui était devant. */
export const PATIENCE = 30 * 60_000
export const meme = (a: string, b: string) => a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase()

const premiers = (o: Occupations, actives: Set<number>, f: string, quoi: 'tient' | 'attend') =>
  Object.entries(o).flatMap(([n, x]) => { const l = actives.has(Number(n)) ? x[quoi].find((y) => meme(y.f, f)) : undefined; return l ? [{ n: Number(n), t: l.t }] : [] })
    .sort((a, b) => a.t - b.t || a.n - b.n)
/** La tâche qui tient ce fichier, ou null. */
export const tenuPar = (o: Occupations, actives: Set<number>, f: string) => premiers(o, actives, f, 'tient')[0]?.n ?? null
/** Les tâches qui attendent ce fichier, dans l'ordre d'arrivée. */
export const file = (o: Occupations, actives: Set<number>, f: string) => premiers(o, actives, f, 'attend').map((x) => x.n)

/** Vrai si `n`, en attendant `de`, l'empêcherait aussi de finir : les deux s'attendraient sans fin. */
function croise(o: Occupations, actives: Set<number>, n: number, de: number) {
  const vus = new Set<number>(), suite = [de]
  for (let x = suite.pop(); x !== undefined; x = suite.pop()) {
    if (x === n) return true
    if (vus.has(x)) continue
    vus.add(x)
    for (const a of o[x]?.attend ?? []) { const p = tenuPar(o, actives, a.f); if (p !== null && p !== x) suite.push(p) }
  }
  return false
}

export type Reponse = { f: string; etat: 'a-vous' } | { f: string; etat: 'occupe' | 'pas-votre-tour'; par: number; rang: number; croise: boolean }
/** La tâche `n` veut modifier ces fichiers. Rend une réponse par fichier, et ce qu'elle tient ou attend ensuite. */
export function demander(o: Occupations, actives: Set<number>, n: number, fichiers: string[], t: number): { reponses: Reponse[]; suite: Occupation } {
  const suite: Occupation = structuredClone(o[n] ?? { tient: [], attend: [] }), reponses: Reponse[] = []
  for (const f of fichiers) {
    const vue = { ...o, [n]: suite }, par = tenuPar(vue, actives, f)
    if (par === n) { suite.attend = suite.attend.filter((x) => !meme(x.f, f)); reponses.push({ f, etat: 'a-vous' }); continue }
    let mien = suite.attend.find((x) => meme(x.f, f))
    const avant = file(vue, actives, f), devant = mien ? avant.slice(0, avant.indexOf(n)) : avant
    if (par === null && mien && devant.length) mien.libre ??= t
    if (par === null && (!devant.length || (mien?.libre !== undefined && t - mien.libre >= PATIENCE))) {
      suite.attend = suite.attend.filter((x) => x !== mien)
      suite.tient = [...suite.tient.filter((x) => !meme(x.f, f)), { f, t }]
      reponses.push({ f, etat: 'a-vous' })
      continue
    }
    if (!mien) suite.attend.push(mien = { f, t, ...(par === null && { libre: t }) })
    if (par !== null) delete mien.libre
    const chez = par ?? devant[0]
    reponses.push({ f, etat: par === null ? 'pas-votre-tour' : 'occupe', par: chez, rang: devant.length + 1, croise: croise({ ...o, [n]: suite }, actives, n, chez) })
  }
  return { reponses, suite }
}
/** Les fichiers attendus par `n` dont le tour est venu. */
export const prets = (o: Occupations, actives: Set<number>, n: number) =>
  (o[n]?.attend ?? []).map((x) => x.f).filter((f) => tenuPar(o, actives, f) === null && file(o, actives, f)[0] === n)

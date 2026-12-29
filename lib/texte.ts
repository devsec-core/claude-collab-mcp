/** Mise en forme simple d'un document : titres, listes, code et paragraphes. Le reste s'affiche tel quel. */
export type Bloc = { genre: 'titre'; niveau: 2 | 3; texte: string } | { genre: 'liste'; ordre: boolean; lignes: string[] } | { genre: 'code'; texte: string } | { genre: 'texte'; texte: string }

export function blocs(source: string): Bloc[] {
  const l: Bloc[] = [], lignes = source.replaceAll('\r\n', '\n').split('\n')
  for (let i = 0; i < lignes.length; i++) {
    const x = lignes[i], titre = /^(#{1,6})\s+(.+?)\s*#*$/.exec(x), point = /^\s*(?:[-*+]|(\d+)[.)])\s+(.+)$/.exec(x), avant = l.at(-1)
    if (/^\s*```/.test(x)) {
      const debut = ++i
      while (i < lignes.length && !/^\s*```/.test(lignes[i])) i++
      l.push({ genre: 'code', texte: lignes.slice(debut, i).join('\n') })
    } else if (titre) l.push({ genre: 'titre', niveau: titre[1].length < 3 ? 2 : 3, texte: titre[2] })
    else if (point) {
      const ordre = !!point[1]
      if (avant?.genre === 'liste' && avant.ordre === ordre && lignes[i - 1].trim()) avant.lignes.push(point[2])
      else l.push({ genre: 'liste', ordre, lignes: [point[2]] })
    } else if (x.trim()) {
      if (i && lignes[i - 1].trim() && avant?.genre === 'texte') avant.texte += `\n${x}`
      else if (i && /^\s+\S/.test(x) && lignes[i - 1].trim() && avant?.genre === 'liste') avant.lignes[avant.lignes.length - 1] += ` ${x.trim()}`
      else l.push({ genre: 'texte', texte: x })
    }
  }
  return l
}
/** Découpe **gras** et `code` dans une ligne. */
export const morceaux = (t: string) => t.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/).filter(Boolean).map((m) =>
  /^\*\*.+\*\*$/s.test(m) ? { genre: 'gras' as const, texte: m.slice(2, -2) } : /^`.+`$/s.test(m) ? { genre: 'code' as const, texte: m.slice(1, -1) } : { genre: 'simple' as const, texte: m })

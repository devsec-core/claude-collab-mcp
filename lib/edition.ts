/** Les boutons de l'éditeur : ce qu'il faut remplacer dans le texte, et ce qui reste sélectionné ensuite. */
export type Style = 'titre' | 'liste' | 'gras'
export type Remplacement = { debut: number; fin: number; par: string; selection: [number, number] }

const DEBUTS = { titre: '## ', liste: '- ' }

/** Applique un style à la sélection, ou le retire s'il y est déjà. */
export function styler(t: string, a: number, b: number, style: Style): Remplacement {
  if (style === 'gras') {
    if (t.slice(a - 2, a) === '**' && t.slice(b, b + 2) === '**') return { debut: a - 2, fin: b + 2, par: t.slice(a, b), selection: [a - 2, b - 2] }
    return { debut: a, fin: b, par: `**${t.slice(a, b)}**`, selection: [a + 2, b + 2] }
  }
  const signe = DEBUTS[style], debut = t.lastIndexOf('\n', a - 1) + 1, suite = t.indexOf('\n', b), fin = suite < 0 ? t.length : suite
  const lignes = t.slice(debut, fin).split('\n'), pleines = lignes.filter((l) => l.trim())
  const retirer = pleines.length > 0 && pleines.every((l) => l.startsWith(signe))
  const par = lignes.map((l) => (retirer ? l.slice(l.startsWith(signe) ? signe.length : 0) : l.trim() || lignes.length === 1 ? signe + l.replace(/^(#{1,6}|[-*+])\s+/, '') : l)).join('\n')
  return { debut, fin, par, selection: a === b ? [debut + par.length, debut + par.length] : [debut, debut + par.length] }
}

export type Dossier = { nom: string; dossiers: Dossier[]; fichiers: { nom: string; chemin: string }[]; total: number }
/** Range les chemins par dossier, dans l'ordre alphabétique. */
export function ranger(chemins: string[]): Dossier {
  const neuf = (nom: string): Dossier => ({ nom, dossiers: [], fichiers: [], total: 0 })
  const racine = neuf(''), connus = new Map([['', racine]])
  const ouvrir = (chemin: string): Dossier => {
    const deja = connus.get(chemin)
    if (deja) return deja
    const i = chemin.lastIndexOf('/'), d = neuf(chemin.slice(i + 1))
    connus.set(chemin, d)
    ouvrir(i < 0 ? '' : chemin.slice(0, i)).dossiers.push(d)
    return d
  }
  for (const chemin of chemins) {
    const i = chemin.lastIndexOf('/')
    ouvrir(i < 0 ? '' : chemin.slice(0, i)).fichiers.push({ nom: chemin.slice(i + 1), chemin })
  }
  const finir = (d: Dossier): number => {
    const ordre = (a: { nom: string }, b: { nom: string }) => a.nom.localeCompare(b.nom, undefined, { numeric: true })
    d.dossiers.sort(ordre); d.fichiers.sort(ordre)
    return d.total = d.fichiers.length + d.dossiers.reduce((n, x) => n + finir(x), 0)
  }
  finir(racine)
  return racine
}

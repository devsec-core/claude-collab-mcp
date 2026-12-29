// Réunit les licences des bibliothèques et de la police livrées avec le programme.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export function licences(racine) {
  const { packages } = JSON.parse(readFileSync(join(racine, 'package-lock.json'), 'utf8')), vues = new Set(), textes = []
  for (const [chemin, p] of Object.entries(packages).sort(([a], [b]) => a.localeCompare(b))) {
    const d = join(racine, chemin)
    if (!chemin || p.dev || p.devOptional || !existsSync(d)) continue
    const nom = `${chemin.split('node_modules/').at(-1)} ${p.version}`
    if (vues.has(nom)) continue
    vues.add(nom)
    const f = readdirSync(d).find((x) => /^(licen[cs]e|copying)/i.test(x))
    textes.push(`${nom}\nLicense: ${p.license ?? 'see package'}\n\n${f ? readFileSync(join(d, f), 'utf8').trim() : 'No license file is included in this package.'}`)
  }
  textes.push(`Hanken Grotesk (font)\nLicense: OFL-1.1\n\n${readFileSync(join(racine, 'site', 'hanken-OFL.txt'), 'utf8').trim()}`)
  return `Third-party components used by Claude Collab MCP\n\n${textes.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`
}

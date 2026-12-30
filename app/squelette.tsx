import { tr } from '../lib/langue.ts'
import { Logo } from './logo.tsx'

export type Forme = 'discussion' | 'page' | 'graphe'
const Lignes = ({ l }: { l: number[] }) => l.map((x) => <i key={x} style={{ width: `${x}%` }} />)

/** Forme de la page, montrée pendant que la vraie se prépare. */
export const Squelette = ({ forme = 'discussion' }: { forme?: Forme }) => (
  <div className={forme === 'discussion' ? 'cadre salle squelette' : 'cadre squelette'}>
    {forme === 'discussion' && <title>{tr('Discussion')}</title>}
    <p role="status" className="masque">{tr('Ouverture du projet')}</p>
    <div className="barre" aria-hidden="true">
      <span className="marque"><Logo /><i /></span><span className="ici"><i /></span><span className="loupe"><i /></span>
      <nav>{[62, 44, 70, 66, 74].map((l, n) => <a key={n}><i /><i style={{ width: `${l}%` }} /></a>)}</nav>
      <span className="compte-vide"><i /><i /></span>
    </div>
    {forme === 'page' && <main className="page" aria-hidden="true">
      <div className="titre"><i /></div>
      <div className="lignes"><Lignes l={[86, 58]} /></div>
      {[[46, 82], [38, 70], [52, 90], [42, 64]].map((l) => <div key={l[0]} className="carte"><Lignes l={l} /></div>)}
    </main>}
    {forme === 'graphe' && <main className="plan" aria-hidden="true">
      <div className="carte"><i /><i /><i /></div>
      {[1, 2, 3, 4].map((n) => <div key={n} className="carte"><i /></div>)}
    </main>}
    {forme === 'discussion' && <main className="discussion" aria-hidden="true">
      <div className="fil">{[[88, 64], [94, 78, 40], [72, 52]].map((lignes, n) => (
        <div key={n} className="carte"><p><i /><i /></p><Lignes l={lignes} /></div>
      ))}</div>
      <div className="saisie"><i /></div>
    </main>}
  </div>
)

import { tr } from '../lib/langue.ts'
import { Logo } from './logo.tsx'

/** Forme de la discussion, montrée pendant que la vraie page se prépare. */
export const Squelette = () => (
  <div className="cadre salle squelette">
    <title>{tr('Discussion')}</title>
    <p role="status" className="masque">{tr('Ouverture du projet')}</p>
    <div className="barre" aria-hidden="true">
      <span className="marque"><Logo /><i /></span><span className="ici"><i /></span><span className="loupe"><i /></span>
      <nav>{[62, 44, 70, 66, 74].map((l, n) => <a key={n}><i /><i style={{ width: `${l}%` }} /></a>)}</nav>
      <span className="compte-vide"><i /><i /></span>
    </div>
    <main className="discussion" aria-hidden="true">
      <div className="fil">{[[88, 64], [94, 78, 40], [72, 52]].map((lignes, n) => (
        <div key={n} className="carte"><p><i /><i /></p>{lignes.map((l) => <i key={l} style={{ width: `${l}%` }} />)}</div>
      ))}</div>
      <div className="saisie"><i /></div>
    </main>
  </div>
)

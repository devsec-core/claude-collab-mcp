'use client'
import { useMemo, useState } from 'react'
import { ranger, type Dossier } from '../../lib/arbre-forme.ts'
import { nombres, tr } from '../../lib/langue.ts'

const TROUVES = 100

export function Arbre({ chemins, adresse }: { chemins: string[]; adresse: string }) {
  const [q, setQ] = useState('')
  const racine = useMemo(() => ranger(chemins), [chemins])
  const mots = q.toLowerCase().split(/\s+/).filter(Boolean)
  const trouves = mots.length ? chemins.filter((c) => { const m = c.toLowerCase(); return mots.every((x) => m.includes(x)) }) : null
  const fichier = (chemin: string, nom: string) => <li key={chemin}><a href={`${adresse}/${chemin.split('/').map(encodeURIComponent).join('/')}`} target="_blank" rel="noreferrer">{nom}</a></li>
  return (
    <>
      <label className="filtre-fichiers">{tr('Trouver un fichier')}<input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck={false} /></label>
      <p role="status" className="masque">{trouves ? (trouves.length > 1 ? tr('{0} fichiers trouvés', trouves.length) : trouves.length ? tr('Un fichier trouvé') : '') : ''}</p>
      {!trouves ? <div className="arbre"><Contenu d={racine} fichier={fichier} /></div>
        : trouves.length ? <><ul className="arbre">{trouves.slice(0, TROUVES).map((c) => fichier(c, c))}</ul>
          {trouves.length > TROUVES && <p className="avis">{tr('Les {0} premiers résultats sur {1}. Précisez votre recherche.', TROUVES, nombres.format(trouves.length))}</p>}</>
          : <p className="rien">{tr('Aucun fichier ne correspond.')}</p>}
    </>
  )
}
type Ligne = (chemin: string, nom: string) => React.ReactNode
const Contenu = ({ d, fichier }: { d: Dossier; fichier: Ligne }) => (
  <ul>{d.dossiers.map((x) => <li key={`${x.nom}/`}><Branche d={x} fichier={fichier} /></li>)}{d.fichiers.map((f) => fichier(f.chemin, f.nom))}</ul>
)
/** Le contenu d'un dossier n'est dessiné qu'une fois ouvert : un grand projet reste rapide. */
function Branche({ d, fichier }: { d: Dossier; fichier: Ligne }) {
  const [vu, setVu] = useState(false)
  return (
    <details onToggle={(e) => { if (e.currentTarget.open) setVu(true) }}>
      <summary><span>{d.nom}</span><small>{d.total > 1 ? tr('{0} fichiers', nombres.format(d.total)) : tr('1 fichier')}</small></summary>
      {vu && <Contenu d={d} fichier={fichier} />}
    </details>
  )
}

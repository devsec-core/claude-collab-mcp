'use client'
import Link from 'next/link'
import { useState } from 'react'
import { groupes, type Etape } from '../../lib/guide.ts'
import { dire, tr } from '../../lib/langue.ts'

const plat = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('’', "'").toLowerCase()

/** Tous les sujets du guide, rangés par moment d'usage. La recherche les ouvre. */
export function Sujets({ etapes }: { etapes: Etape[] }) {
  const [cherche, setCherche] = useState('')
  const mots = plat(cherche).split(/\s+/).filter(Boolean)
  const trouves = etapes.filter((e) => { const t = plat([e.titre, ...e.texte].map(dire).join(' ')); return mots.every((m) => t.includes(m)) })
  return (
    <>
      <label className="chercher-sujet"><span className="masque">{tr('Chercher dans le guide')}</span>
        <input type="search" value={cherche} onChange={(e) => setCherche(e.target.value)} placeholder={tr('Chercher dans le guide')} autoComplete="off" /></label>
      <p role="status" className={mots.length ? 'avis' : 'masque'}>{mots.length ? (trouves.length > 1 ? tr('{0} sujets trouvés', trouves.length) : trouves.length ? tr('Un sujet trouvé') : tr('Aucun sujet ne correspond. Essayez un autre mot.')) : ''}</p>
      {groupes.map(([id, nom]) => { const l = trouves.filter((e) => e.groupe === id); return l.length > 0 && (
        <section key={id} className="groupe-sujets">
          <h2>{dire(nom)}</h2>
          <div className="sujets">{l.map((e) => (
            <details key={`${e.id}${mots.length > 0}`} name={mots.length ? undefined : 'sujet'} open={mots.length > 0 && trouves.length <= 3}>
              <summary>{dire(e.titre)}</summary>
              {e.texte.map((t) => <p key={t}>{dire(t)}</p>)}
              {e.lien && <Link href={e.lien.adresse}>{dire(e.lien.nom)}</Link>}
            </details>
          ))}</div>
        </section>
      ) })}
    </>
  )
}

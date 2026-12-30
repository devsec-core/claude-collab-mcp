'use client'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { Personne } from '../lib/config.ts'
import { Photo } from './photo.tsx'
import { tr } from '../lib/langue.ts'

const Equipe = () => <svg width="22" height="22" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M2.5 14.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11.75 3.7a2.5 2.5 0 0 1 0 4.6M13.25 10.9c1.5.6 2.25 1.9 2.25 3.6" /></svg>

/** Toute l'équipe (`''`) ou une personne. Le focus reste sur le bouton ; les flèches parcourent la liste. */
export function ChoixPersonne({ personnes, qui, choisir }: { personnes: Personne[]; qui: string; choisir: (login: string) => void }) {
  const id = useId(), boite = useRef<HTMLDivElement>(null), liste = useRef<HTMLDivElement>(null)
  const [ouvert, setOuvert] = useState(false)
  const [i, setI] = useState(0)
  const choix = [null, ...personnes], actuel = Math.max(0, choix.findIndex((p) => p?.login === qui))
  const contenu = (p: Personne | null) => <>{p ? <Photo id={p.id} taille={22} /> : <Equipe />}<span>{p ? tr('Claude de {0}', p.login) : tr('Toute l’équipe')}</span></>

  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: PointerEvent) => { if (!boite.current?.contains(e.target as Node)) setOuvert(false) }
    addEventListener('pointerdown', dehors)
    return () => removeEventListener('pointerdown', dehors)
  }, [ouvert])
  useEffect(() => { if (ouvert) liste.current?.children[i]?.scrollIntoView({ block: 'nearest' }) }, [ouvert, i])

  const ouvrir = () => { setI(actuel); setOuvert(true) }
  const prendre = (n: number) => { choisir(choix[n]?.login ?? ''); setOuvert(false) }
  function clavier(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || (e.altKey && !e.key.startsWith('Arrow'))) return
    if (!ouvert) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ouvrir() } return }
    if (e.key === 'Tab') return setOuvert(false)
    const vers: Record<string, number> = { ArrowDown: Math.min(i + 1, choix.length - 1), ArrowUp: Math.max(i - 1, 0), Home: 0, End: choix.length - 1 }
    if (e.key in vers) { e.preventDefault(); setI(vers[e.key]) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); prendre(i) }
    else if (e.key === 'Escape') { e.preventDefault(); setOuvert(false) }
    else if (e.key.length === 1) {
      // Une lettre mène à la prochaine personne dont le nom commence ainsi.
      const suite = choix.map((_, n) => (i + 1 + n) % choix.length).find((n) => choix[n]?.login.toLowerCase().startsWith(e.key.toLowerCase()))
      if (suite !== undefined) setI(suite)
    }
  }
  return (
    <div ref={boite} className="choix-personne">
      <button type="button" role="combobox" aria-label={tr('Personne')} aria-haspopup="listbox" aria-expanded={ouvert} aria-controls={id}
        aria-activedescendant={ouvert ? `${id}-${i}` : undefined} onClick={() => (ouvert ? setOuvert(false) : ouvrir())} onKeyDown={clavier} onBlur={() => setOuvert(false)}>
        {contenu(choix[actuel])}
        <svg className="fleche" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 7L9 11.5L13.5 7" /></svg>
      </button>
      {/* Sans preventDefault, appuyer dans la liste enlèverait le focus du bouton et la fermerait avant le clic. */}
      <div ref={liste} id={id} role="listbox" aria-label={tr('Personne')} hidden={!ouvert} onMouseDown={(e) => e.preventDefault()}>
        {choix.map((p, n) => <div key={p?.login ?? ''} id={`${id}-${n}`} role="option" aria-selected={n === actuel} data-vu={n === i || undefined} onPointerMove={() => setI(n)} onClick={() => prendre(n)}>
          {contenu(p)}<svg className="coche" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 9.5L7 13L14.5 5.5" /></svg></div>)}
      </div>
    </div>
  )
}

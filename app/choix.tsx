'use client'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

/** `lettres` : ce que l'on tape pour y aller, si ce n'est pas le nom affiché. */
export type Option = { valeur: string; nom: string; image?: ReactNode; lettres?: string }

/** Une liste déroulante au style du site. Le focus reste sur le bouton ; les flèches parcourent la liste. */
export function Choix({ options, valeur, choisir, nom }: { options: Option[]; valeur: string; choisir: (v: string) => void; nom: string }) {
  const id = useId(), boite = useRef<HTMLDivElement>(null), liste = useRef<HTMLDivElement>(null)
  const [ouvert, setOuvert] = useState(false)
  const [i, setI] = useState(0)
  const tape = useRef({ texte: '', t: 0 })
  const actuel = Math.max(0, options.findIndex((o) => o.valeur === valeur))
  const contenu = (o: Option) => <>{o.image}<span>{o.nom}</span></>

  useEffect(() => {
    if (!ouvert) return
    const dehors = (e: PointerEvent) => { if (!boite.current?.contains(e.target as Node)) setOuvert(false) }
    addEventListener('pointerdown', dehors)
    return () => removeEventListener('pointerdown', dehors)
  }, [ouvert])
  useEffect(() => { if (ouvert) liste.current?.children[i]?.scrollIntoView({ block: 'nearest' }) }, [ouvert, i])

  const ouvrir = () => { setI(actuel); setOuvert(true) }
  const prendre = (n: number) => { choisir(options[n].valeur); setOuvert(false) }
  /** Taper le début d'un nom y mène. Pour un dépôt, le nom après « / » compte aussi. */
  function chercher(lettre: string) {
    const m = tape.current, suite = Date.now() - m.t < 700
    m.texte = (suite ? m.texte : '') + lettre.toLowerCase()
    m.t = Date.now()
    const debut = m.texte.length > 1 ? i : i + 1
    const n = options.map((_, k) => (debut + k) % options.length).find((k) => [options[k].lettres ?? options[k].nom, options[k].nom.split('/').at(-1)!].some((x) => x.toLowerCase().startsWith(m.texte)))
    if (n !== undefined) setI(n)
  }
  function clavier(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || (e.altKey && !e.key.startsWith('Arrow'))) return
    if (!ouvert) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); ouvrir() } return }
    if (e.key === 'Tab') return setOuvert(false)
    const vers: Record<string, number> = { ArrowDown: Math.min(i + 1, options.length - 1), ArrowUp: Math.max(i - 1, 0), Home: 0, End: options.length - 1 }
    if (e.key in vers) { e.preventDefault(); setI(vers[e.key]) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); prendre(i) }
    else if (e.key === 'Escape') { e.preventDefault(); setOuvert(false) }
    else if (e.key.length === 1) chercher(e.key)
  }
  return (
    <div ref={boite} className="choix-liste">
      <button type="button" role="combobox" aria-label={nom} aria-haspopup="listbox" aria-expanded={ouvert} aria-controls={id}
        aria-activedescendant={ouvert ? `${id}-${i}` : undefined} onClick={() => (ouvert ? setOuvert(false) : ouvrir())} onKeyDown={clavier} onBlur={() => setOuvert(false)}>
        {contenu(options[actuel])}
        <svg className="fleche" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 7L9 11.5L13.5 7" /></svg>
      </button>
      {/* Sans preventDefault, appuyer dans la liste enlèverait le focus du bouton et la fermerait avant le clic. */}
      <div ref={liste} id={id} role="listbox" aria-label={nom} hidden={!ouvert} onMouseDown={(e) => e.preventDefault()}>
        {options.map((o, n) => <div key={o.valeur} id={`${id}-${n}`} role="option" aria-selected={n === actuel} data-vu={n === i || undefined} onPointerMove={() => setI(n)} onClick={() => prendre(n)}>
          {contenu(o)}<svg className="coche" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 9.5L7 13L14.5 5.5" /></svg></div>)}
      </div>
    </div>
  )
}

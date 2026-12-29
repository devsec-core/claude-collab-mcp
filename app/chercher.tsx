'use client'
import Link from 'next/link'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Trouve } from '../lib/recherche.ts'
import { dire, tr } from '../lib/langue.ts'

type Reponse = { q: string; total: number; resultats: Trouve[] }

/** Recherche ouverte depuis n'importe quelle page, avec Ctrl + K ou la loupe. */
export function Chercher({ actif }: { actif: boolean }) {
  const boite = useRef<HTMLDialogElement>(null), champ = useRef<HTMLInputElement>(null), liste = useRef<HTMLDivElement>(null)
  const [q, setQ] = useState('')
  const [r, setR] = useState<Reponse | null>(null)
  const [erreur, setErreur] = useState('')
  const [i, setI] = useState(0)
  const [touche, setTouche] = useState('Ctrl K')
  const demande = q.trim()

  const ouvrir = () => { if (!boite.current?.open) boite.current?.showModal(); champ.current?.select() }
  const fermer = () => boite.current?.close()
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setTouche('⌘ K')
    const clavier = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); ouvrir() }
    }
    addEventListener('keydown', clavier)
    return () => removeEventListener('keydown', clavier)
  }, [])

  useEffect(() => {
    if (!demande) { setR(null); setErreur(''); return }
    const fin = new AbortController()
    const t = setTimeout(async () => {
      try {
        const x = await fetch(`/api/recherche?${new URLSearchParams({ q: demande })}`, { signal: fin.signal })
        if (x.status === 401 || x.redirected) return location.assign('/ferme')
        const d = await x.json()
        if (fin.signal.aborted) return
        if (d.resultats) { setR({ q: demande, ...d }); setI(0); setErreur('') } else setErreur(d.erreur ?? tr('La recherche a échoué.'))
      } catch { if (!fin.signal.aborted) setErreur(tr('La connexion a été perdue. Réessayez.')) }
    }, 150)
    return () => { clearTimeout(t); fin.abort() }
  }, [demande])

  const l = r?.resultats ?? []
  useEffect(() => { liste.current?.children[i]?.scrollIntoView({ block: 'nearest' }) }, [i])
  function clavier(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing) return
    // Un champ de recherche garde Échap pour s'effacer : ici, une seule pression ferme.
    if (e.key === 'Escape') { e.preventDefault(); fermer() }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && l.length) { e.preventDefault(); setI((i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length) }
    // Tant que les résultats ne correspondent pas à ce qui est écrit, Entrée n'ouvre rien.
    if (e.key === 'Enter') { e.preventDefault(); if (r?.q === demande) (liste.current?.children[i] as HTMLElement | undefined)?.click() }
  }
  return (
    <>
      <Link className="loupe" href="/recherche" aria-label={tr('Rechercher')} title={tr('Rechercher ({0})', touche)} aria-current={actif ? 'page' : undefined}
        onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); ouvrir() }}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><circle cx="7.75" cy="7.75" r="5" /><path d="M11.5 11.5L15.5 15.5" /></svg>
        <span>{tr('Rechercher')}</span><kbd>{touche}</kbd>
      </Link>
      <dialog ref={boite} className="palette" aria-label={tr('Rechercher')} onClick={(e) => { if (e.target === boite.current) fermer() }}>
        <div>
          <div className="champ">
            <input ref={champ} type="search" role="combobox" aria-expanded={l.length > 0} aria-controls="trouves" aria-activedescendant={l.length ? `trouve-${i}` : undefined} aria-autocomplete="list"
              value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={clavier} aria-label={tr('Mots à chercher')} placeholder={tr('Une tâche, un message, un document')} maxLength={200} autoComplete="off" />
            <button type="button" className="lien" onClick={fermer}>{tr('Fermer')}</button>
          </div>
          <div ref={liste} id="trouves" role="listbox" aria-label={tr('Résultats')} className="trouves" hidden={!l.length}>
            {l.map((x, k) => {
              const p = { id: `trouve-${k}`, role: 'option', 'aria-selected': k === i, tabIndex: -1, onClick: fermer, onMouseMove: () => setI(k) }
              const contenu = <><small>{dire(x.genre)}</small><strong>{x.titre}</strong><span>{x.extrait.map(([t, oui], n) => (oui ? <mark key={n}>{t}</mark> : t))}</span></>
              // Un message se trouve dans la page de la discussion : le navigateur y va lui-même.
              return x.genre === 'Message' ? <a key={x.adresse} href={x.adresse} {...p}>{contenu}</a> : <Link key={x.adresse} href={x.adresse} prefetch={false} {...p}>{contenu}</Link>
            })}
          </div>
          <p role="status" className={erreur ? 'erreur' : 'avis'}>{erreur || (!demande ? tr('Écrivez un ou plusieurs mots.') : r?.q !== demande ? tr('Recherche en cours') : !r.total ? tr('Rien ne contient « {0} ».', demande) : r.total === 1 ? tr('Un résultat') : tr('{0} résultats', r.total))}
            {!erreur && r && r.total > l.length && <> <Link href={`/recherche?${new URLSearchParams({ q: demande })}`} onClick={fermer}>{tr('Les voir tous')}</Link></>}</p>
        </div>
      </dialog>
    </>
  )
}

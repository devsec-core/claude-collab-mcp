'use client'
import { useDeferredValue, useRef, useState, type KeyboardEvent } from 'react'
import { styler, type Style } from '../lib/edition.ts'
import { Texte } from './texte.tsx'
import { dire, tr } from '../lib/langue.ts'

const boutons: [Style, string][] = [['titre', 'Titre'], ['liste', 'Liste'], ['gras', 'Gras']]

/** Texte d'un document à gauche, résultat à droite. Sur petit écran, l'un ou l'autre. */
export function Editeur({ depart = '' }: { depart?: string }) {
  const [texte, setTexte] = useState(depart)
  const [apercu, setApercu] = useState(false)
  const zone = useRef<HTMLTextAreaElement>(null), vu = useDeferredValue(texte)
  function appliquer(s: Style) {
    const z = zone.current!, r = styler(z.value, z.selectionStart, z.selectionEnd, s)
    z.focus()
    z.setSelectionRange(r.debut, r.fin)
    // Cette commande garde « Annuler » ; à défaut, le texte est remplacé directement.
    if (!document.execCommand('insertText', false, r.par)) { z.setRangeText(r.par); setTexte(z.value) }
    z.setSelectionRange(...r.selection)
  }
  function clavier(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') { e.preventDefault(); appliquer('gras') }
  }
  return (
    <div className="editeur" data-apercu={apercu}>
      <div className="outillage">
        <div role="group" aria-label={tr('Mise en forme')} className="styles">{boutons.map(([s, nom]) => <button key={s} type="button" className={s === 'gras' ? s : undefined} onClick={() => appliquer(s)}>{dire(nom)}</button>)}</div>
        <button type="button" className="bascule" aria-pressed={apercu} onClick={() => setApercu(!apercu)}>{apercu ? tr('Écrire') : tr('Aperçu')}</button>
      </div>
      <label>{tr('Texte')}<textarea ref={zone} className="long" name="texte" required maxLength={200_000} value={texte} onChange={(e) => setTexte(e.target.value)} onKeyDown={clavier} /></label>
      <section aria-label={tr('Aperçu')}><p>{tr('Aperçu')}</p>{vu.trim() ? <Texte source={vu} /> : <p className="avis">{tr('Votre document apparaîtra ici, mis en forme.')}</p>}</section>
    </div>
  )
}

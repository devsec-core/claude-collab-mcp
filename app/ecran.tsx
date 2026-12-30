'use client'
import { useEffect } from 'react'

const CHAMP = 'textarea, input:not([type=radio], [type=checkbox], [type=hidden]), select'
/** Sur téléphone : signale quand la personne écrit, et donne la hauteur qui reste au-dessus du clavier. */
export function Ecran() {
  useEffect(() => {
    const racine = document.documentElement, v = window.visualViewport
    let t: ReturnType<typeof setTimeout>
    const entre = (e: FocusEvent) => { if ((e.target as Element).matches?.(CHAMP)) { clearTimeout(t); racine.dataset.ecrit = '' } }
    // Un léger délai : sinon la page bouge sous le doigt et le bouton touché est manqué.
    const sort = () => { clearTimeout(t); t = setTimeout(() => { if (!document.activeElement?.matches(CHAMP)) delete racine.dataset.ecrit }, 250) }
    const mesurer = () => {
      if (!v || v.scale > 1.01) return
      racine.style.setProperty('--ecran', `${Math.round(v.height)}px`)
      // Safari fait glisser la page entière quand le clavier s'ouvre sur la discussion.
      if (document.activeElement?.closest('.saisie')) window.scrollTo(0, 0)
    }
    document.addEventListener('focusin', entre)
    document.addEventListener('focusout', sort)
    v?.addEventListener('resize', mesurer)
    mesurer()
    return () => { clearTimeout(t); document.removeEventListener('focusin', entre); document.removeEventListener('focusout', sort); v?.removeEventListener('resize', mesurer) }
  }, [])
  return null
}

/** Une adresse peut viser une section qui n'existait pas encore pendant le squelette. */
export function Section() {
  useEffect(() => { if (location.hash && !scrollY) document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [])
  return null
}

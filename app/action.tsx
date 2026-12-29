'use client'
import { useEffect, useState } from 'react'

/** Sur téléphone, garde l'action utile sous le doigt tant qu'elle n'est pas visible dans la page. */
export function ActionBas({ cible, nom }: { cible: string; nom: string }) {
  const [vue, setVue] = useState(true)
  useEffect(() => {
    const e = document.getElementById(cible)
    if (!e) return
    const o = new IntersectionObserver(([x]) => setVue(x.isIntersecting), { rootMargin: '0px 0px -120px' })
    o.observe(e)
    return () => o.disconnect()
  }, [cible])
  return (
    <div className="action-bas" hidden={vue}>
      <button type="button" className="bouton" onClick={() => {
        const e = document.getElementById(cible)
        e?.scrollIntoView({ block: 'center' })
        e?.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true })
      }}>{nom}</button>
    </div>
  )
}

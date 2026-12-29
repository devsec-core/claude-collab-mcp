'use client'
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from 'react'
import type { Retour } from './actions.ts'

export function Formulaire({ action, bouton, enCours, principal = true, ligne = false, danger = false, children }: {
  action: (r: Retour, f: FormData) => Promise<Retour>
  bouton: string; enCours: string; principal?: boolean; ligne?: boolean; danger?: boolean; children: ReactNode
}) {
  const [retour, envoyer, attente] = useActionState(action, {})
  const form = useRef<HTMLFormElement>(null)
  // En cas d'erreur, ce que la personne a écrit reste dans le formulaire.
  useEffect(() => { if (retour.ok) form.current?.reset() }, [retour])
  return (
    <form ref={form} action={envoyer} className={ligne ? 'ligne' : undefined} onSubmit={(e) => {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      if (!attente) startTransition(() => envoyer(f))
    }}>
      {children}
      <button className={danger ? 'bouton danger' : principal ? 'bouton' : 'bouton secondaire'} disabled={attente}>{attente ? enCours : bouton}</button>
      <p role="status" className={retour.erreur ? 'retour erreur' : 'retour'}>{retour.erreur ?? retour.ok}</p>
    </form>
  )
}

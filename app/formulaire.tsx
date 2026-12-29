'use client'
import { useActionState, type ReactNode } from 'react'
import type { Retour } from './actions.ts'

export function Formulaire({ action, bouton, enCours, principal = true, ligne = false, danger = false, children }: {
  action: (r: Retour, f: FormData) => Promise<Retour>
  bouton: string; enCours: string; principal?: boolean; ligne?: boolean; danger?: boolean; children: ReactNode
}) {
  const [retour, envoyer, attente] = useActionState(action, {})
  return (
    <form action={envoyer} className={ligne ? 'ligne' : undefined}>
      {children}
      <button className={danger ? 'bouton danger' : principal ? 'bouton' : 'bouton secondaire'} disabled={attente}>{attente ? enCours : bouton}</button>
      <p role="status" className={retour.erreur ? 'retour erreur' : 'retour'}>{retour.erreur ?? retour.ok}</p>
    </form>
  )
}

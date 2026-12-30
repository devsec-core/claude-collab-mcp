'use client'
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from 'react'
import type { Retour } from './actions.ts'
import { Logo } from './logo.tsx'

/** Attente en plein écran, pour une action qui prend plusieurs secondes. */
function Attente({ visible, titre, texte }: { visible: boolean; titre: string; texte: string }) {
  const boite = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (visible) boite.current?.showModal(); else boite.current?.close() }, [visible])
  return (
    <dialog ref={boite} className="attente" aria-label={titre} onCancel={(e) => e.preventDefault()}>
      <Logo taille={72} />
      <div role="status">{visible && <><strong>{titre}</strong><p>{texte}</p></>}</div>
    </dialog>
  )
}

/** `scene` : ce qui s'affiche en plein écran pendant une action longue. */
export function Formulaire({ action, bouton, enCours, principal = true, ligne = false, danger = false, scene, children }: {
  action: (r: Retour, f: FormData) => Promise<Retour>
  bouton: string; enCours: string; principal?: boolean; ligne?: boolean; danger?: boolean; scene?: { titre: string; texte: string }; children: ReactNode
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
      {scene && <Attente visible={attente} {...scene} />}
    </form>
  )
}

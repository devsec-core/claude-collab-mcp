'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { relierTelephone } from '../actions.ts'
import { tr } from '../../lib/langue.ts'

type Code = { dessin: string; cote: number; adresse: string; fin: number }

export function Relier({ nombre, plein }: { nombre: number; plein: boolean }) {
  const [code, setCode] = useState<Code | null>(null)
  const [erreur, setErreur] = useState('')
  const [fait, setFait] = useState(false)
  const [attente, setAttente] = useState(false)
  const avant = useRef(nombre), routeur = useRouter()

  useEffect(() => {
    if (!code) return
    // La page se met à jour seule dès que le téléphone est autorisé.
    const t = setInterval(() => { if (Date.now() > code.fin) { setCode(null); setErreur(tr('Ce code n’est plus valable. Affichez-en un nouveau.')) } else routeur.refresh() }, 2000)
    return () => clearInterval(t)
  }, [code, routeur])
  useEffect(() => {
    if (code || !nombre) return
    // Les connexions restent à jour tant que la page est affichée.
    const t = setInterval(() => { if (!document.hidden) routeur.refresh() }, 5000)
    return () => clearInterval(t)
  }, [code, nombre, routeur])
  useEffect(() => {
    if (code && nombre > avant.current) { setCode(null); setFait(true) }
    avant.current = nombre
  }, [nombre, code])

  async function afficher() {
    setAttente(true); setErreur(''); setFait(false)
    const r = await relierTelephone().catch(() => ({ erreur: tr('La connexion a été perdue. Réessayez.') }))
    setAttente(false)
    if ('erreur' in r) setErreur(r.erreur); else setCode({ ...r, fin: Date.now() + r.duree })
    routeur.refresh()
  }
  return (
    <div className="relier">
      {code && <>
        <svg viewBox={`0 0 ${code.cote} ${code.cote}`} role="img" aria-label={tr('Code à scanner avec le téléphone')} shapeRendering="crispEdges"><rect width={code.cote} height={code.cote} fill="#fff" /><path d={code.dessin} fill="#18181b" /></svg>
        <ol>
          <li>{tr('Reliez le téléphone au même Wi-Fi.')}</li>
          <li>{tr('Ouvrez l’appareil photo et visez le code.')}</li>
          <li>{tr('Touchez le lien, puis « Autoriser ce téléphone ».')}</li>
        </ol>
        <p className="avis">{tr('Le code sert une seule fois, pendant cinq minutes. Si Windows demande une autorisation pour Node.js, acceptez pour le réseau de votre Wi-Fi.')}</p>
        <details><summary>{tr('Le téléphone ne s’ouvre pas')}</summary>
          <p>{tr('Vérifiez qu’il n’utilise pas la 4G, un VPN ou un Wi-Fi « invité ». Sur Windows, le pare-feu doit accepter Node.js sur ce Wi-Fi.')}</p>
        </details>
      </>}
      {fait && <p role="status" className="retour">{tr('Téléphone autorisé.')}</p>}
      {erreur && <p role="alert" className="erreur">{erreur}</p>}
      {plein ? <p className="avis">{tr('Cinq téléphones sont déjà autorisés. Retirez-en un pour en ajouter un autre.')}</p>
        : <button className={code ? 'bouton secondaire' : 'bouton'} disabled={attente} onClick={() => void afficher()}>{attente ? tr('Préparation') : code ? tr('Afficher un nouveau code') : tr('Afficher le code à scanner')}</button>}
    </div>
  )
}

'use client'
import { useState } from 'react'
import { Choix } from '../choix.tsx'
import { tr } from '../../lib/langue.ts'

/** Le dépôt du code : un nouveau, aucun, ou l'un de ceux de la personne. */
export function ChoixDepot({ depots }: { depots: string[] }) {
  const [code, setCode] = useState('nouveau')
  return (
    <div className="champ-liste">
      <span aria-hidden="true">{tr('Dépôt GitHub du code')}</span>
      <input type="hidden" name="code" value={code} />
      <Choix nom={tr('Dépôt GitHub du code')} valeur={code} choisir={setCode}
        options={[{ valeur: 'nouveau', nom: tr('Créer un dépôt privé') }, { valeur: '', nom: tr('Aucun code pour ce projet') }, ...depots.map((d) => ({ valeur: d, nom: d }))]} />
    </div>
  )
}

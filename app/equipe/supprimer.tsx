'use client'
import { useState } from 'react'
import { supprimerProjet } from '../actions.ts'
import { Formulaire } from '../formulaire.tsx'
import { tr } from '../../lib/langue.ts'

export function Supprimer({ nom, depot, code, seul }: { nom: string; depot: string | null; code: string | null; seul: boolean }) {
  const [avecCode, setAvecCode] = useState(false)
  return (
    <Formulaire action={supprimerProjet} bouton={avecCode ? tr('Supprimer le projet et le code') : tr('Supprimer le projet')} enCours={tr('Suppression')} danger scene={{ titre: tr('Suppression du projet'), texte: tr('Ne fermez pas cette page.') }}>
      <p><strong>{tr('C’est définitif.')}</strong> {depot ? tr('Les tâches, la discussion et les documents sont effacés de cet ordinateur, avec leur dépôt privé {0}.', depot) : tr('Les tâches, la discussion et les documents sont effacés de cet ordinateur.')}{!seul && ` ${tr('Toute l’équipe perd l’accès au projet.')}`}</p>
      {code && <fieldset className="choix">
        <legend>{tr('Ce qui est supprimé')}</legend>
        <label><input type="radio" name="portee" value="projet" checked={!avecCode} onChange={() => setAvecCode(false)} /><span><strong>{tr('Le projet seulement')}</strong><small>{tr('Votre code reste sur GitHub, dans {0}.', code)}</small></span></label>
        <label><input type="radio" name="portee" value="code" checked={avecCode} onChange={() => setAvecCode(true)} /><span><strong>{tr('Le projet et le dépôt du code')}</strong><small>{tr('{0} est supprimé de GitHub, avec tout son code et son historique.', code)}</small></span></label>
      </fieldset>}
      <label>{tr('Pour confirmer, écrivez le nom du projet : {0}', nom)}<input name="nom" required maxLength={60} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>
      {code && avecCode && <label>{tr('Écrivez aussi le nom du dépôt : {0}', code)}<input name="code" required maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} /></label>}
    </Formulaire>
  )
}

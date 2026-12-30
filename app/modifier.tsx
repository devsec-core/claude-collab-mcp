import { dependances, rubriques, type Tache } from '../lib/taches.ts'
import { empreinteTache } from '../lib/salon.ts'
import { modifierTache } from './actions.ts'
import { Formulaire } from './formulaire.tsx'
import { tr, versLangue } from '../lib/langue.ts'

const VIDE = /^(à préciser par Claude|rien)$/
/** Corrige une tâche que personne n'a commencée. Ce que Claude doit compléter apparaît vide. */
export function Modifier({ t }: { t: Tache }) {
  const r = rubriques(t.texte), vu = empreinteTache(t)
  const de = (nom: string) => { const v = r?.filter((x) => x.nom === nom).map((x) => x.valeur).join('\n') ?? ''; return VIDE.test(v) ? '' : v }
  return (
    <details key={vu} className="modifier">
      <summary>{tr('Modifier la tâche')}</summary>
      <Formulaire action={modifierTache} bouton={tr('Enregistrer les changements')} enCours={tr('Envoi')}>
        <input type="hidden" name="numero" value={t.numero} /><input type="hidden" name="vu" value={vu} />
        <label>{tr('Titre')}<input name="titre" required maxLength={200} defaultValue={t.titre} /></label>
        {r ? <>
          <label>{tr('Ce que l’on doit voir une fois le travail fini')}<textarea name="resultat" required maxLength={5000} rows={4} defaultValue={de('Résultat')} /></label>
          <label>{tr('Dossiers à modifier')}<textarea name="zone" maxLength={1000} rows={2} defaultValue={de('Zone')} /></label>
          <label>{tr('Numéros des tâches à finir avant')}<input name="depend" maxLength={200} defaultValue={dependances(t.texte).join(', ')} /></label>
          <label>{tr('Comment vérifier')}<textarea name="verification" maxLength={2000} rows={2} defaultValue={de('Vérification')} /></label>
          <label>{tr('Consignes')}<textarea name="consignes" maxLength={5000} rows={3} defaultValue={de('Consignes')} /></label>
        </> : <label>{tr('Description')}<textarea name="texte" maxLength={20_000} rows={8} defaultValue={versLangue(t.texte)} /></label>}
      </Formulaire>
    </details>
  )
}

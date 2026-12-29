import { tr } from '../lib/langue.ts'

/** Champ libre, avec les objectifs existants en suggestion. */
export function Objectif({ connus, valeur, seul = false }: { connus: string[]; valeur?: string | null; seul?: boolean }) {
  return (
    <label>{seul ? <span className="masque">{tr('Objectif de la tâche')}</span> : tr('Objectif, si vous en avez un')}
      <input name="objectif" list="objectifs" maxLength={80} autoComplete="off" defaultValue={valeur ?? ''} placeholder={seul ? tr('Aucun objectif') : undefined} />
      <datalist id="objectifs">{connus.map((o) => <option key={o} value={o} />)}</datalist>
    </label>
  )
}

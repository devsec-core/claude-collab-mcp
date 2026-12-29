import { redirect } from 'next/navigation'
import { MAX_MEMBRES, NOM } from '../../lib/config.ts'
import { expliquerErreur } from '../../lib/erreurs.ts'
import { mesProjets, verifierOutils } from '../../lib/projet.ts'
import { base, lireReglages } from '../../lib/reglages.ts'
import { navigateurAutorise, surOrdinateur } from '../../lib/session.ts'
import { creerProjet, rejoindre } from '../actions.ts'
import { Copier } from '../copier.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Langues } from '../langue.tsx'
import { Logo } from '../logo.tsx'
import { Photo } from '../photo.tsx'
import { tr } from '../../lib/langue.ts'

export const dynamic = 'force-dynamic'

export default async function Bienvenue() {
  if (!await navigateurAutorise() || !await surOrdinateur()) redirect('/ferme')
  if (lireReglages().projet) redirect('/')
  const o = await verifierOutils()
  if (!o.git || !o.gh || !o.moi) return (
    <main className="page depart">
      <title>{NOM}</title>
      <Logo taille={40} />
      <h1>{tr('Avant de commencer')}</h1>
      <p>{NOM} {tr('utilise deux outils gratuits, déjà connus de Claude Code. Il ne voit jamais votre mot de passe.')}</p>
      <ol className="outils">
        <li data-fait={o.git}><strong>Git</strong><span>{o.git ? tr('Installé') : <a href="https://git-scm.com/downloads" target="_blank" rel="noreferrer">{tr('Installer Git')}</a>}</span></li>
        <li data-fait={o.gh}><strong>GitHub CLI</strong><span>{o.gh ? tr('Installé') : <a href="https://cli.github.com" target="_blank" rel="noreferrer">{tr('Installer GitHub CLI')}</a>}</span></li>
        <li data-fait={!!o.moi}><strong>{tr('Compte GitHub')}</strong><span>{o.erreur ?? tr('À connecter avec cette commande')}</span></li>
      </ol>
      {o.gh && !o.erreur && <div className="code"><code>gh auth login</code><Copier texte="gh auth login" /></div>}
      <a className="bouton" href="/bienvenue">{tr('Vérifier de nouveau')}</a>
      <Langues />
    </main>
  )
  const p = await mesProjets(o.moi).catch((e: unknown) => expliquerErreur(e))
  if (typeof p === 'string') return (
    <main className="connexion"><h1>{tr('Vos projets n’ont pas pu être lus')}</h1><p>{p}</p><a className="bouton" href="/bienvenue">{tr('Réessayer')}</a></main>
  )
  const attendu = [...p.invitations.map((i) => ({ ...i, nom: i.depot.split('/')[1].replace('claude-collab-', '') })),
    ...p.accessibles.map((a) => ({ id: 0, depot: a.depot, par: a.depot.split('/')[0], nom: a.equipe.nom }))]
  return (
    <main className="page depart">
      <title>{NOM}</title>
      <Logo taille={40} />
      <p className="identite"><Photo id={o.moi.id} taille={28} />{o.moi.login}</p>
      {p.mien ? <>
        <h1>{tr('Reprendre votre projet')}</h1>
        <p>{tr('Vous faites partie de « {0} ». Une personne a un seul projet à la fois.', p.mien.equipe.nom)}</p>
        <Formulaire action={rejoindre} bouton={tr('Ouvrir sur cet ordinateur')} enCours={tr('Ouverture')}><input type="hidden" name="depot" value={p.mien.depot} /></Formulaire>
      </> : <>
        <h1>{attendu.length ? tr('Rejoindre ou créer un projet') : tr('Créer votre projet')}</h1>
        <p>{tr('Un projet accueille {0} Claude au plus, un par personne. Vous pouvez avoir un seul projet à la fois.', MAX_MEMBRES)}</p>
        {attendu.length > 0 && (
          <section>
            <h2>{tr('Vos invitations')}</h2>
            <ul className="membres">{attendu.map((i) => (
              <li key={i.depot}><span><strong>{i.nom}</strong><small>{i.par ? tr('Invitation de {0}', i.par) : i.depot}</small></span>
                <Formulaire action={rejoindre} bouton={tr('Rejoindre')} enCours={tr('Ouverture')} principal={false}>
                  <input type="hidden" name="depot" value={i.depot} />{i.id > 0 && <input type="hidden" name="invitation" value={i.id} />}
                </Formulaire></li>
            ))}</ul>
          </section>
        )}
        <section>
          {attendu.length > 0 && <h2>{tr('Créer le vôtre')}</h2>}
          <Formulaire action={creerProjet} bouton={tr('Créer le projet')} enCours={tr('Création')}>
            <label>{tr('Nom du projet')}<input name="nom" required maxLength={60} autoComplete="off" /></label>
            <label>{tr('Dépôt GitHub du code')}
              <select name="code" defaultValue="nouveau">
                <option value="nouveau">{tr('Créer un dépôt privé')}</option>
                <option value="">{tr('Aucun code pour ce projet')}</option>
                {p.code.length > 0 && <optgroup label={tr('Vos dépôts')}>{p.code.map((c) => <option key={c}>{c}</option>)}</optgroup>}
              </select>
            </label>
            <fieldset className="choix">
              <legend>{tr('Partage')}</legend>
              <label><input type="radio" name="partage" value="equipe" defaultChecked /><span><strong>{tr('En équipe')}</strong><small>{tr('Un dépôt GitHub privé relie vos ordinateurs.')}</small></span></label>
              <label><input type="radio" name="partage" value="seul" /><span><strong>{tr('Seul')}</strong><small>{tr('Les tâches et la discussion restent sur cet ordinateur. Vous pourrez inviter plus tard.')}</small></span></label>
            </fieldset>
          </Formulaire>
        </section>
      </>}
      <p className="avis">{tr('Vos fichiers seront dans')} {base()}.</p>
      <Langues />
    </main>
  )
}

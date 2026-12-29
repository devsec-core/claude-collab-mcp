import { redirect } from 'next/navigation'
import { MAX_MEMBRES, NOM } from '../../lib/config.ts'
import { expliquerErreur } from '../../lib/erreurs.ts'
import { mesProjets, verifierOutils } from '../../lib/projet.ts'
import { base, lireReglages } from '../../lib/reglages.ts'
import { navigateurAutorise, surOrdinateur } from '../../lib/session.ts'
import { creerProjet, rejoindre } from '../actions.ts'
import { Copier } from '../copier.tsx'
import { Formulaire } from '../formulaire.tsx'
import { Logo } from '../logo.tsx'
import { Photo } from '../photo.tsx'

export const dynamic = 'force-dynamic'

export default async function Bienvenue() {
  if (!await navigateurAutorise() || !await surOrdinateur()) redirect('/ferme')
  if (lireReglages().projet) redirect('/')
  const o = await verifierOutils()
  if (!o.git || !o.gh || !o.moi) return (
    <main className="page depart">
      <title>{NOM}</title>
      <Logo taille={40} />
      <h1>Avant de commencer</h1>
      <p>{NOM} utilise deux outils gratuits, déjà connus de Claude Code. Il ne voit jamais votre mot de passe.</p>
      <ol className="outils">
        <li data-fait={o.git}><strong>Git</strong><span>{o.git ? 'Installé' : <a href="https://git-scm.com/downloads" target="_blank" rel="noreferrer">Installer Git</a>}</span></li>
        <li data-fait={o.gh}><strong>GitHub CLI</strong><span>{o.gh ? 'Installé' : <a href="https://cli.github.com" target="_blank" rel="noreferrer">Installer GitHub CLI</a>}</span></li>
        <li data-fait={!!o.moi}><strong>Compte GitHub</strong><span>{o.erreur ?? 'À connecter avec cette commande'}</span></li>
      </ol>
      {o.gh && !o.erreur && <div className="code"><code>gh auth login</code><Copier texte="gh auth login" /></div>}
      <a className="bouton" href="/bienvenue">Vérifier de nouveau</a>
    </main>
  )
  const p = await mesProjets(o.moi).catch((e: unknown) => expliquerErreur(e))
  if (typeof p === 'string') return (
    <main className="connexion"><h1>Vos projets n’ont pas pu être lus</h1><p>{p}</p><a className="bouton" href="/bienvenue">Réessayer</a></main>
  )
  const attendu = [...p.invitations.map((i) => ({ ...i, nom: i.depot.split('/')[1].replace('claude-collab-', '') })),
    ...p.accessibles.map((a) => ({ id: 0, depot: a.depot, par: a.depot.split('/')[0], nom: a.equipe.nom }))]
  return (
    <main className="page depart">
      <title>{NOM}</title>
      <Logo taille={40} />
      <p className="identite"><Photo id={o.moi.id} taille={28} />{o.moi.login}</p>
      {p.mien ? <>
        <h1>Reprendre votre projet</h1>
        <p>Vous faites partie de « {p.mien.equipe.nom} ». Une personne a un seul projet à la fois.</p>
        <Formulaire action={rejoindre} bouton="Ouvrir sur cet ordinateur" enCours="Ouverture"><input type="hidden" name="depot" value={p.mien.depot} /></Formulaire>
      </> : <>
        <h1>{attendu.length ? 'Rejoindre ou créer un projet' : 'Créer votre projet'}</h1>
        <p>Un projet accueille {MAX_MEMBRES} Claude au plus, un par personne. Vous pouvez avoir un seul projet à la fois.</p>
        {attendu.length > 0 && (
          <section>
            <h2>Vos invitations</h2>
            <ul className="membres">{attendu.map((i) => (
              <li key={i.depot}><span><strong>{i.nom}</strong><small>{i.par ? `Invitation de ${i.par}` : i.depot}</small></span>
                <Formulaire action={rejoindre} bouton="Rejoindre" enCours="Ouverture" principal={false}>
                  <input type="hidden" name="depot" value={i.depot} />{i.id > 0 && <input type="hidden" name="invitation" value={i.id} />}
                </Formulaire></li>
            ))}</ul>
          </section>
        )}
        <section>
          {attendu.length > 0 && <h2>Créer le vôtre</h2>}
          <Formulaire action={creerProjet} bouton="Créer le projet" enCours="Création">
            <label>Nom du projet<input name="nom" required maxLength={60} autoComplete="off" /></label>
            <label>Dépôt GitHub du code
              <select name="code" defaultValue="nouveau">
                <option value="nouveau">Créer un dépôt privé</option>
                <option value="">Aucun code pour ce projet</option>
                {p.code.length > 0 && <optgroup label="Vos dépôts">{p.code.map((c) => <option key={c}>{c}</option>)}</optgroup>}
              </select>
            </label>
            <fieldset className="choix">
              <legend>Partage</legend>
              <label><input type="radio" name="partage" value="equipe" defaultChecked /><span><strong>En équipe</strong><small>Un dépôt GitHub privé relie vos ordinateurs.</small></span></label>
              <label><input type="radio" name="partage" value="seul" /><span><strong>Seul</strong><small>Les tâches et la discussion restent sur cet ordinateur. Vous pourrez inviter plus tard.</small></span></label>
            </fieldset>
          </Formulaire>
        </section>
      </>}
      <p className="avis">Vos fichiers seront dans {base()}.</p>
    </main>
  )
}

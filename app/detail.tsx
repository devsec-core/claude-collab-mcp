import { Suspense } from 'react'
import { lire } from '../lib/coffre.ts'
import { lireFichiers } from '../lib/depot.ts'
import { lireHistorique } from '../lib/historique.ts'
import type { ouvrirPage } from '../lib/session.ts'
import { avancements, rubriques, type Tache } from '../lib/taches.ts'
import { ActionBas } from './action.tsx'
import { confier, ranger, rangerObjectif, repondre, terminer, valider } from './actions.ts'
import { Formulaire } from './formulaire.tsx'
import { Objectif } from './objectif.tsx'
import { Photo } from './photo.tsx'

const noms = { 'a-faire': 'À faire', 'en-cours': 'En cours', 'a-valider': 'À valider', termine: 'Terminé' }
const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

/** GitHub peut être lent : le reste de la tâche s'affiche sans l'attendre. */
async function Fichiers({ code, pull }: { code: string; pull: number }) {
  const fichiers = await lireFichiers(code, pull).catch(() => null)
  if (!fichiers) return <p className="avis">La liste des fichiers modifiés n’a pas pu être lue.</p>
  return (
    <details>
      <summary>Fichiers modifiés ({fichiers.length})</summary>
      <ul>{fichiers.map((f) => <li key={f.filename}>{f.filename} <span>+{f.additions} −{f.deletions}</span></li>)}</ul>
    </details>
  )
}

/** Tout ce qu'on peut lire et faire sur une tâche, dans sa page ou dans le panneau à côté de la liste. */
export async function Detail({ t, page, panneau = false }: { t: Tache; page: Awaited<ReturnType<typeof ouvrirPage>>; panneau?: boolean }) {
  const { moi: personne, equipe, taches, seul } = page, n = t.numero
  const aValider = t.etat === 'a-valider' && !!t.pull && (t.pull.user.id !== personne.id || seul)
  const messages = (await lire()).echanges[n] ?? [], histoire = await lireHistorique(n), details = rubriques(t.texte)
  return (
    <>
      {panneau ? <h2 className="grand" tabIndex={-1}>{t.titre}</h2> : <h1>{t.titre}</h1>}
      <p className="resume">{noms[t.etat]}, {t.responsable ? `confiée à ${t.responsable}` : 'sans responsable'}. Tâche {n}.</p>
      {details
        ? <dl className="rubriques">{details.map((r) => <div key={r.nom}><dt>{r.nom}</dt><dd>{r.valeur}</dd></div>)}</dl>
        : <div className="texte">{t.texte || 'Aucune description.'}</div>}

      {t.etat === 'a-faire' && (
        <Formulaire action={confier} bouton="Confier" enCours="Envoi" principal={false} ligne>
          <input type="hidden" name="numero" value={n} />
          <fieldset key={t.responsable} className="confier">
            <legend>Confier à</legend>
            <div className="qui">
              {equipe.membres.map((p) => (
                <label key={p.id}>
                  <input type="radio" name="responsable" value={p.login} defaultChecked={p.login === (t.responsable ?? personne.login)} />
                  <Photo id={p.id} taille={20} />{p.login}
                </label>
              ))}
            </div>
          </fieldset>
        </Formulaire>
      )}

      {t.pull && t.etat === 'a-valider' && (
        <section id="valider" className="validation">
          <h2>Travail à valider</h2>
          <div className="texte">{t.pull.body || 'Aucune explication fournie.'}</div>
          {equipe.code && <Suspense fallback={<p className="avis">Lecture des fichiers modifiés</p>}><Fichiers code={equipe.code} pull={t.pull.number} /></Suspense>}
          <div className="actions">
          <a className="bouton secondaire" href={`${t.pull.html_url}/files`}>Relire sur GitHub</a>
          {t.pull.user.id === personne.id && !seul
            ? <span className="avis">Une autre personne doit valider ce travail.</span>
            : (
              <Formulaire action={valider} bouton="Valider et ajouter au projet" enCours="Validation">
                <input type="hidden" name="numero" value={n} />
                <input type="hidden" name="sha" value={t.pull.head.sha} />
              </Formulaire>
            )}
          </div>
        </section>
      )}

      {(t.etat === 'a-faire' || t.etat === 'en-cours') && !t.pull && (
        <section>
          <h2>Avancement</h2>
          <div className="actions">
            <Formulaire action={terminer} bouton="Marquer comme terminée" enCours="Envoi" principal={false}><input type="hidden" name="numero" value={n} /></Formulaire>
            <Formulaire action={ranger} bouton={t.etat === 'a-faire' ? 'Retirer la tâche' : 'Libérer la tâche'} enCours="Envoi" principal={false}>
              <input type="hidden" name="numero" value={n} /><input type="hidden" name="geste" value={t.etat === 'a-faire' ? 'retirer' : 'liberer'} />
            </Formulaire>
          </div>
        </section>
      )}

      <section>
        <h2>Objectif</h2>
        <Formulaire key={t.objectif} action={rangerObjectif} bouton="Enregistrer" enCours="Envoi" principal={false} ligne>
          <input type="hidden" name="numero" value={n} />
          <Objectif connus={avancements(taches).map((o) => o.nom)} valeur={t.objectif} seul />
        </Formulaire>
      </section>

      <section>
        <h2>Échanges</h2>
        {messages.map((m) => (
          <article key={m.id} className="echange">
            <p><strong>{m.user?.login ?? 'Compte supprimé'}</strong> <time dateTime={m.created_at}>{date.format(new Date(m.created_at))}</time></p>
            <div className="texte">{m.body}</div>
          </article>
        ))}
        <div id="repondre"><Formulaire action={repondre} bouton="Envoyer le message" enCours="Envoi" principal={t.question}>
          <input type="hidden" name="numero" value={n} />
          <label>{t.question ? 'Votre réponse à Claude' : 'Message ou correction'}<textarea name="message" required maxLength={10000} rows={4} /></label>
        </Formulaire></div>
      </section>

      <section>
        <h2>Historique</h2>
        {histoire?.length ? <ol className="historique">{histoire.map((h, i) => <li key={i}><time dateTime={h.date}>{date.format(new Date(h.date))}</time><span>{h.texte}</span></li>)}</ol>
          : <p className="avis">{histoire ? 'Rien à montrer pour cette tâche.' : 'L’historique n’a pas pu être lu.'}</p>}
      </section>
      {!panneau && t.etat !== 'termine' && <ActionBas {...(t.question || !aValider ? { cible: 'repondre', nom: t.question ? 'Répondre à Claude' : 'Écrire un message' } : { cible: 'valider', nom: 'Relire et valider' })} />}
    </>
  )
}

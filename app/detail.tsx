import Link from 'next/link'
import { Suspense } from 'react'
import { lire } from '../lib/coffre.ts'
import { lireFichiers } from '../lib/depot.ts'
import { lireHistorique } from '../lib/historique.ts'
import { avisDe, estVerifiee } from '../lib/livraison.ts'
import type { ouvrirPage } from '../lib/session.ts'
import { avancements, estRendue, rubriques, type Tache } from '../lib/taches.ts'
import { ActionBas } from './action.tsx'
import { confier, ranger, rangerObjectif, repondre, terminer, valider } from './actions.ts'
import { Formulaire } from './formulaire.tsx'
import { Modifier } from './modifier.tsx'
import { Objectif } from './objectif.tsx'
import { Photo } from './photo.tsx'
import { dates, dire, direRubrique, direValeur, tr, versLangue } from '../lib/langue.ts'

const noms = { 'a-faire': 'À faire', 'en-cours': 'En cours', 'a-valider': 'À valider', termine: 'Terminé' }
const date = dates({ dateStyle: 'medium', timeStyle: 'short' })

/** GitHub peut être lent : le reste de la tâche s'affiche sans l'attendre. */
async function Fichiers({ code, pull }: { code: string; pull: number }) {
  const fichiers = await lireFichiers(code, pull).catch(() => null)
  if (!fichiers) return <p className="avis">{tr('La liste des fichiers modifiés n’a pas pu être lue.')}</p>
  return (
    <details>
      <summary>{tr('Fichiers modifiés ({0})', fichiers.length)}</summary>
      <ul>{fichiers.map((f) => <li key={f.filename}>{f.filename} <span>+{f.additions} −{f.deletions}</span></li>)}</ul>
    </details>
  )
}

/** Ce qui a été contrôlé avant de valider, et ce que la tâche laisse à la suivante. */
function Controles({ t, seul }: { t: Tache; seul: boolean }) {
  const l = t.livraison, avis = t.etat === 'termine' ? t.relecture : avisDe(t), juste = estVerifiee(t) || t.etat === 'termine'
  if (!l && !t.pull) return null
  return (
    <section>
      <h2>{tr('Contrôles')}</h2>
      <dl className="rubriques">
        <div><dt>{tr('Vérification')}</dt><dd>
          {!l ? tr('Aucune vérification enregistrée.') : !juste ? tr('Le travail a changé depuis la dernière vérification.')
            : l.commande ? <>{tr('Commande réussie, confirmée par le programme :')} <code>{l.commande}</code></> : tr('Constatée par Claude, sans preuve automatique.')}
          {l?.constat && juste && <p>{l.constat}</p>}
        </dd></div>
        {t.pull && !seul && <div><dt>{tr('Relecture')}</dt><dd>
          {avis ? <>{avis.avis === 'favorable' ? tr('Le Claude de {0} n’a rien trouvé à corriger.', avis.par) : tr('Le Claude de {0} demande des corrections.', avis.par)}<p>{avis.resume}</p></>
            : t.relecture ? tr('Le travail a changé depuis la dernière relecture.') : tr('Pas encore relu par un autre Claude.')}
        </dd></div>}
        {l?.relais && <div><dt>{tr('Pour la suite')}</dt><dd>{l.relais}</dd></div>}
      </dl>
    </section>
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
      <p className="resume">{dire(noms[t.etat])}, {t.responsable ? tr('confiée à {0}', t.responsable) : tr('sans responsable')}. {tr('Tâche {0}', n)}.</p>
      {details
        ? <dl className="rubriques">{details.map((r) => <div key={r.nom}><dt>{direRubrique(r.nom)}</dt><dd>{direValeur(r.valeur)}</dd></div>)}</dl>
        : <div className="texte">{versLangue(t.texte) || tr('Aucune description.')}</div>}

      {(t.tient || t.attend) && (
        <section>
          <h2>{tr('Fichiers')}</h2>
          <dl className="rubriques">
            {t.attend && <div><dt>{tr('Attend')}</dt><dd><ul className="fichiers">{t.attend.map((x) => (
              <li key={x.fichier}><span>{x.fichier}</span> <small>{x.par ? <><Link href={`/tache/${x.par}`} prefetch={false}>{tr('utilisé par la tâche {0}', x.par)}</Link>, {tr('position {0} dans la file', x.rang)}</> : tr('c’est son tour')}</small></li>
            ))}</ul></dd></div>}
            {t.tient && <div><dt>{tr('Utilise')}</dt><dd><ul className="fichiers">{t.tient.map((x) => (
              <li key={x.fichier}><span>{x.fichier}</span>{x.file > 0 && <> <small>{x.file > 1 ? tr('{0} tâches attendent ce fichier', x.file) : tr('une tâche attend ce fichier')}</small></>}</li>
            ))}</ul></dd></div>}
          </dl>
        </section>
      )}

      {t.etat === 'a-faire' && <Modifier t={t} />}

      {t.etat === 'a-faire' && (
        <Formulaire action={confier} bouton={tr('Confier')} enCours={tr('Envoi')} principal={false} ligne>
          <input type="hidden" name="numero" value={n} />
          <fieldset key={t.responsable} className="confier">
            <legend>{tr('Confier à')}</legend>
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

      <Controles t={t} seul={seul} />

      {t.pull && t.etat === 'a-valider' && (
        <section id="valider" className="validation">
          <h2>{tr('Travail à valider')}</h2>
          <div className="texte">{t.pull.body || tr('Aucune explication fournie.')}</div>
          {equipe.code && <Suspense fallback={<p className="avis">{tr('Lecture des fichiers modifiés')}</p>}><Fichiers code={equipe.code} pull={t.pull.number} /></Suspense>}
          <div className="actions">
          <a className="bouton secondaire" href={`${t.pull.html_url}/files`}>{tr('Relire sur GitHub')}</a>
          {t.pull.user.id === personne.id && !seul
            ? <span className="avis">{tr('Une autre personne doit valider ce travail.')}</span>
            : (
              <Formulaire action={valider} bouton={tr('Valider et ajouter au projet')} enCours={tr('Validation')}>
                <input type="hidden" name="numero" value={n} />
                <input type="hidden" name="sha" value={t.pull.head.sha} />
                {!estVerifiee(t) && <label className="case"><input type="checkbox" name="sans-preuve" value="oui" required /><span>{tr('Valider sans vérification enregistrée')}</span></label>}
              </Formulaire>
            )}
          </div>
        </section>
      )}

      {(t.etat === 'a-faire' || t.etat === 'en-cours') && !t.pull && (
        <section>
          <h2>{tr('Avancement')}</h2>
          {estRendue(t) && <p className="avis">{tr('Claude a rendu ce travail. Regardez le résultat, puis terminez la tâche ou écrivez ce qu’il faut corriger.')}</p>}
          <div className="actions">
            <Formulaire action={terminer} bouton={tr('Marquer comme terminée')} enCours={tr('Envoi')} principal={estRendue(t)}><input type="hidden" name="numero" value={n} /></Formulaire>
            <Formulaire action={ranger} bouton={t.etat === 'a-faire' ? tr('Retirer la tâche') : tr('Libérer la tâche')} enCours={tr('Envoi')} principal={false}>
              <input type="hidden" name="numero" value={n} /><input type="hidden" name="geste" value={t.etat === 'a-faire' ? 'retirer' : 'liberer'} />
            </Formulaire>
          </div>
        </section>
      )}

      <section>
        <h2>{tr('Objectif')}</h2>
        <Formulaire key={t.objectif} action={rangerObjectif} bouton={tr('Enregistrer')} enCours={tr('Envoi')} principal={false} ligne>
          <input type="hidden" name="numero" value={n} />
          <Objectif connus={avancements(taches).map((o) => o.nom)} valeur={t.objectif} seul />
        </Formulaire>
      </section>

      <section>
        <h2>{tr('Échanges')}</h2>
        {messages.map((m) => (
          <article key={m.id} className="echange">
            <p><strong>{m.user?.login ?? tr('Compte supprimé')}</strong> <time dateTime={m.created_at}>{date.format(new Date(m.created_at))}</time></p>
            <div className="texte">{m.body}</div>
          </article>
        ))}
        <div id="repondre"><Formulaire action={repondre} bouton={tr('Envoyer le message')} enCours={tr('Envoi')} principal={t.question}>
          <input type="hidden" name="numero" value={n} />
          <label>{t.question ? tr('Votre réponse à Claude') : tr('Message ou correction')}<textarea name="message" required maxLength={10000} rows={4} /></label>
        </Formulaire></div>
      </section>

      <section>
        <h2>{tr('Historique')}</h2>
        {histoire?.length ? <ol className="historique">{histoire.map((h, i) => <li key={i}><time dateTime={h.date}>{date.format(new Date(h.date))}</time><span>{h.texte}</span></li>)}</ol>
          : <p className="avis">{histoire ? tr('Rien à montrer pour cette tâche.') : tr('L’historique n’a pas pu être lu.')}</p>}
      </section>
      {!panneau && t.etat !== 'termine' && <ActionBas {...(t.question || !aValider ? { cible: 'repondre', nom: t.question ? tr('Répondre à Claude') : tr('Écrire un message') } : { cible: 'valider', nom: tr('Relire et valider') })} />}
    </>
  )
}

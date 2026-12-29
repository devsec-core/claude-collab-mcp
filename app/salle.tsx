'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { NOM, type Personne } from '../lib/config.ts'
import type { Accord, Directive, Message } from '../lib/discussion.ts'
import type { Equipe } from '../lib/format.ts'
import { attendUneDecision, avancements, type Etat, type Tache } from '../lib/taches.ts'
import type { Resume } from '../lib/visite.ts'
import { fermerVisite } from './actions.ts'
import { Copier } from './copier.tsx'
import { Entete } from './entete.tsx'
import { Graphe } from './graphe.tsx'
import { Photo } from './photo.tsx'

type Synchro = { erreur: string | null }
type Retour = { erreur?: string; message?: Message; messages?: Message[]; taches?: Tache[]; equipe?: Equipe; version?: string; synchro?: Synchro; resume?: Resume | null }

async function appeler(chemin: string, corps?: unknown): Promise<Retour> {
  try {
    const r = await fetch(chemin, corps === undefined ? undefined : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
    })
    if (r.status === 401 || r.redirected) { location.assign('/ferme'); return {} }
    return await r.json()
  } catch {
    return { erreur: 'La connexion a été perdue. Réessayez.' }
  }
}

const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })
const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const PHRASE = `Lis la discussion de ${NOM} et réponds.`

export function Salle({ moi, initial }: { moi: Personne; initial: { messages: Message[]; taches: Tache[]; equipe: Equipe; version: string; synchro: Synchro; resume: Resume | null } }) {
  const [messages, setMessages] = useState(initial.messages)
  const [taches, setTaches] = useState(initial.taches)
  const [equipe, setEquipe] = useState(initial.equipe)
  const [synchro, setSynchro] = useState(initial.synchro)
  const [resume, setResume] = useState(initial.resume)
  const personnes = equipe.membres, seul = personnes.length === 1
  const [texte, setTexte] = useState('')
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const params = useSearchParams(), demandee = params.get('vue')
  const vue = demandee === 'taches' || demandee === 'graphe' ? demandee : 'discussion'
  const [nouveau, setNouveau] = useState(false)
  const fil = useRef<HTMLDivElement>(null)
  const saisie = useRef<HTMLTextAreaElement>(null)
  const enBas = useRef(true)
  const premiere = useRef(true)
  const version = useRef(initial.version)

  const rafraichir = useCallback(async () => {
    // Le site ne renvoie le contenu que s'il a changé.
    const r = await appeler(`/api/discussion?${new URLSearchParams({ version: version.current })}`)
    if (r.synchro) setSynchro(r.synchro)
    if (!r.messages || !r.taches || !r.equipe) return
    version.current = r.version ?? ''
    setMessages(r.messages)
    setTaches(r.taches)
    setEquipe(r.equipe)
    setResume(r.resume ?? null)
  }, [])

  useEffect(() => {
    let occupe = false
    const t = setInterval(async () => {
      if (document.hidden || occupe) return
      occupe = true
      await rafraichir()
      occupe = false
    }, 2500)
    return () => clearInterval(t)
  }, [rafraichir])

  const dernierId = messages.at(-1)?.id
  useEffect(() => {
    const f = fil.current
    if (!f || vue !== 'discussion') return
    // Un lien de la recherche ou du résumé mène à un message précis.
    const vise = premiere.current && /^#m-\d+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null
    premiere.current = false
    if (vise) { enBas.current = false; vise.scrollIntoView({ block: 'center' }); return }
    if (enBas.current) f.scrollTop = f.scrollHeight
    else setNouveau(true)
  }, [dernierId, vue])

  const parole = messages.filter((m) => m.genre !== 'accord').at(-1)
  const sansReponse = parole?.genre === 'humain'
  async function envoyer(contenu: string) {
    if (!contenu.trim() || envoi) return false
    setEnvoi(true)
    setErreur('')
    enBas.current = true
    const r = await appeler('/api/messages', { texte: contenu })
    setEnvoi(false)
    if (!r.message) { setErreur(r.erreur ?? 'Le message n’est pas parti. Réessayez.'); return false }
    await rafraichir()
    return true
  }

  async function soumettre(e?: FormEvent) {
    e?.preventDefault()
    if (await envoyer(texte)) setTexte('')
    saisie.current?.focus()
  }
  function touche(e: KeyboardEvent) {
    // Sur téléphone, Entrée va à la ligne.
    if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches && !e.nativeEvent.isComposing) { e.preventDefault(); void soumettre() }
  }

  const decisions = taches.filter((t) => attendUneDecision(t, moi.id, seul))
  let dernierJour = ''

  return (
    <div className="cadre salle">
      <Entete moi={moi} depot={equipe.code} vue={vue} attente={decisions.length} choisir={(a) => window.history.pushState(null, '', a)} />

      {synchro.erreur && <p role="status" className="synchro">{synchro.erreur}</p>}
      <main className="discussion" hidden={vue !== 'discussion'}>
        {resume && <Depuis resume={resume} taches={taches} attente={decisions.length} fermer={() => { setResume(null); void fermerVisite() }}
          voir={(id) => { enBas.current = false; document.getElementById(`m-${id}`)?.scrollIntoView({ block: 'center' }) }} />}
        <div className="fil" ref={fil} tabIndex={0} role="log" aria-label="Discussion" onScroll={(e) => {
          const f = e.currentTarget
          enBas.current = f.scrollHeight - f.scrollTop - f.clientHeight < 80
          if (enBas.current) setNouveau(false)
        }}>
          {messages.length === 0 && (
            <div className="accueil">
              <h1>Que voulez-vous faire avancer ?</h1>
              <p>Écrivez-le ici : toute l’équipe le voit, et vos Claude aussi. Vous pouvez également en parler directement à votre Claude.</p>
            </div>
          )}
          {messages.map((m, i) => {
            const j = jour.format(new Date(m.date))
            const separateur = j !== dernierJour && <p className="jour">{j}</p>
            dernierJour = j
            if (m.genre === 'accord') {
              return <div key={m.id}>{separateur}<p className="note">{m.auteur} a créé {m.accord.taches.length > 1 ? `${m.accord.taches.length} tâches` : 'une tâche'}</p></div>
            }
            const p = m.genre === 'humain' ? personnes.find((x) => x.login === m.auteur) : undefined
            const accord = messages.find((a) => a.genre === 'accord' && a.accord.proposition === m.id)
            const suite = messages.slice(i + 1).find((x) => x.genre === 'humain')
            const reponse = suite?.genre === 'humain' ? suite.texte : undefined
            return (
              <div key={m.id}>
                {separateur}
                <article id={`m-${m.id}`} className={!p ? 'message' : p.id === moi.id ? 'message humain moi' : 'message humain'}>
                    <p className="auteur">{p && <Photo id={p.id} />}<strong>{p?.login ?? `Claude de ${m.auteur}`}</strong> <time dateTime={m.date}>{heure.format(new Date(m.date))}</time></p>
                    {m.genre === 'humain' ? <p className="dit">{m.texte}</p> : (
                      <>
                        {m.reponse.message && <p className="dit">{m.reponse.message}</p>}
                        {m.reponse.directives.length > 0 && (
                          <Proposition id={m.id} directives={m.reponse.directives} personnes={personnes}
                            accord={accord?.genre === 'accord' ? accord.accord : undefined}
                            apres={(e) => { setErreur(e ?? ''); return rafraichir() }} />
                        )}
                        {m.reponse.question && (
                          <Question question={m.reponse.question} reponse={reponse} occupe={envoi} repondre={envoyer} />
                        )}
                      </>
                    )}
                </article>
              </div>
            )
          })}
          {sansReponse && (
            <div className="invite">
              <p>Aucun Claude n’a encore répondu. Dites au vôtre : « {PHRASE} »</p>
              <Copier texte={PHRASE} nom="Copier la phrase" />
              <Link href="/claude">Brancher mon Claude</Link>
            </div>
          )}
        </div>

        <form className="saisie" onSubmit={soumettre}>
          {nouveau && <button type="button" className="nouveau" onClick={() => { const f = fil.current; if (f) f.scrollTop = f.scrollHeight }}>Voir les nouveaux messages</button>}
          {erreur && <p role="alert" className="erreur">{erreur}</p>}
          <div>
            <textarea ref={saisie} value={texte} onChange={(e) => setTexte(e.target.value)} onKeyDown={touche}
              rows={1} maxLength={10000} aria-label="Message" placeholder="Écrire un message" />
            <button className="envoyer" disabled={envoi || !texte.trim()} aria-label="Envoyer">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 15V3M4 8l5-5 5 5" /></svg>
            </button>
          </div>
        </form>
      </main>

      {vue === 'graphe' && <Graphe projet={equipe} personnes={personnes} taches={taches} />}
      {vue === 'taches' && <Taches taches={taches} decisions={decisions} personnes={personnes} objectif={params.get('objectif')} />}
    </div>
  )
}

const quand = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
/** Ce qui est arrivé pendant l'absence de la personne. */
function Depuis({ resume, taches, attente, fermer, voir }: { resume: Resume; taches: Tache[]; attente: number; fermer: () => void; voir: (id: number) => void }) {
  const finies = resume.finies.flatMap((n) => taches.find((t) => t.numero === n) ?? []), n = resume.messages.length
  return (
    <section className="depuis" aria-label="Depuis votre dernière visite">
      <div><h2>Depuis votre dernière visite</h2><button className="lien" onClick={fermer}>Fermer</button></div>
      <p className="avis">{quand.format(new Date(resume.depuis))}</p>
      <ul>
        {n > 0 && <li><button className="lien" onClick={() => voir(resume.messages[0])}>{n > 1 ? `${n} nouveaux messages` : 'Un nouveau message'}</button></li>}
        {finies.slice(0, 3).map((t) => <li key={t.numero}>Tâche finie : <Link href={`/tache/${t.numero}`}>{t.titre}</Link></li>)}
        {finies.length > 3 && <li>{finies.length - 3 > 1 ? `Et ${finies.length - 3} autres tâches finies` : 'Et une autre tâche finie'}</li>}
        {attente > 0 && <li><Link href="/?vue=taches">{attente > 1 ? `${attente} tâches vous attendent` : 'Une tâche vous attend'}</Link></li>}
      </ul>
    </section>
  )
}

function Question({ question, reponse, occupe, repondre }: {
  question: { texte: string; choix: string[] }; reponse?: string; occupe: boolean; repondre: (texte: string) => Promise<boolean>
}) {
  const [choix, setChoix] = useState<number | null>(null) // -1 : réponse libre
  const [libre, setLibre] = useState('')
  const groupe = useId()
  const valeur = choix === null ? '' : choix < 0 ? libre.trim() : question.choix[choix]

  if (reponse !== undefined) return question.choix.includes(reponse) ? (
    <div className="carte question close">
      <p className="intitule">{question.texte}</p>
      <p className="retenu"><Coche />{reponse}</p>
    </div>
  ) : <p className="posee">{question.texte}</p>
  return (
    <form className="carte question" onSubmit={(e) => { e.preventDefault(); if (valeur && !occupe) void repondre(valeur) }}>
      <fieldset>
        <legend className="intitule">{question.texte}</legend>
        {question.choix.map((c, i) => (
          <label key={i} className="option">
            <input type="radio" name={groupe} checked={choix === i} onChange={() => setChoix(i)} />
            <span>{c}</span>
          </label>
        ))}
        <div className="option">
          <input type="radio" name={groupe} aria-label="Autre réponse" checked={choix === -1} onChange={() => setChoix(-1)} />
          <input type="text" value={libre} maxLength={2000} placeholder="Autre réponse" aria-label="Votre réponse"
            onFocus={() => setChoix(-1)} onChange={(e) => setLibre(e.target.value)} />
        </div>
      </fieldset>
      <div className="pied">
        <button className="bouton" disabled={occupe || !valeur}>{occupe ? 'Envoi' : 'Répondre'}</button>
      </div>
    </form>
  )
}

function Coche() {
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" /></svg>
}

function Proposition({ id, directives, personnes, accord, apres }: {
  id: number; directives: Directive[]; personnes: Personne[]; accord?: Accord; apres: (erreur?: string) => Promise<void>
}) {
  const [gardees, setGardees] = useState(() => directives.map(() => true))
  const [qui, setQui] = useState(() => directives.map((d) => d.responsable))
  const [envoi, setEnvoi] = useState(false)
  const groupe = useId()
  const nombre = gardees.filter(Boolean).length
  const remplacer = <T,>(l: T[], i: number, v: T) => l.map((x, k) => (k === i ? v : x))

  async function accepter() {
    setEnvoi(true)
    const choix = directives.flatMap((_, i) => (gardees[i] ? [{ position: i + 1, responsable: qui[i] }] : []))
    const r = await appeler('/api/accord', { proposition: id, choix })
    await apres(r.erreur)
    setEnvoi(false)
  }

  if (accord) return (
    <ul className="carte envoyee">
      {accord.taches.map((t) => <li key={t.numero}><Coche /><Link href={`/tache/${t.numero}`}>{t.titre}</Link><span>Créée</span></li>)}
    </ul>
  )
  return (
    <div className="carte proposition">
      <ul>
        {directives.map((d, i) => (
          <li key={i} data-ecartee={!gardees[i]}>
            <label className="garder">
              <input type="checkbox" checked={gardees[i]} onChange={(e) => setGardees(remplacer(gardees, i, e.target.checked))} />
              <span>{d.titre}</span>
            </label>
            <p>{d.resultat}</p>
            <fieldset className="qui" disabled={!gardees[i]}>
              <legend className="masque">Confier « {d.titre} » à</legend>
              {personnes.map((p) => (
                <label key={p.id}>
                  <input type="radio" name={`${groupe}-${i}`} checked={qui[i] === p.login} onChange={() => setQui(remplacer(qui, i, p.login))} />
                  <Photo id={p.id} taille={20} />{p.login}
                </label>
              ))}
            </fieldset>
            <details>
              <summary>Détails</summary>
              <dl>
                {d.objectif && <><dt>Objectif</dt><dd>{d.objectif}</dd></>}
                <dt>Fichiers</dt><dd>{d.zone}</dd>
                <dt>Vérification</dt><dd>{d.verification}</dd>
                {d.consignes && <><dt>Consignes</dt><dd>{d.consignes}</dd></>}
                {d.apresDirectives.length + d.apresTaches.length > 0 && (
                  <><dt>À faire après</dt><dd>{[...d.apresDirectives.map((n) => directives[n - 1]?.titre), ...d.apresTaches.map((n) => `Tâche ${n}`)].join(', ')}</dd></>
                )}
              </dl>
            </details>
          </li>
        ))}
      </ul>
      <div className="pied">
        <span>{nombre} sur {directives.length} {nombre > 1 ? 'retenues' : 'retenue'}</span>
        <button className="bouton" disabled={envoi || nombre === 0} onClick={() => void accepter()}>
          {envoi ? 'Création' : nombre > 1 ? `Créer les ${nombre} tâches` : 'Créer la tâche'}
        </button>
      </div>
    </div>
  )
}

const groupes: [Etat, string][] = [['a-valider', 'À valider'], ['en-cours', 'En cours'], ['a-faire', 'À faire'], ['termine', 'Terminé']]

function Taches({ taches: toutes, decisions, personnes, objectif }: { taches: Tache[]; decisions: Tache[]; personnes: Personne[]; objectif: string | null }) {
  const objectifs = avancements(toutes), choisi = objectifs.find((o) => o.nom === objectif)
  const taches = choisi ? toutes.filter((t) => t.objectif === choisi.nom) : toutes
  const attendent = decisions.filter((t) => taches.includes(t))
  const ligne = (t: Tache, note?: string) => {
    const p = personnes.find((x) => x.login === t.responsable)
    return (
      <li key={t.numero}>
        <Link href={`/tache/${t.numero}`}>
          <i className={`etat ${t.etat}`} aria-hidden="true">{t.etat === 'termine' && <Coche />}</i>
          <span>{t.titre}</span>
          {note && <b>{note}</b>}
          <small>{p && <Photo id={p.id} taille={20} />}{t.responsable ?? 'Sans responsable'}</small>
        </Link>
      </li>
    )
  }
  const reste = taches.filter((t) => !attendent.includes(t))
  return (
    <main className="taches">
      <div className="titre">
        <h1>Tâches</h1>
        <Link className="bouton secondaire" href="/nouvelle">Ajouter une tâche</Link>
      </div>
      {taches.length === 0 && <p className="rien">Aucune tâche pour le moment. Demandez à votre Claude d’en proposer, ou ajoutez-en une vous-même.</p>}
      {objectifs.length > 0 && (
        <section className="objectifs">
          <h2>Objectifs</h2>
          <ul>{objectifs.map((o) => (
            <li key={o.nom}><Link href={o === choisi ? '/?vue=taches' : `/?vue=taches&objectif=${encodeURIComponent(o.nom)}`} scroll={false} aria-current={o === choisi || undefined}>
              <span>{o.nom}</span><small>{o.finies === o.total ? (o.total > 1 ? `Atteint, ${o.total} tâches` : 'Atteint, une tâche') : `${o.finies} sur ${o.total} ${o.total > 1 ? 'tâches finies' : 'tâche finie'}`}</small>
              <progress value={o.finies} max={o.total} aria-hidden="true" />
            </Link></li>
          ))}</ul>
          {choisi && <Link className="tout" href="/?vue=taches" scroll={false}>Voir toutes les tâches</Link>}
        </section>
      )}
      {attendent.length > 0 && (
        <section className="decisions">
          <h2>En attente de vous <span>{attendent.length}</span></h2>
          <ul>{attendent.map((t) => ligne(t, t.question ? 'Répondre à Claude' : 'Relire et valider'))}</ul>
        </section>
      )}
      {groupes.map(([etat, nom]) => {
        const l = reste.filter((t) => t.etat === etat)
        return l.length > 0 && <section key={etat}><h2>{nom} <span>{l.length}</span></h2><ul>{l.map((t) => ligne(t))}</ul></section>
      })}
    </main>
  )
}

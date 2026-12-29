'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { NOM, type Personne } from '../lib/config.ts'
import type { Accord, Directive, Message } from '../lib/discussion.ts'
import type { Equipe } from '../lib/format.ts'
import { attendUneDecision, type Etat, type Tache } from '../lib/taches.ts'
import { Copier } from './copier.tsx'
import { Entete } from './entete.tsx'
import { Graphe } from './graphe.tsx'
import { Photo } from './photo.tsx'

type Synchro = { erreur: string | null }
type Retour = { erreur?: string; message?: Message; messages?: Message[]; taches?: Tache[]; equipe?: Equipe; version?: string; synchro?: Synchro }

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

const heure = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })
const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' })
const PHRASE = `Lis la discussion de ${NOM} et réponds.`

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

function Taches({ taches, decisions, personnes }: { taches: Tache[]; decisions: Tache[]; personnes: Personne[] }) {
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
  const reste = taches.filter((t) => !decisions.includes(t))
  return (
    <main className="taches">
      <div className="titre">
        <h1>Tâches</h1>
        <Link className="bouton secondaire" href="/nouvelle">Ajouter une tâche</Link>
      </div>
      {taches.length === 0 && <p className="rien">Aucune tâche pour le moment. Demandez à votre Claude d’en proposer, ou ajoutez-en une vous-même.</p>}
      {decisions.length > 0 && (
        <section className="decisions">
          <h2>En attente de vous <span>{decisions.length}</span></h2>
          <ul>{decisions.map((t) => ligne(t, t.question ? 'Répondre à Claude' : 'Relire et valider'))}</ul>
        </section>
      )}
      {groupes.map(([etat, nom]) => {
        const l = reste.filter((t) => t.etat === etat)
        return l.length > 0 && <section key={etat}><h2>{nom} <span>{l.length}</span></h2><ul>{l.map((t) => ligne(t))}</ul></section>
      })}
    </main>
  )
}

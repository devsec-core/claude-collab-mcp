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

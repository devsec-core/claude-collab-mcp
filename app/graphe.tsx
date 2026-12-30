'use client'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Personne } from '../lib/config.ts'
import { sansNouvelle, construire, detailDe, journal, nomDe, tachesDe, type Suivis } from '../lib/graphe.ts'
import type { Etape } from '../lib/guide.ts'
import { BAS } from '../lib/plan.ts'
import type { Tache } from '../lib/taches.ts'
import { Astuce } from './astuce.tsx'
import { Photo } from './photo.tsx'
import type { Scene } from './scene.ts'
import { Statistiques } from './statistiques.tsx'
import { Toile } from './toile.ts'
import { Usine } from './usine.ts'
import { dates, direActivite, tr } from '../lib/langue.ts'

const heure = dates({ hour: '2-digit', minute: '2-digit', second: '2-digit' })
const RYTHME = 2000
const CHOIX = 'animations'

export function Graphe({ projet, personnes, taches, astuce }: { astuce?: Etape; projet: { nom: string; code: string | null }; personnes: Personne[]; taches: Tache[] }) {
  const [recu, setRecu] = useState<{ suivis: Suivis; maintenant: number } | null>(null)
  const [erreur, setErreur] = useState('')
  const [choisi, setChoisi] = useState<string | null>(null)
  const [anime, setAnime] = useState(false)
  const canevas = useRef<HTMLCanvasElement>(null)
  const toile = useRef<Scene | null>(null)
  const [forme, setForme] = useState<'usine' | 'reseau' | 'chiffres'>('usine')
  // Sur téléphone, la liste vient d'abord ; le plan s'ouvre en plein écran.
  const [plein, setPlein] = useState(false)
  const voir = useRef<HTMLButtonElement>(null)
  const fermer = () => { setPlein(false); requestAnimationFrame(() => voir.current?.focus()) }
  const vus = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!plein) return
    const clavier = (e: KeyboardEvent) => { if (e.key === 'Escape') fermer() }
    addEventListener('keydown', clavier)
    return () => removeEventListener('keydown', clavier)
  }, [plein])

  useEffect(() => {
    const choix = localStorage.getItem(CHOIX)
    setAnime(choix ? choix === 'oui' : !matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])

  useEffect(() => {
    if (forme === 'chiffres') return
    const t = toile.current = new (forme === 'usine' ? Usine : Toile)(canevas.current!, setChoisi)
    t.demarrer()
    return () => { t.arreter(); toile.current = null }
  }, [forme])

  const direct = forme !== 'chiffres'
  useEffect(() => {
    if (!direct) return
    vus.current = null
    let fini = false, attente: ReturnType<typeof setTimeout>
    const lire = async () => {
      if (!document.hidden) try {
        const r = await fetch('/api/activite')
        if (r.status === 401 || r.redirected) return location.assign('/ferme')
        const d = await r.json()
        if (fini) return
        if (d.suivis) { setRecu(d); setErreur('') } else setErreur(d.erreur ?? tr('L’activité ne peut pas être lue.'))
      } catch { if (!fini) setErreur(tr('La connexion a été perdue. Nouvel essai en cours.')) }
      if (!fini) attente = setTimeout(lire, RYTHME)
    }
    void lire()
    return () => { fini = true; clearTimeout(attente) }
  }, [direct])

  const { noeuds, liens } = useMemo(() => construire(projet, personnes, taches, recu?.suivis ?? {}, recu?.maintenant ?? 0), [projet, personnes, taches, recu])
  const faits = useMemo(() => journal(personnes, recu?.suivis ?? {}), [personnes, recu])

  useEffect(() => {
    if (!recu) return
    toile.current?.donner(noeuds, liens, personnes.map((p) => p.id))
    // Seuls les événements arrivés depuis la dernière lecture voyagent sur le graphique.
    const neufs = vus.current ? faits.filter((f) => !vus.current!.has(f.cle)).reverse() : []
    vus.current = new Set(faits.map((f) => f.cle))
    neufs.forEach((f, i) => toile.current?.passer(f.de, f.vers, 250 + i * 220))
  }, [noeuds, liens, faits, personnes, recu, forme])
  useEffect(() => { if (toile.current) toile.current.anime = anime }, [anime, forme])
  useEffect(() => { if (toile.current) { toile.current.choisi = choisi; toile.current.approcher(choisi) } }, [choisi, forme])

  const actifs = noeuds.filter((n) => n.genre === 'claude' || n.genre === 'agent')
  const n = noeuds.find((x) => x.id === choisi)
  const enCours = n ? tachesDe(n, noeuds, liens) : []
  const rienRecu = !!recu && !Object.keys(recu.suivis).length
  useEffect(() => { if (toile.current) toile.current.bas = rienRecu ? 250 : BAS }, [rienRecu, forme])
  const suite = n && (
    <>
      {n.echec && <span className="rate">{tr('Sa dernière action a échoué')}</span>}
      {(n.genre === 'claude' || n.genre === 'agent') && (enCours.length ? (
        <ul aria-label={n.genre === 'agent' ? tr('Tâche de son Claude') : tr('Tâche en cours')}>{enCours.map((t) => <li key={t.id}><i className="etat en-cours" aria-hidden="true" /><Link href={t.adresse!}>{t.nom}</Link></li>)}</ul>
      ) : <span>{tr('Aucune tâche en cours')}</span>)}
      {n.genre === 'tache' && n.adresse && <Link href={n.adresse}>{tr('Ouvrir la tâche')}</Link>}
      {n.genre === 'projet' && n.adresse && <a href={n.adresse} target="_blank" rel="noreferrer">{tr('Ouvrir le dépôt')}</a>}
    </>
  )
  const affichage = (
    <fieldset className="formes">
      <legend className="masque">{tr('Affichage')}</legend>
      {([['usine', tr('Usine')], ['reseau', tr('Réseau')], ['chiffres', tr('Statistiques')]] as const).filter(([v]) => !plein || v !== 'chiffres').map(([v, nom]) => (
        <label key={v}><input type="radio" name="forme" checked={forme === v} onChange={() => setForme(v)} />{nom}</label>
      ))}
    </fieldset>
  )
  if (!direct) return <Statistiques personnes={personnes} choix={affichage} />
  return (
    <main className="graphe" data-plein={plein || undefined}>
      <h1 className="masque">{tr('Graphique du travail en direct')}</h1>
      <button ref={voir} type="button" className="bouton secondaire voir-plan" onClick={() => setPlein(true)}>{tr('Voir le plan en grand')}</button>
      <button type="button" className="bouton secondaire voir-plan" onClick={() => setForme('chiffres')}>{tr('Voir les statistiques')}</button>
      <div className="scene">
        {plein && <button type="button" autoFocus className="bouton secondaire fermer-plan" onClick={fermer}>{tr('Fermer')}</button>}
        <canvas key={forme} ref={canevas} role="img" aria-label={tr('Vue animée des Claude, de leurs agents, des tâches et des fichiers. Les mêmes informations sont écrites à côté.')} />
        {affichage}
        <Link className="comptes" href="/?vue=taches" title={tr('Ouvrir les tâches')}>
          {([['a-valider', tr('à valider')], ['en-cours', tr('en cours')], ['a-faire', tr('à faire')]] as const).map(([etat, nom]) => {
            const combien = taches.filter((t) => t.etat === etat).length
            return combien > 0 && <span key={etat} className={etat}><strong>{combien}</strong> {nom}</span>
          })}
        </Link>
        <div className="zoom">
          <button onClick={() => toile.current?.zoomer(1.3)} aria-label={tr('Agrandir')}>+</button>
          <button onClick={() => toile.current?.zoomer(1 / 1.3)} aria-label={tr('Réduire le plan')}>−</button>
          <button onClick={() => toile.current?.recentrer()}>{tr('Recentrer')}</button>
          <button aria-pressed={anime} onClick={() => { localStorage.setItem(CHOIX, anime ? 'non' : 'oui'); setAnime(!anime) }}>{anime ? tr('Figer') : tr('Animer')}</button>
        </div>
        {rienRecu && !n && <div className="vide">
          <strong>{tr('Aucun Claude au travail pour l’instant')}</strong>
          <span>{tr('Le graphique s’anime dès qu’un Claude travaille avec le suivi activé.')}</span>
          <Link className="bouton" href="/claude#suivi">{tr('Activer le suivi')}</Link>
        </div>}
        {n && <div className="fiche" role="status"><strong>{nomDe(n)}</strong><span>{detailDe(n)}</span>{suite}</div>}
      </div>
      <aside>
        {erreur && <p role="alert" className="erreur">{erreur}</p>}
        <Astuce etape={astuce} />
        <h2>{tr('En ce moment')}</h2>
        <ul className="equipe">
          {actifs.map((x) => (
            <li key={x.id} className={x.genre} data-actif={x.actif && !sansNouvelle(x.detail)} data-echec={x.echec || undefined}>
              <button onClick={() => setChoisi(x.id === choisi ? null : x.id)} aria-pressed={x.id === choisi}>
                {x.genre === 'claude' ? <Photo id={x.personne!} taille={28} /> : <i />}
                <span><strong>{nomDe(x)}</strong><small>{detailDe(x)}</small></span>
                {x.echec ? <em>{tr('Erreur')}</em> : x.actif && !sansNouvelle(x.detail) && <em>{tr('Actif')}</em>}
              </button>
              {x.id === choisi && <div className="suite">{suite}</div>}
            </li>
          ))}
        </ul>
        {rienRecu && <p className="avis">{tr('Le graphique s’anime dès qu’un Claude travaille avec le suivi activé.')} <Link href="/claude#suivi">{tr('Activer le suivi')}</Link></p>}
        {faits.length > 0 && <>
          <h2>{tr('Ce qui vient de se passer')}</h2>
          <ol className="journal">
            {faits.slice(0, 40).map((f, i) => <li key={`${f.cle}:${i}`}><time dateTime={new Date(f.t).toISOString()}>{heure.format(f.t)}</time><span>{tr('Claude de {0}', f.personne.login)} {direActivite(f.texte)}</span></li>)}
          </ol>
        </>}
      </aside>
    </main>
  )
}

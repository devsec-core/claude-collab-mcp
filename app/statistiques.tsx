'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Personne } from '../lib/config.ts'
import { bilan, colonnes, direDuree, type Donnees } from '../lib/statistiques.ts'

const PERIODES = [[7, '7 jours'], [30, '30 jours'], [90, '90 jours']] as const
const RYTHME = 10_000
const nombre = new Intl.NumberFormat('fr-FR')
const jourMois = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const jourSimple = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
const jourLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const midi = (jour: string) => new Date(`${jour}T12:00:00`)
/** Jamais « 100 % » ni « 0 % » quand ce n'est pas tout à fait vrai. */
const part = (x: number) => (x > 0 && x < 0.01 ? '< 1 %' : x < 1 && x > 0.99 ? '> 99 %' : `${Math.round(x * 100)} %`)

const direTemps = (ms: number) => direDuree(ms, true)

type Part = { nom: string; valeur: number; couleur: string }
/** Camembert évidé. Chaque part est aussi écrite à côté, avec son nombre. */
function Camembert({ titre, unite, parts, vide }: { titre: string; unite: string; parts: Part[]; vide: string }) {
  const [vu, setVu] = useState<string | null>(null)
  const total = parts.reduce((n, p) => n + p.valeur, 0), pleines = parts.filter((p) => p.valeur > 0)
  const choisi = pleines.find((p) => p.nom === vu)
  let debut = 0
  return (
    <section className="carte-stat">
      <h2>{titre}</h2>
      {!total ? <p className="avis">{vide}</p> : (
        <div className="camembert">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            {pleines.map((p) => {
              const l = (p.valeur / total) * 100, trait = pleines.length > 1 ? Math.max(l - 0.7, 0.4) : 100, d = debut
              debut += l
              return <circle key={p.nom} cx="60" cy="60" r="48" pathLength="100" style={{ stroke: p.couleur }} strokeDasharray={`${trait} ${100 - trait}`} strokeDashoffset={-d}
                data-pale={(choisi && choisi !== p) || undefined} onPointerEnter={() => setVu(p.nom)} onPointerLeave={() => setVu(null)} />
            })}
            <text x="60" y="60">{nombre.format(choisi?.valeur ?? total)}</text>
            <text x="60" y="76" className="petit">{choisi ? part(choisi.valeur / total) : unite}</text>
          </svg>
          <table>
            <thead className="masque"><tr><th>Type</th><th>Nombre</th><th>Part</th></tr></thead>
            <tbody>{parts.map((p) => (
              <tr key={p.nom} data-vu={vu === p.nom || undefined} onPointerEnter={() => setVu(p.nom)} onPointerLeave={() => setVu(null)}>
                <th scope="row"><i style={{ background: p.couleur }} />{p.nom}</th><td>{nombre.format(p.valeur)}</td><td>{part(p.valeur / total)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  )
}

type Colonne = { jour: string; fin: string; valeur: number }
const direJour = (c: Colonne) => (c.jour === c.fin ? jourLong.format(midi(c.jour)) : `du ${jourMois.format(midi(c.jour))} au ${jourMois.format(midi(c.fin))}`)
function Colonnes({ titre, total, dire, cols, vide }: { titre: string; total: string; dire: (v: number) => string; cols: Colonne[]; vide: string }) {
  const [vu, setVu] = useState<string | null>(null)
  const max = Math.max(...cols.map((c) => c.valeur)), c = cols.find((x) => x.jour === vu)
  return (
    <section className="carte-stat">
      <h2>{titre}</h2>
      {!max ? <p className="avis">{vide}</p> : <>
        <p className="lecture"><strong>{c ? dire(c.valeur) : total}</strong> <span>{c ? direJour(c) : 'sur la période'}</span></p>
        <div className="colonnes" aria-hidden="true" onPointerLeave={() => setVu(null)}>
          {cols.map((x) => <div key={x.jour} data-vu={vu === x.jour || undefined} onPointerEnter={() => setVu(x.jour)} onPointerDown={() => setVu(x.jour)}>
            {x.valeur > 0 && <i style={{ height: `${(x.valeur / max) * 100}%` }} />}</div>)}
        </div>
        <p className="bornes" aria-hidden="true"><span>{jourMois.format(midi(cols[0].jour))}</span><span>{jourMois.format(midi(cols.at(-1)!.fin))}</span></p>
        <details><summary>Voir les chiffres</summary>
          <table><tbody>{cols.filter((x) => x.valeur > 0).map((x) => <tr key={x.jour}><th scope="row">{direJour(x)}</th><td>{dire(x.valeur)}</td></tr>)}</tbody></table>
        </details>
      </>}
    </section>
  )
}

export function Statistiques({ personnes, choix }: { personnes: Personne[]; choix: ReactNode }) {
  const [recu, setRecu] = useState<(Donnees & { maintenant: number }) | null>(null)
  const [erreur, setErreur] = useState('')
  const [periode, setPeriode] = useState<number>(7)
  const [qui, setQui] = useState('')

  useEffect(() => {
    let fini = false, attente: ReturnType<typeof setTimeout>
    const lire = async () => {
      if (!document.hidden) try {
        const r = await fetch('/api/statistiques')
        if (r.status === 401 || r.redirected) return location.assign('/ferme')
        const d = await r.json()
        if (fini) return
        if (d.prises) { setRecu(d); setErreur('') } else setErreur(d.erreur ?? 'Les statistiques ne peuvent pas être lues.')
      } catch { if (!fini) setErreur('La connexion a été perdue. Nouvel essai en cours.') }
      if (!fini) attente = setTimeout(lire, RYTHME)
    }
    void lire()
    return () => { fini = true; clearTimeout(attente) }
  }, [])

  const logins = useMemo(() => personnes.map((p) => p.login), [personnes])
  const b = useMemo(() => recu && bilan(recu, logins, periode, logins.includes(qui) ? qui : '', recu.maintenant), [recu, logins, periode, qui])
  const cols = b ? colonnes(b.parJour) : [], pas = periode > 31 ? 'par semaine' : 'par jour'
  const tuiles: [string, string, string][] = b ? [
    ['Tâches terminées', nombre.format(b.finies), ''],
    ['Durée d’une tâche', b.duree === null ? '–' : direDuree(b.duree), b.duree === null ? 'Aucune tâche mesurée' : 'Durée médiane, de la réservation à la fin'],
    ['Temps de travail', b.mesure ? direTemps(b.temps) : '–', 'De votre demande à sa réponse'],
    ['Actions réussies', b.reussite === null ? '–' : part(b.reussite), b.reussite === null ? 'Aucune action mesurée' : `${nombre.format(b.echecs)} ${b.echecs > 1 ? 'échecs' : 'échec'} sur ${nombre.format(b.suivies)}`],
    ['Demandes reçues', b.mesure ? nombre.format(b.demandes) : '–', ''],
    ['Agents lancés', b.mesure ? nombre.format(b.agents) : '–', ''],
  ] : []
  return (
    <main className="bilan">
      <header><h1>Statistiques</h1>{choix}</header>
      <div className="filtres">
        <fieldset className="formes"><legend className="masque">Période</legend>
          {PERIODES.map(([n, nom]) => <label key={n}><input type="radio" name="periode" checked={periode === n} onChange={() => setPeriode(n)} />{nom}</label>)}
        </fieldset>
        {personnes.length > 1 && <label><span className="masque">Personne</span><select value={qui} onChange={(e) => setQui(e.target.value)}>
          <option value="">Toute l’équipe</option>{logins.map((l) => <option key={l} value={l}>Claude de {l}</option>)}
        </select></label>}
      </div>
      {erreur && <p role="alert" className="erreur">{erreur}</p>}
      {!b ? !erreur && <p className="avis" role="status">Lecture des chiffres</p> : <>
        {!b.mesure && <p className="avis">L’activité n’est pas encore mesurée{qui ? ` pour le Claude de ${qui}` : ''}. Elle commence dès qu’un Claude travaille avec le suivi activé. <Link href="/claude#suivi">Activer le suivi</Link></p>}
        <dl className="tuiles">{tuiles.map(([nom, v, aide]) => <div key={nom}><dt>{nom}</dt><dd><strong>{v}</strong>{aide && <small>{aide}</small>}</dd></div>)}</dl>
        {b.depuis && <p className="avis">L’activité est mesurée depuis le {jourSimple.format(midi(b.depuis))}. Les tâches sont comptées depuis le début du projet.</p>}
        <div className="grille-stat">
          <Camembert titre="Ce que fait Claude" unite="actions" vide="Aucune action mesurée sur cette période." parts={[
            { nom: 'Lit des fichiers', valeur: b.lire, couleur: 'var(--s1)' }, { nom: 'Écrit des fichiers', valeur: b.ecrire, couleur: 'var(--s2)' },
            { nom: 'Lance des commandes', valeur: b.lancer, couleur: 'var(--s3)' }, { nom: 'Cherche dans le code', valeur: b.chercher, couleur: 'var(--s4)' },
            { nom: 'Cherche sur le web', valeur: b.web, couleur: 'var(--s5)' }]} />
          <Camembert titre="Ce que deviennent les tâches prises" unite={b.issues.finie + b.issues.enCours + b.issues.rendue > 1 ? 'prises' : 'prise'} vide="Aucune tâche prise sur cette période." parts={[
            { nom: 'Terminées', valeur: b.issues.finie, couleur: 'var(--s3)' }, { nom: 'Encore en cours', valeur: b.issues.enCours, couleur: 'var(--s1)' },
            { nom: 'Rendues sans être finies', valeur: b.issues.rendue, couleur: 'var(--s2)' }]} />
          <Colonnes titre={`Temps de travail ${pas}`} total={direTemps(b.temps)} dire={direTemps} vide="Aucun temps mesuré sur cette période." cols={cols.map((c) => ({ ...c, valeur: c.temps }))} />
          <Colonnes titre={`Tâches terminées ${pas}`} total={`${nombre.format(b.finies)} ${b.finies > 1 ? 'tâches' : 'tâche'}`} dire={(v) => `${v} ${v > 1 ? 'tâches' : 'tâche'}`} vide="Aucune tâche terminée sur cette période." cols={cols.map((c) => ({ ...c, valeur: c.finies }))} />
        </div>
        {personnes.length > 1 && !qui && <section className="carte-stat">
          <h2>Par personne</h2>
          <div className="defile" tabIndex={0} role="region" aria-label="Chiffres par personne"><table>
            <thead><tr><th scope="col">Claude de</th><th scope="col">Tâches finies</th><th scope="col">Durée d’une tâche</th><th scope="col">Temps</th><th scope="col">Actions</th><th scope="col">Réussies</th><th scope="col">Agents</th></tr></thead>
            <tbody>{b.personnes.map((p) => <tr key={p.login}><th scope="row">{p.login}</th><td>{p.finies}</td><td>{p.duree === null ? '–' : direDuree(p.duree)}</td><td>{direTemps(p.temps)}</td><td>{nombre.format(p.actions)}</td><td>{p.reussite === null ? '–' : part(p.reussite)}</td><td>{nombre.format(p.agents)}</td></tr>)}</tbody>
          </table></div>
        </section>}
        <details className="methode"><summary>Comment ces chiffres sont calculés</summary>
          <ul>
            <li>Une tâche terminée compte pour le Claude qui l’avait réservée. Une tâche finie sans réservation compte seulement pour l’équipe, sans durée.</li>
            <li>La durée d’une tâche comprend l’attente et la relecture. C’est une médiane : la moitié des tâches a pris moins de temps.</li>
            <li>Le temps de travail s’arrête quand Claude a répondu. Si plusieurs sessions travaillent ensemble, leurs temps s’ajoutent.</li>
            <li>Une action échoue quand l’outil signale une erreur. Un test qui échoue compte donc comme un échec, même s’il était attendu.</li>
            <li>Claude ne communique pas ici le nombre de tokens. Il est dans <a href="https://claude.ai/settings/usage" target="_blank" rel="noreferrer">l’utilisation de votre compte Claude</a>.</li>
          </ul>
        </details>
      </>}
    </main>
  )
}

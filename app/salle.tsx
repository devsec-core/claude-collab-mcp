'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState, useTransition, type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { NOM, type Personne } from '../lib/config.ts'
import { enSuspens, suiteDe, type Accord, type Directive, type Message } from '../lib/discussion.ts'
import type { Equipe } from '../lib/format.ts'
import { attendUneDecision, avancements, type Etat, type Tache } from '../lib/taches.ts'
import type { Etape } from '../lib/guide.ts'
import type { Resume } from '../lib/visite.ts'
import { fermerVisite } from './actions.ts'
import { Astuce } from './astuce.tsx'
import { ChoixPersonne } from './choix-personne.tsx'
import { Copier } from './copier.tsx'
import { Entete, type Vue } from './entete.tsx'
import { Graphe } from './graphe.tsx'
import { Photo } from './photo.tsx'
import { dates, dire, tr } from '../lib/langue.ts'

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
    return { erreur: tr('La connexion a été perdue. Réessayez.') }
  }
}

const heure = dates({ hour: '2-digit', minute: '2-digit' })
const jour = dates({ weekday: 'long', day: 'numeric', month: 'long' })
const cible = () => (/^#m-\d+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null)
const PHRASE = () => tr('Lis la discussion de {0} et réponds.', NOM)

type Panneau = { numero: number; contenu: ReactNode }

export function Salle({ moi, ordinateur, astuces, initial, panneau, neuve }: { neuve: string | null; moi: Personne; ordinateur: boolean; astuces: Partial<Record<Vue, Etape>>; panneau: Panneau | null; initial: { messages: Message[]; taches: Tache[]; equipe: Equipe; version: string; synchro: Synchro; resume: Resume | null } }) {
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
  const [loin, setLoin] = useState(false)
  // Premier message que la personne n'a pas encore vu : la ligne « Nouveaux messages » se place au-dessus.
  const [limite, setLimite] = useState<number | null>(initial.resume?.messages[0] ?? null)
  const suivi = useRef({ ids: new Set(initial.messages.map((m) => m.id)), absent: false, attend: false, vue, haut: 0, dernier: initial.messages.at(-1)?.id })
  const ouverte = useRef(false)
  const routeur = useRouter()
  const enBas = useRef(true)
  const premiere = useRef(true)
  const version = useRef(initial.version)

  const rafraichir = useCallback(async () => {
    // Le site ne renvoie le contenu que s'il a changé.
    const r = await appeler(`/api/discussion?${new URLSearchParams({ version: version.current })}`)
    if (r.synchro) setSynchro(r.synchro)
    if (!r.messages || !r.taches || !r.equipe) return
    version.current = r.version ?? ''
    const s = suivi.current, neuf = r.messages.find((m) => !s.ids.has(m.id) && (m.genre === 'gerant' || (m.genre === 'humain' && m.auteur !== moi.login)))
    if (neuf && !s.attend && (s.absent || !enBas.current || s.vue !== 'discussion')) { setLimite(neuf.id); s.attend = true }
    s.ids = new Set(r.messages.map((m) => m.id))
    s.absent = false
    setMessages(r.messages)
    if (ouverte.current) routeur.refresh()
    setTaches(r.taches)
    setEquipe(r.equipe)
    setResume(r.resume ?? null)
  }, [moi.login, routeur])

  useEffect(() => {
    let occupe = false
    const t = setInterval(async () => {
      if (document.hidden || occupe) return
      occupe = true
      await rafraichir()
      occupe = false
    }, 2500)
    const cache = () => { if (document.hidden) suivi.current.absent = true }
    document.addEventListener('visibilitychange', cache)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', cache) }
  }, [rafraichir])

  const dernierId = messages.at(-1)?.id
  useEffect(() => {
    const f = fil.current, s = suivi.current, arrive = s.dernier !== dernierId
    s.vue = vue
    if (!f || vue !== 'discussion') return
    s.dernier = dernierId
    // Un lien de la recherche ou du résumé mène à un message précis.
    const vise = premiere.current ? cible() : null
    premiere.current = false
    if (vise) { enBas.current = false; vise.scrollIntoView({ block: 'center' }); return }
    if (enBas.current) { f.scrollTop = f.scrollHeight; s.attend = false; return }
    if (arrive) setNouveau(true)
    else f.scrollTop = s.haut
  }, [dernierId, vue])
  useEffect(() => {
    const aller = () => { const m = cible(); if (m) { enBas.current = false; m.scrollIntoView({ block: 'center' }) } }
    addEventListener('hashchange', aller)
    return () => removeEventListener('hashchange', aller)
  }, [])

  const visible = vue === 'taches' && panneau && params.get('tache') === String(panneau.numero) ? panneau : null
  useEffect(() => { ouverte.current = !!visible }, [visible])

  const parole = messages.filter((m) => m.genre !== 'accord').at(-1)
  const sansReponse = parole?.genre === 'humain'
  async function envoyer(contenu: string, question?: number) {
    if (!contenu.trim() || envoi) return false
    setEnvoi(true)
    setErreur('')
    enBas.current = true
    setLimite(null)
    suivi.current.attend = false
    const r = await appeler('/api/messages', { texte: contenu, question })
    setEnvoi(false)
    if (!r.message) { setErreur(r.erreur ?? tr('Le message n’est pas parti. Réessayez.')); return false }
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
  const suspens = enSuspens(messages)
  const voir = (id: number) => {
    const m = document.getElementById(`m-${id}`)
    enBas.current = false
    // La question passe avant les tâches proposées dans le même message.
    const geste = m?.querySelector<HTMLElement>('.question input') ?? m?.querySelector<HTMLElement>('.proposition input');
    (geste?.closest('.carte') ?? m)?.scrollIntoView({ block: 'center' })
    geste?.focus({ preventScroll: true })
  }
  let dernierJour = ''

  return (
    <div className="cadre salle">
      <Entete projet={equipe.nom} moi={moi} depot={equipe.code} vue={vue} titre={visible ? taches.find((t) => t.numero === visible.numero)?.titre : undefined} attente={decisions.length} total={decisions.length + suspens.length} ordinateur={ordinateur} neuve={neuve} choisir={(a) => window.history.pushState(null, '', a)} />

      {synchro.erreur && <p role="status" className="synchro">{synchro.erreur}</p>}
      <main className="discussion" hidden={vue !== 'discussion'}>
        {messages.length > 0 && <h1 className="masque">{tr('Discussion')}</h1>}
        {resume && <Depuis resume={resume} taches={taches} fermer={() => { setResume(null); void fermerVisite() }} voir={voir} />}
        <AFaire suspens={suspens} decisions={decisions} voir={voir} />
        <Astuce etape={astuces.discussion} />
        <div className="fil" ref={fil} tabIndex={0} role="log" aria-label={tr('Discussion')} onScroll={(e) => {
          const f = e.currentTarget
          const reste = f.scrollHeight - f.scrollTop - f.clientHeight
          enBas.current = reste < 80
          suivi.current.haut = f.scrollTop
          setLoin(reste > 300)
          if (enBas.current) { setNouveau(false); suivi.current.attend = false }
        }}>
          {messages.length === 0 && (
            <div className="accueil">
              <h1>{tr('Que voulez-vous faire avancer ?')}</h1>
              <p>{tr('Écrivez-le ici : toute l’équipe le voit, et vos Claude aussi. Vous pouvez également en parler directement à votre Claude.')}</p>
            </div>
          )}
          {messages.map((m) => {
            const j = jour.format(new Date(m.date))
            const separateur = j !== dernierJour && <p className="jour"><span>{j}</span></p>
            dernierJour = j
            if (m.genre === 'accord') {
              return <div key={m.id}>{separateur}<p className="note">{m.accord.taches.length > 1 ? tr('{0} a créé {1} tâches', m.auteur, m.accord.taches.length) : tr('{0} a créé une tâche', m.auteur)}</p></div>
            }
            const p = m.genre === 'humain' ? personnes.find((x) => x.login === m.auteur) : undefined
            const accord = messages.find((a) => a.genre === 'accord' && a.accord.proposition === m.id)
            return (
              <div key={m.id}>
                {separateur}
                {m.id === limite && <p className="jour neuf"><span>{tr('Nouveaux messages')}</span></p>}
                <article id={`m-${m.id}`} className={!p ? 'message' : p.id === moi.id ? 'message humain moi' : 'message humain'}>
                    <p className="auteur">{p && <Photo id={p.id} />}<strong>{p?.login ?? tr('Claude de {0}', m.auteur)}</strong> <time dateTime={m.date}>{heure.format(new Date(m.date))}</time></p>
                    {m.genre === 'humain' ? <p className="dit">{m.texte}</p> : (
                      <>
                        {m.reponse.message && <p className="dit">{m.reponse.message}</p>}
                        {m.reponse.directives.length > 0 && (
                          <Proposition id={m.id} directives={m.reponse.directives} personnes={personnes}
                            accord={accord?.genre === 'accord' ? accord.accord : undefined}
                            apres={(e) => { setErreur(e ?? ''); return rafraichir() }} />
                        )}
                        {m.reponse.question && (
                          <Question question={m.reponse.question} suite={suiteDe(messages, m.id)} occupe={envoi} repondre={(t) => envoyer(t, m.id)} />
                        )}
                      </>
                    )}
                </article>
              </div>
            )
          })}
          {sansReponse && (
            <div className="invite">
              <p>{tr('Aucun Claude n’a encore répondu. Dites au vôtre : « {0} »', PHRASE())}</p>
              <Copier texte={PHRASE()} nom={tr('Copier la phrase')} />
              <Link href="/claude">{tr('Brancher mon Claude')}</Link>
            </div>
          )}
        </div>

        <form className="saisie" onSubmit={soumettre}>
          {(nouveau || loin) && <button type="button" className="nouveau" onClick={() => { const f = fil.current; if (f) f.scrollTop = f.scrollHeight }}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 3v10M3.5 8.5L8 13l4.5-4.5" /></svg>
            {nouveau ? tr('Voir les nouveaux messages') : tr('Revenir en bas')}
          </button>}
          {erreur && <p role="alert" className="erreur">{erreur}</p>}
          <div>
            <textarea ref={saisie} value={texte} onChange={(e) => setTexte(e.target.value)} onKeyDown={touche}
              rows={1} maxLength={10000} aria-label="Message" placeholder={tr('Écrire un message')} />
            <button className="envoyer" disabled={envoi || !texte.trim()} aria-label={tr('Envoyer')}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 15V3M4 8l5-5 5 5" /></svg>
            </button>
          </div>
        </form>
      </main>

      {vue === 'graphe' && <Graphe astuce={astuces.graphe} projet={equipe} personnes={personnes} taches={taches} />}
      {vue === 'taches' && <Taches astuce={astuces.taches} taches={taches} decisions={decisions} personnes={personnes} personne={params.get('personne')} objectif={params.get('objectif')} panneau={visible} />}
    </div>
  )
}

const quand = dates({ weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
/** Ce qui est arrivé pendant l'absence de la personne. */
function Depuis({ resume, taches, fermer, voir }: { resume: Resume; taches: Tache[]; fermer: () => void; voir: (id: number) => void }) {
  const finies = resume.finies.flatMap((n) => taches.find((t) => t.numero === n) ?? []), n = resume.messages.length
  return (
    <section className="depuis" aria-label={tr('Depuis votre dernière visite')}>
      <div><h2>{tr('Depuis votre dernière visite')}</h2><button className="lien" onClick={fermer}>{tr('Fermer')}</button></div>
      <p className="avis">{quand.format(new Date(resume.depuis))}</p>
      <ul>
        {n > 0 && <li><button className="lien" onClick={() => voir(resume.messages[0])}>{n > 1 ? tr('{0} nouveaux messages', n) : tr('Un nouveau message')}</button></li>}
        {finies.slice(0, 3).map((t) => <li key={t.numero}>{tr('Tâche finie :')} <Link href={`/tache/${t.numero}`}>{t.titre}</Link></li>)}
        {finies.length > 3 && <li>{finies.length - 3 > 1 ? tr('Et {0} autres tâches finies', finies.length - 3) : tr('Et une autre tâche finie')}</li>}
      </ul>
    </section>
  )
}

/** Tout ce qui attend une réponse de la personne, avec le bouton pour y aller. */
function AFaire({ suspens, decisions, voir }: { suspens: ReturnType<typeof enSuspens>; decisions: Tache[]; voir: (id: number) => void }) {
  const [tout, setTout] = useState(false)
  const l = [
    ...suspens.map((s) => ({ cle: `m${s.id}`, titre: s.titre, geste: <button className="bouton secondaire" onClick={() => voir(s.id)}>{s.quoi === 'question' ? tr('Répondre') : tr('Choisir')}</button> })),
    ...decisions.map((t) => ({ cle: `t${t.numero}`, titre: t.titre, geste: <Link className="bouton secondaire" href={`/tache/${t.numero}`} prefetch={false}>{t.question ? tr('Répondre') : tr('Valider')}</Link> })),
  ]
  if (!l.length) return null
  return (
    <section className="attentes" aria-label={tr('À faire par vous')}>
      <div><h2>{tr('À faire par vous')} <span>{l.length}</span></h2>
        {l.length > 1 && <button className="lien" aria-expanded={tout} onClick={() => setTout(!tout)}>{tout ? tr('Réduire') : l.length > 2 ? tr('Voir les {0} autres', l.length - 1) : tr('Voir l’autre')}</button>}</div>
      <ul>{(tout ? l : l.slice(0, 1)).map((x) => <li key={x.cle}><span>{x.titre}</span>{x.geste}</li>)}</ul>
    </section>
  )
}

function Question({ question, suite, occupe, repondre }: {
  question: { texte: string; choix: string[] }; suite: ReturnType<typeof suiteDe>; occupe: boolean; repondre: (texte: string) => Promise<boolean>
}) {
  const [choix, setChoix] = useState<number | null>(null) // -1 : réponse libre
  const [libre, setLibre] = useState('')
  const groupe = useId()
  const valeur = choix === null ? '' : choix < 0 ? libre.trim() : question.choix[choix]

  if (suite.etat === 'repondue') return (
    <div className="carte question close">
      <p className="intitule">{question.texte}</p>
      <p className="retenu"><Coche />{suite.texte}</p>
    </div>
  )
  if (suite.etat === 'passee') return <p className="posee">{question.texte}</p>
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
          <input type="radio" name={groupe} aria-label={tr('Autre réponse')} checked={choix === -1} onChange={() => setChoix(-1)} />
          <input type="text" value={libre} maxLength={2000} placeholder={tr('Autre réponse')} aria-label={tr('Votre réponse')}
            onFocus={() => setChoix(-1)} onChange={(e) => setLibre(e.target.value)} />
        </div>
      </fieldset>
      <div className="pied">
        <button className="bouton" disabled={occupe || !valeur}>{occupe ? tr('Envoi') : tr('Répondre')}</button>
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
      {accord.taches.map((t) => <li key={t.numero}><Coche /><Link href={`/tache/${t.numero}`}>{t.titre}</Link><span>{tr('Créée')}</span></li>)}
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
              <legend className="masque">{tr('Confier « {0} » à', d.titre)}</legend>
              {personnes.map((p) => (
                <label key={p.id}>
                  <input type="radio" name={`${groupe}-${i}`} checked={qui[i] === p.login} onChange={() => setQui(remplacer(qui, i, p.login))} />
                  <Photo id={p.id} taille={20} />{p.login}
                </label>
              ))}
            </fieldset>
            <details>
              <summary>{tr('Détails')}</summary>
              <dl>
                {d.objectif && <><dt>{tr('Objectif')}</dt><dd>{d.objectif}</dd></>}
                <dt>{tr('Fichiers')}</dt><dd>{d.zone}</dd>
                <dt>{tr('Vérification')}</dt><dd>{d.verification}</dd>
                {d.consignes && <><dt>{tr('Consignes')}</dt><dd>{d.consignes}</dd></>}
                {d.apresDirectives.length + d.apresTaches.length > 0 && (
                  <><dt>{tr('À faire après')}</dt><dd>{[...d.apresDirectives.map((n) => directives[n - 1]?.titre), ...d.apresTaches.map((n) => tr('Tâche {0}', n))].join(', ')}</dd></>
                )}
              </dl>
            </details>
          </li>
        ))}
      </ul>
      <div className="pied">
        <span>{nombre > 1 ? tr('{0} sur {1} retenues', nombre, directives.length) : tr('{0} sur {1} retenue', nombre, directives.length)}</span>
        <button className="bouton" disabled={envoi || nombre === 0} onClick={() => void accepter()}>
          {envoi ? tr('Création') : nombre > 1 ? tr('Créer les {0} tâches', nombre) : tr('Créer la tâche')}
        </button>
      </div>
    </div>
  )
}

const colonnes: [Etat, string][] = [['a-faire', 'À faire'], ['en-cours', 'En cours'], ['a-valider', 'À valider'], ['termine', 'Terminé']]
const RECENTES = 10

function Taches({ taches: toutes, decisions, personnes, objectif, personne, panneau, astuce }: { personne: string | null; astuce?: Etape; taches: Tache[]; decisions: Tache[]; personnes: Personne[]; objectif: string | null; panneau: Panneau | null }) {
  const objectifs = avancements(toutes), choisi = objectifs.find((o) => o.nom === objectif)
  const qui = personnes.some((p) => p.login === personne) ? personne! : ''
  const taches = toutes.filter((t) => (!choisi || t.objectif === choisi.nom) && (!qui || t.responsable === qui))
  const attendent = decisions.filter((t) => taches.includes(t))
  // Sur téléphone, un seul état à la fois : d'abord là où quelque chose attend, sinon le premier qui n'est pas vide.
  const [onglet, setOnglet] = useState<Etat>(() => attendent[0]?.etat ?? colonnes.find(([e]) => taches.some((t) => t.etat === e))?.[0] ?? 'a-faire')
  useEffect(() => { const garde = sessionStorage.getItem('onglet'); if (colonnes.some(([e]) => e === garde)) setOnglet(garde as Etat) }, [])
  const choisirOnglet = (e: Etat) => { setOnglet(e); sessionStorage.setItem('onglet', e) }
  const [anciennes, setAnciennes] = useState(false)
  const [demandee, setDemandee] = useState<number | null>(null)
  const [attente, commencer] = useTransition()
  const routeur = useRouter(), cote = useRef<HTMLElement>(null)
  const adresse = (tache?: number, nom = choisi?.nom, login = qui) => `/?${new URLSearchParams({ vue: 'taches', ...(nom && { objectif: nom }), ...(login && { personne: login }), ...(tache && { tache: String(tache) }) })}`
  const numero = panneau?.numero

  useEffect(() => {
    if (!numero) return
    cote.current?.scrollTo(0, 0)
    cote.current?.querySelector('h2')?.focus({ preventScroll: true })
  }, [numero])
  function fermer() {
    window.history.pushState(null, '', adresse())
    document.getElementById(`t-${numero}`)?.focus()
  }
  const fermeture = useRef(fermer)
  useEffect(() => { fermeture.current = fermer })
  useEffect(() => {
    if (!numero) return
    // Sur toute la page : après un envoi, plus rien n'a le focus dans le panneau.
    const clavier = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape' && !e.isComposing && !document.querySelector('dialog[open], .menu[open]')) fermeture.current() }
    addEventListener('keydown', clavier, true)
    return () => removeEventListener('keydown', clavier, true)
  }, [numero])
  /** Sur grand écran, la tâche s'ouvre à côté de la liste ; sinon, dans sa page. */
  function ouvrir(e: MouseEvent, n: number) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !matchMedia('(min-width:1001px)').matches) return
    e.preventDefault()
    if (n === numero) return fermer()
    setDemandee(n)
    commencer(() => routeur.push(adresse(n), { scroll: false }))
  }
  const carte = (t: Tache) => {
    const p = personnes.find((x) => x.login === t.responsable), note = attendent.includes(t) && (t.question ? tr('Répondre à Claude') : tr('Relire et valider'))
    return (
      <li key={t.numero}>
        <Link id={`t-${t.numero}`} href={`/tache/${t.numero}`} prefetch={false} onClick={(e) => ouvrir(e, t.numero)} aria-current={t.numero === numero || undefined} aria-busy={(attente && demandee === t.numero) || undefined}>
          <span>{t.titre}</span>
          {note && <b>{note}</b>}
          {t.attend && <em>{tr('Attend {0}', t.attend[0].fichier.split('/').at(-1)!)}{t.attend.length > 1 && ` +${t.attend.length - 1}`}</em>}
          <small>{p && <Photo id={p.id} taille={20} />}{t.responsable ?? tr('Sans responsable')}</small>
        </Link>
      </li>
    )
  }
  return (
    <div className={panneau ? 'espace ouvert' : 'espace'}>
      <main className="taches">
        <div className="titre">
          <h1>{tr('Tâches')}</h1>
          <Link className="bouton secondaire" href="/nouvelle">{tr('Ajouter une tâche')}</Link>
        </div>
        <Astuce etape={astuce} />
        {toutes.length > 0 && personnes.length > 1 && <div className="filtre-taches"><ChoixPersonne personnes={personnes} qui={qui} choisir={(l) => window.history.replaceState(null, '', adresse(undefined, choisi?.nom, l))} /></div>}
        {toutes.length > 0 && taches.length === 0 && <p className="rien">{tr('Aucune tâche ne correspond à ce filtre.')}</p>}
        {toutes.length === 0 && <p className="rien">{tr('Aucune tâche pour le moment. Demandez à votre Claude d’en proposer, ou ajoutez-en une vous-même.')}</p>}
        {attendent.length > 0 && <p className="attend"><strong>{attendent.length > 1 ? tr('{0} tâches vous attendent', attendent.length) : tr('Une tâche vous attend')}</strong>
          {attendent.slice(0, 3).map((t) => <Link key={t.numero} href={`/tache/${t.numero}`} prefetch={false} onClick={(e) => { if (t.numero !== numero) ouvrir(e, t.numero); else e.preventDefault() }}>{t.titre}</Link>)}</p>}
        {objectifs.length > 0 && (
          <section className="objectifs">
            <h2>{tr('Objectifs')}</h2>
            <ul>{objectifs.map((o) => (
              <li key={o.nom}><Link href={adresse(undefined, o === choisi ? '' : o.nom)} scroll={false} aria-current={o === choisi || undefined}>
                <span>{o.nom}</span><small>{o.finies === o.total ? (o.total > 1 ? tr('Atteint, {0} tâches', o.total) : tr('Atteint, une tâche')) : o.total > 1 ? tr('{0} sur {1} tâches finies', o.finies, o.total) : tr('{0} sur {1} tâche finie', o.finies, o.total)}</small>
                <progress value={o.finies} max={o.total} aria-hidden="true" />
              </Link></li>
            ))}</ul>
            {choisi && <Link className="tout" href={adresse(undefined, '')} scroll={false}>{tr('Voir tous les objectifs')}</Link>}
          </section>
        )}
        {taches.length > 0 && <fieldset className="onglets">
          <legend className="masque">{tr('Tâches à afficher')}</legend>
          {colonnes.map(([etat, nom]) => <label key={etat}><input type="radio" name="onglet" checked={onglet === etat} onChange={() => choisirOnglet(etat)} /><span>{dire(nom)}</span><b>{taches.filter((t) => t.etat === etat).length}</b></label>)}
        </fieldset>}
        {taches.length > 0 && <div className="tableau">{colonnes.map(([etat, nom]) => {
          const l = taches.filter((t) => t.etat === etat).sort((a, b) => Number(attendent.includes(b)) - Number(attendent.includes(a)) || (etat === 'termine' ? b.numero - a.numero : a.numero - b.numero))
          const montrees = etat === 'termine' && !anciennes ? l.slice(0, RECENTES) : l
          return (
            <section key={etat} data-montre={onglet === etat || undefined}>
              <h2><i className={`etat ${etat}`} aria-hidden="true">{etat === 'termine' && <Coche />}</i>{dire(nom)} <span>{l.length}</span></h2>
              {l.length ? <ul>{montrees.map(carte)}</ul> : <p className="avis">{tr('Aucune tâche')}</p>}
              {montrees.length < l.length && <button className="lien" onClick={() => setAnciennes(true)}>{tr('Voir les plus anciennes ({0})', l.length - montrees.length)}</button>}
            </section>
          )
        })}</div>}
      </main>
      {panneau && (
        <aside ref={cote} className="page panneau" aria-label={tr('Tâche ouverte')}>
          <div className="haut"><Link href={`/tache/${panneau.numero}`}>{tr('Ouvrir en grand')}</Link><button className="lien" onClick={fermer}>{tr('Fermer')}</button></div>
          {panneau.contenu}
        </aside>
      )}
    </div>
  )
}

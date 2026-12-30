// Joue une personne sur son ordinateur, dans son propre processus. Utilisé par coffre.test.ts.
import { creerProjet, deconnecter, inviter, lireInconnus, mesProjets, quiSuisJe, quitter, rejoindre, reprendre, retirer, supprimer } from '../lib/projet.ts'
import { lire } from '../lib/coffre.ts'
import { accepter, changerTache, creerTaches, lireSalon, publier } from '../lib/salon.ts'
import { Refus } from '../lib/coffre.ts'
import { lireSuivis, noter } from '../lib/suivi.ts'

let [geste, ...a] = process.argv.slice(2)
const d = (titre: string) => ({ titre, resultat: 'ok', zone: `${titre}/`, verification: '', consignes: '', responsable: a[1] ?? 'alice', apresDirectives: [], apresTaches: [] })
const gestes: Record<string, () => Promise<unknown>> = {
  creer: async () => creerProjet(await quiSuisJe(), { nom: a[0], code: a[1] || null, seul: a[2] === 'seul' }),
  depot: async () => { const { gh } = await import('../lib/commandes.ts'); await gh('user/repos', 'POST', { name: a[0], private: true, auto_init: true }) },
  inviter: async () => inviter(await quiSuisJe(), a[0], true),
  rejoindre: async () => { const moi = await quiSuisJe(), p = await mesProjets(moi); return rejoindre(moi, a[0] ?? p.invitations[0].depot, a[0] ? undefined : p.invitations[0].id) },
  retirer: async () => (await retirer(await quiSuisJe(), Number(a[0]))) ?? '',
  inconnus: async () => lireInconnus((await lire()).equipe),
  quitter: async () => quitter(await quiSuisJe()),
  deconnecter: async () => deconnecter(await quiSuisJe()),
  reprendre: async () => reprendre(await quiSuisJe()),
  supprimerProjet: async () => supprimer(await quiSuisJe(), { nom: a[0], code: a[1] ?? null }),
  taches: async () => creerTaches(a[0].split(',').map(d)),
  prendre: async () => { const moi = await quiSuisJe(); return (await changerTache(Number(a[0]), `Prend la tâche ${a[0]}`, (t) => { if (t.etat !== 'a-faire') throw new Refus('prise'); return { pris: moi.login } })).numero },
  publier: async () => { const moi = await quiSuisJe(); for (const t of a[0].split(',')) await publier(moi, t) },
  accepter: async () => accepter(await quiSuisJe(), Number(a[0]), [{ position: 1, responsable: 'alice' }]),
  proposer: async () => { const { ecrireReponse } = await import('../lib/discussion.ts'); return (await publier(await quiSuisJe(), ecrireReponse({ message: 'x', question: null, directives: [d('p')] }))).id },
  lire: async () => { await (await import('../lib/coffre.ts')).synchroniser(); const c = await lire(); return { taches: c.taches, equipe: c.equipe, textes: (await lireSalon()).map((m) => (m.genre === 'humain' ? m.texte : m.genre)), documents: c.documents, erreur: (await import('../lib/coffre.ts')).memoire().erreur } },
  etat: async () => (await (await import('../lib/salon.ts')).lireEtat()).synchro.erreur,
  echanges: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return ((await lire()).echanges[Number(a[0])] ?? []).map((x) => x.body) },
  constater: async () => { const { constater } = await import('../lib/salon.ts'), c = await lire(), { versTaches } = await import('../lib/taches.ts'); await constater(c, versTaches(c.taches, [], c.equipe.code, c.equipe.branche)) },
  terminer: async () => (await changerTache(Number(a[0]), `Termine la tâche ${a[0]}`, () => ({ etat: 'finie', pris: null }))).etat,
  repondre: async () => { const moi = await quiSuisJe(); await changerTache(Number(a[0]), `Écrit sur la tâche ${a[0]}`, () => ({ question: false }), { moi, body: a[1] }) },
  objectif: async () => { const { changerObjectif } = await import('../lib/salon.ts'); await changerObjectif(Number(a[0]), a[1]); return (await lire()).taches.map((t) => t.objectif) },
  document: async () => { const { ecrireDocument } = await import('../lib/salon.ts'); await ecrireDocument(a[0], a[1], a[2] || null) },
  empreinte: async () => { const { empreinte } = await import('../lib/salon.ts'); await (await import('../lib/coffre.ts')).synchroniser(); return empreinte((await lire()).documents.find((d) => d.nom === a[0])!.texte) },
  supprimer: async () => { const { supprimerDocument } = await import('../lib/salon.ts'); await supprimerDocument(a[0], a[1]) },
  corriger: async () => {
    const { corrigerTache, empreinteTache } = await import('../lib/salon.ts'), n = Number(a[0])
    await (await import('../lib/coffre.ts')).synchroniser()
    const vu = a[2] || empreinteTache((await lire()).taches.find((t) => t.numero === n)!)
    await corrigerTache(n, JSON.parse(a[1]), vu)
    return { vu, fiche: (await lire()).taches.find((t) => t.numero === n) }
  },
  historique: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return (await (await import('../lib/historique.ts')).lireHistorique(Number(a[0])))!.map((h) => h.texte) },
  visiter: async () => {
    const v = await import('../lib/visite.ts'), moi = await quiSuisJe()
    await (await import('../lib/coffre.ts')).synchroniser(); await v.visiter(Date.now() + Number(a[0]) * 60_000)
    const r = (await v.avecResume(moi, { version: '1', messages: await lireSalon() })).resume
    if (a[1] === 'fermer') v.fermerResume()
    return r && { finies: r.finies, messages: r.messages.length }
  },
  // Le contrôle des fichiers, comme le demande Claude Code avant et après chaque action.
  avant: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return (await import('../lib/garde.ts')).avantModification(await quiSuisJe(), { dossier: a[0], fichier: a[1] }) },
  apres: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return (await import('../lib/garde.ts')).apresCommande(await quiSuisJe(), { dossier: a[0], commande: a[1], fond: a[2], sens: a[3], coupee: a[4] }) },
  nouvelles: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return (await import('../lib/continu.ts')).nouvelles(await quiSuisJe(), 'UserPromptSubmit') },
  attendre: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return (await import('../lib/garde.ts')).attendre(await quiSuisJe(), Number(a[0]), a[1], 0) },
  rendreFichier: async () => (await import('../lib/garde.ts')).rendreFichier(await quiSuisJe(), Number(a[0]), a[1]),
  outil: async () => {
    const { Client } = await import('@modelcontextprotocol/sdk/client/index.js'), { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js')
    const [x, y] = InMemoryTransport.createLinkedPair(), { serveur } = await import('../lib/mcp.ts'), { signalerGarde } = await import('../lib/garde.ts')
    await (await import('../lib/coffre.ts')).synchroniser()
    if (a[2] !== 'sans') { signalerGarde(); (await import('../lib/livraison.ts')).signalerPreuves() }
    await serveur(await quiSuisJe(), (await lire()).equipe, '1').connect(x)
    const c = new Client({ name: 't', version: '1' }); await c.connect(y)
    const r = await c.callTool({ name: a[0], arguments: JSON.parse(a[1]) }) as { content: { text: string }[]; isError?: boolean }
    if (r.isError) throw new Error(r.content[0].text)
    return r.content[0].text
  },
  // Plusieurs gestes dans le même programme : il garde en mémoire les commandes qu'il a vues réussir.
  suite: async () => {
    const r: unknown[] = []
    for (const [g, ...x] of JSON.parse(a[0])) { a = x; try { r.push({ ok: (g === 'attends' ? await new Promise((f) => setTimeout(f, Number(x[0]), '')) : g === 'continu' ? (await import('../lib/reglages.ts')).changerReglages({ continu: Number(x[0]) }).continu : await gestes[g]()) ?? null }) } catch (e) { r.push({ refus: (e as Error).message }) } }
    return r
  },
  // Plusieurs écritures de suite dans le même programme, comme le site : la dernière version n'est pas redemandée à chaque fois.
  rafale: async () => {
    const moi = await quiSuisJe(), prises: number[] = [], temps: number[] = []
    await (await import('../lib/coffre.ts')).synchroniser()
    for (let i = 1; i <= Number(a[0]); i++) {
      const t = Date.now()
      await changerTache(i, `Prend la tâche ${i}`, (x) => { if (x.etat !== 'a-faire') throw new Refus('prise'); return { pris: moi.login, responsable: moi.login } }).then(() => prises.push(i), (e) => { if (!(e instanceof Refus)) throw e })
      await changerTache(1, 'Écrit sur la tâche 1', () => ({}), { moi, body: `${moi.login} ${i}` })
      temps.push(Date.now() - t)
    }
    return { prises, temps }
  },
  noter: async () => { noter(await quiSuisJe(), { evenement: 'projet', description: a[0] }); await new Promise((r) => setTimeout(r, 2500)) },
  suivis: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return Object.entries(await lireSuivis(await quiSuisJe(), (await lire()).equipe)).map(([l, s]) => [l, s.action]) },
}
gestes[geste]().then((v) => ({ ok: v ?? null }), (e: Error) => ({ refus: e.message })).then((v) => { process.stdout.write(JSON.stringify(v)); process.exit(0) })

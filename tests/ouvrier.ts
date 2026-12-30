// Joue une personne sur son ordinateur, dans son propre processus. Utilisé par coffre.test.ts.
import { creerProjet, deconnecter, inviter, lireInconnus, mesProjets, quiSuisJe, quitter, rejoindre, reprendre, retirer, supprimer } from '../lib/projet.ts'
import { lire } from '../lib/coffre.ts'
import { accepter, changerTache, creerTaches, lireSalon, publier } from '../lib/salon.ts'
import { Refus } from '../lib/coffre.ts'
import { lireSuivis, noter } from '../lib/suivi.ts'

const [geste, ...a] = process.argv.slice(2)
const d = (titre: string) => ({ titre, resultat: 'ok', zone: `${titre}/`, verification: '', consignes: '', responsable: a[1] ?? 'alice', apresDirectives: [], apresTaches: [] })
const gestes: Record<string, () => Promise<unknown>> = {
  creer: async () => creerProjet(await quiSuisJe(), { nom: a[0], code: a[1] || null, seul: a[2] === 'seul' }),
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
  terminer: async () => (await changerTache(Number(a[0]), `Termine la tâche ${a[0]}`, () => ({ etat: 'finie', pris: null }))).etat,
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
  noter: async () => { noter(await quiSuisJe(), { evenement: 'projet', description: a[0] }); await new Promise((r) => setTimeout(r, 2500)) },
  suivis: async () => { await (await import('../lib/coffre.ts')).synchroniser(); return Object.entries(await lireSuivis(await quiSuisJe(), (await lire()).equipe)).map(([l, s]) => [l, s.action]) },
}
gestes[geste]().then((v) => ({ ok: v ?? null }), (e: Error) => ({ refus: e.message })).then((v) => { process.stdout.write(JSON.stringify(v)); process.exit(0) })

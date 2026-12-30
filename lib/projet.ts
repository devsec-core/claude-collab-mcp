import { existsSync } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { adresseGit, ErreurGitHub, droitsGitHub, gh, ghListe, git, gitOk, HorsLigne, OutilAbsent } from './commandes.ts'
import { ecrire, enregistrer, lire, lireEquipe, oublier, proteger, Refus, synchroniser, verrou } from './coffre.ts'
import { estDepot, estLogin, MAX_MEMBRES, SUJET, type Personne } from './config.ts'
import { Equipe, nomDeFichier } from './format.ts'
import { base, changerReglages, dossierCoffre, lireReglages } from './reglages.ts'
import { tr } from './langue.ts'

const enJson = (e: Equipe) => `${JSON.stringify(e, null, 2)}\n`
type Depot = { full_name: string; owner: { id: number }; topics?: string[]; default_branch: string; archived: boolean; permissions?: { push?: boolean; admin?: boolean } }
type Invitation = { id: number; repository: { full_name: string }; inviter: { login: string } | null }

const g = globalThis as { __moi?: { t: number; p: Personne } }
/** Le compte GitHub connecté sur l'ordinateur. Sans réseau, celui de la dernière fois. */
export async function quiSuisJe(): Promise<Personne> {
  if (g.__moi && Date.now() - g.__moi.t < 600_000) return g.__moi.p
  const garde = lireReglages().moi
  try {
    const u = await gh<{ login: string; id: number }>('user')
    const p = { login: u.login, id: u.id }
    if (!estLogin(p.login) || !Number.isInteger(p.id)) throw new Refus(tr('Compte GitHub non reconnu.'))
    if (lireReglages().projet && garde && garde.id !== p.id) throw new Refus(tr('Ce projet appartient au compte {0}. GitHub est connecté avec {1}.', garde.login, p.login))
    if (garde?.id !== p.id || garde.login !== p.login) changerReglages({ moi: p })
    g.__moi = { t: Date.now(), p }
    return p
  } catch (e) {
    if (e instanceof HorsLigne && garde) { g.__moi = { t: Date.now() - 570_000, p: garde }; return garde }
    throw e
  }
}
/** Ce qui manque sur l'ordinateur avant de commencer. */
export async function verifierOutils() {
  const present = (p: Promise<unknown>) => p.then(() => true, (e) => !(e instanceof OutilAbsent))
  const [aGit, compte] = await Promise.all([present(git(null, ['--version'])), quiSuisJe().catch((e: unknown) => e)])
  return {
    git: aGit, gh: !(compte instanceof OutilAbsent), moi: compte instanceof Error || !compte ? null : compte as Personne,
    erreur: compte instanceof Refus ? compte.message : compte instanceof HorsLigne ? tr('GitHub est injoignable.') : null,
  }
}

const lireDistante = async (depot: string) => {
  const f = await gh<{ content: string }>(`repos/${depot}/contents/equipe.json`).catch((e) => { if (e instanceof ErreurGitHub && e.status === 404) return null; throw e })
  const e = f && Equipe.safeParse(JSON.parse(Buffer.from(f.content, 'base64').toString()))
  return e?.success ? e.data : null
}
/** Projets visibles par la personne : le sien, et ceux où elle est attendue. */
export async function mesProjets(moi: Personne) {
  const [depots, invitations] = await Promise.all([
    ghListe<Depot>('user/repos?affiliation=owner,collaborator,organization_member&sort=pushed'),
    ghListe<Invitation>('user/repository_invitations')])
  const equipes = (await Promise.all(depots.filter((d) => d.topics?.includes(SUJET) && !d.archived).map(async (d) => {
    const equipe = await lireDistante(d.full_name)
    return equipe && !equipe.ferme ? [{ depot: d.full_name, equipe }] : []
  }))).flat()
  return {
    mien: equipes.find((x) => x.equipe.membres.some((p) => p.id === moi.id)) ?? null,
    accessibles: equipes.filter((x) => !x.equipe.membres.some((p) => p.id === moi.id)),
    // Le nom du dépôt est fixé par ce programme ; les autres invitations GitHub, dont celles au code du programme, ne nous regardent pas.
    invitations: invitations.filter((i) => /\/claude-collab-(?!mcp$)/.test(i.repository.full_name))
      .map((i) => ({ id: i.id, depot: i.repository.full_name, par: i.inviter?.login ?? '' })),
    code: depots.filter((d) => d.permissions?.push && !d.archived && !d.topics?.includes(SUJET)).map((d) => d.full_name),
  }
}

/** Le projet dont cette personne s'est déconnectée sur cet ordinateur. */
export function enPause(moi: Personne) {
  const { pause } = lireReglages()
  return pause?.moi.id === moi.id && existsSync(join(base(), basename(pause.dossier))) ? pause : null
}

async function exigerLibre(moi: Personne, enLigne = true) {
  if (lireReglages().projet || existsSync(dossierCoffre())) throw new Refus(tr('Un projet est déjà ouvert sur cet ordinateur. Une personne ne peut avoir qu’un projet.'))
  const attend = enPause(moi)
  if (attend) throw new Refus(tr('Vous faites déjà partie de « {0} ». Une personne ne peut avoir qu’un projet.', attend.nom))
  const { mien } = enLigne ? await mesProjets(moi) : { mien: null }
  if (mien) throw new Refus(tr('Vous faites déjà partie de « {0} ». Une personne ne peut avoir qu’un projet.', mien.equipe.nom))
}

const LISEZ = (nom: string) => tr('# {0}\n\nCoffre de Claude Collab MCP : tâches, discussion et documents de l\'équipe, en texte simple.\nVous pouvez l\'ouvrir avec Obsidian. Ce que vous ajoutez dans `documents/` est partagé avec l\'équipe.\nN\'y mettez ni mot de passe, ni clé.\n', nom)
const IGNORES = '.obsidian/\n.trash/\n.DS_Store\nThumbs.db\ndesktop.ini\n.env\n.env.*\n*.pem\n*.key\n~$*\n*.tmp\n'

async function publierCoffre(nom: string) {
  const d = await gh<Depot>('user/repos', 'POST', { name: `claude-collab-${nomDeFichier(nom) || 'projet'}`, private: true, has_issues: false, has_wiki: false, has_projects: false, description: tr('Coffre privé de Claude Collab MCP') })
    .catch((e) => { throw e instanceof ErreurGitHub && e.status === 422 ? new Refus(tr('Vous avez déjà un dépôt GitHub de ce nom. Choisissez un autre nom de projet.')) : e })
  const dossier = dossierCoffre()
  if ((await git(dossier, ['remote', 'add', 'origin', adresseGit(d.full_name)])).code) await gitOk(dossier, ['remote', 'set-url', 'origin', adresseGit(d.full_name)])
  await gitOk(dossier, ['push', '--quiet', 'origin', 'HEAD:refs/heads/main'])
  await gh(`repos/${d.full_name}/topics`, 'PUT', { names: [SUJET] })
  return d.full_name
}

/** `code` : dépôt existant, « nouveau » pour en créer un, ou null. */
export async function creerProjet(moi: Personne, o: { nom: string; code: string | null; seul: boolean }) {
  await exigerLibre(moi)
  let code = o.code, branche = 'main'
  if (code === 'nouveau') {
    code = (await gh<Depot>('user/repos', 'POST', { name: nomDeFichier(o.nom) || 'projet', private: true, auto_init: true })
      .catch((e) => { throw e instanceof ErreurGitHub && e.status === 422 ? new Refus(tr('Un dépôt GitHub porte déjà ce nom. Choisissez-le dans la liste, ou changez le nom du projet.')) : e })).full_name
  }
  if (code) {
    if (!estDepot(code)) throw new Refus(tr('Choisissez un dépôt de la liste.'))
    branche = (await gh<Depot>(`repos/${code}`)).default_branch
  }
  await verrou(async () => {
    const d = dossierCoffre()
    await exigerLibre(moi, false)
    try {
      await mkdir(join(d, 'documents'), { recursive: true })
      await gitOk(null, ['init', '--quiet', '--initial-branch=main', d])
      const equipe = Equipe.parse({ version: 1, nom: o.nom, code, branche, createur: moi.id, membres: [moi] })
      await Promise.all([['equipe.json', enJson(equipe)], ['LISEZ-MOI.md', LISEZ(o.nom)], ['.gitignore', IGNORES],
        [tr('documents/Règles du projet.md'), tr('# Règles du projet\n\nÀ compléter : ce que fait le projet, pour qui, et ce que chaque Claude doit respecter.\n')]]
        .map(([f, t]) => writeFile(join(/*turbopackIgnore: true*/ d, f), t)))
      await proteger(d)
      await gitOk(d, ['add', '-A'])
      await enregistrer(d, moi, 'Crée le projet')
      const depot = o.seul ? null : await publierCoffre(o.nom)
      changerReglages({ moi, projet: { depot, fixe: { code, branche, createur: moi.id } } })
    } catch (e) {
      await rm(d, { recursive: true, force: true }) // dossier créé à l'instant, jamais utilisé
      throw e
    } finally { oublier() }
  })
}

/** Ouvre un projet sur cet ordinateur. Le rejoindre compte pour une des dix places. */
export async function rejoindre(moi: Personne, depot: string, invitation?: number) {
  if (!estDepot(depot)) throw new Refus(tr('Projet inconnu.'))
  if (lireReglages().projet || existsSync(dossierCoffre())) await exigerLibre(moi, false)
  const attend = enPause(moi)
  if (attend && attend.projet.depot?.toLowerCase() !== depot.toLowerCase()) throw new Refus(tr('Vous faites déjà partie de « {0} ». Une personne ne peut avoir qu’un projet.', attend.nom))
  if (attend) return reprendre(moi)
  const { mien, accessibles, invitations } = await mesProjets(moi)
  if (mien && mien.depot.toLowerCase() !== depot.toLowerCase()) throw new Refus(tr('Vous faites déjà partie de « {0} ». Une personne ne peut avoir qu’un projet.', mien.equipe.nom))
  const pareil = (x: { depot: string }) => x.depot.toLowerCase() === depot.toLowerCase()
  if (invitation ? !invitations.some((i) => i.id === invitation && pareil(i)) : !(mien || accessibles.some(pareil))) throw new Refus(tr('Ce projet ne vous est pas ouvert. Demandez une invitation.'))
  if (invitation) await gh(`user/repository_invitations/${invitation}`, 'PATCH')
  const { owner } = await gh<Depot>(`repos/${depot}`)
  await verrou(async () => {
    const d = dossierCoffre()
    let equipe: Equipe
    try {
      // Les protections sont posées avant que le moindre fichier reçu soit écrit.
      await gitOk(null, ['clone', '--quiet', '--no-tags', '--no-checkout', '--branch', 'main', adresseGit(depot), d])
      await proteger(d)
      await gitOk(d, ['reset', '--quiet', '--hard', 'HEAD'])
      equipe = await lireEquipe()
      if (equipe.createur !== owner.id) throw new Refus(tr('La fiche de ce projet ne correspond pas à la personne qui possède son dépôt. Prévenez-la avant de le rejoindre.'))
    } catch (e) { await rm(d, { recursive: true, force: true }); throw e }
    changerReglages({ moi, projet: { depot, fixe: { code: equipe.code, branche: equipe.branche, createur: equipe.createur } } })
    oublier()
  })
  try {
    const code = await ecrire('Rejoint le projet', (c) => {
      const e = c.equipe
      if (e.ferme) throw new Refus(tr('Ce projet est fermé.'))
      if (e.membres.some((p) => p.id === moi.id)) return { valeur: e.code, fichiers: { 'equipe.json': enJson({ ...e, membres: e.membres.map((p) => (p.id === moi.id ? moi : p)) }) } }
      if (e.membres.length >= MAX_MEMBRES) throw new Refus(tr('Ce projet a déjà ses {0} Claude.', MAX_MEMBRES))
      return { valeur: e.code, fichiers: { 'equipe.json': enJson({ ...e, membres: [...e.membres, moi] }) } }
    })
    // L'accès au code arrive par une seconde invitation, pour le même projet.
    const i = code && (await ghListe<Invitation>('user/repository_invitations').catch(() => [])).find((x) => x.repository.full_name.toLowerCase() === code.toLowerCase())
    if (i) await gh(`user/repository_invitations/${i.id}`, 'PATCH').catch(() => {})
  } catch (e) {
    await verrou(async () => { changerReglages({ projet: undefined }); await rm(dossierCoffre(), { recursive: true, force: true }); oublier() })
    throw e
  }
}

const enAttente = (depot: string) => ghListe<{ id: number; invitee: { login: string } | null }>(`repos/${depot}/invitations`)
export async function lireInvitations() {
  const depot = lireReglages().projet?.depot
  // Seule la personne propriétaire du dépôt peut les voir.
  return depot ? (await enAttente(depot).catch(() => [])).flatMap((i) => (i.invitee ? [{ id: i.id, login: i.invitee.login }] : [])) : []
}
/** Comptes qui peuvent lire et modifier le projet sur GitHub sans apparaître dans l'équipe. */
export async function lireInconnus(equipe: Equipe): Promise<Personne[]> {
  const depot = lireReglages().projet?.depot
  return depot ? (await ghListe<Personne>(`repos/${depot}/collaborators`).catch(() => [])).filter((p) => p.id !== equipe.createur && !equipe.membres.some((m) => m.id === p.id)).map(({ id, login }) => ({ id, login })) : []
}
export async function inviter(moi: Personne, login: string, avecCode: boolean) {
  if (!estLogin(login)) throw new Refus(tr('Écrivez un pseudo GitHub.'))
  await synchroniser()
  const { equipe } = await lire()
  if (equipe.createur !== moi.id) throw new Refus(tr('Seule la personne qui a créé le projet peut inviter.'))
  if (equipe.membres.some((p) => p.login.toLowerCase() === login.toLowerCase())) throw new Refus(tr('{0} fait déjà partie du projet.', login))
  let depot = lireReglages().projet?.depot ?? null
  if (!depot) {
    depot = await verrou(() => publierCoffre(equipe.nom))
    changerReglages({ projet: { ...lireReglages().projet, depot } })
  }
  if (equipe.membres.length + (await enAttente(depot)).length >= MAX_MEMBRES) throw new Refus(tr('Un projet compte {0} Claude au plus, invitations comprises.', MAX_MEMBRES))
  const envoyer = (d: string) => gh(`repos/${d}/collaborators/${login}`, 'PUT', { permission: 'push' })
    .catch((e) => { throw e instanceof ErreurGitHub && e.status === 404 ? new Refus(tr('Aucun compte GitHub ne porte ce pseudo.')) : e })
  await envoyer(depot)
  if (!avecCode || !equipe.code) return
  const { code } = equipe
  await envoyer(code).catch(() => { throw new Refus(tr('{0} est invité au projet, mais pas au code : ajoutez cette personne sur GitHub, dans {1}.', login, code)) })
}
export async function annulerInvitation(moi: Personne, id: number) {
  const depot = lireReglages().projet?.depot
  if (!depot || (await lire()).equipe.createur !== moi.id) throw new Refus(tr('Seule la personne qui a créé le projet peut annuler une invitation.'))
  await gh(`repos/${depot}/invitations/${id}`, 'DELETE')
}
export async function retirer(moi: Personne, id: number) {
  const depot = lireReglages().projet?.depot, { equipe } = await lire()
  if (equipe.createur !== moi.id || id === moi.id) throw new Refus(tr('Seule la personne qui a créé le projet peut retirer quelqu’un.'))
  // Le pseudo vient de GitHub : celui de la fiche du projet a pu être changé par un membre.
  const login = depot ? (await gh<Personne>(`user/${id}`)).login : ''
  if (depot && !estLogin(login)) throw new Refus(tr('Compte GitHub non reconnu.'))
  if (depot) await gh(`repos/${depot}/collaborators/${login}`, 'DELETE')
  await ecrire('Retire une personne', (c) => ({ valeur: null, fichiers: { 'equipe.json': enJson({ ...c.equipe, membres: c.equipe.membres.filter((x) => x.id !== id) }) } }))
  if (!depot) return
  return equipe.code ? tr('{0} n’a plus accès au projet. Son accès au code se retire sur GitHub, dans {1}.', login, equipe.code) : tr('{0} n’a plus accès au projet.', login)
}

const horodate = () => new Date().toISOString().replace(/\D/g, '').slice(0, 14)
const disparu = (depot: string) => gh(`repos/${depot}`).then(() => false, (e) => { if (e instanceof ErreurGitHub && e.status === 404) return true; throw e })

/** Quitte le projet, ou le ferme pour tout le monde si on l'a créé. Rien n'est effacé : ni le dossier, ni GitHub. */
export async function quitter(moi: Personne) {
  const nom = await ecrire('Quitte le projet', (c) => {
    const e = c.equipe
    return { valeur: e.nom, fichiers: { 'equipe.json': enJson(e.createur === moi.id ? { ...e, ferme: true } : { ...e, membres: e.membres.filter((p) => p.id !== moi.id) }) } }
  }).catch(async (e) => {
    // Le projet a été supprimé, ou l'accès retiré : on peut quand même en sortir.
    const depot = lireReglages().projet?.depot
    if (depot && await disparu(depot).catch(() => false)) return (await lire()).equipe.nom
    throw e
  })
  return verrou(async () => {
    const garde = join(base(), `ancien-${nomDeFichier(nom) || 'projet'}-${horodate()}`)
    await rename(dossierCoffre(), garde)
    changerReglages({ projet: undefined })
    oublier()
    return garde
  })
}

/** Ferme le projet sur cet ordinateur seulement. La personne reste dans l'équipe et peut le rouvrir. */
export async function deconnecter(moi: Personne) {
  const { equipe } = await lire()
  await verrou(async () => {
    const { projet } = lireReglages(), dossier = `pause-${nomDeFichier(equipe.nom) || 'projet'}-${horodate()}`
    if (!projet) throw new Refus(tr('Rechargez la page.'))
    await rename(dossierCoffre(), join(base(), dossier))
    changerReglages({ projet: undefined, pause: { moi, nom: equipe.nom, dossier, projet } })
    oublier()
  })
}
export async function reprendre(moi: Personne) {
  await verrou(async () => {
    const p = enPause(moi)
    if (!p || lireReglages().projet || existsSync(dossierCoffre())) throw new Refus(tr('Rechargez la page.'))
    await rename(join(base(), basename(p.dossier)), dossierCoffre())
    changerReglages({ moi, projet: p.projet, pause: undefined })
    oublier()
  })
}

export const COMMANDE_DROIT = 'gh auth refresh -h github.com -s delete_repo'
/** Un dépôt n'est supprimé que s'il appartient à la personne et porte encore le même nom. `false` : il n'existe déjà plus. */
async function verifierSuppression(moi: Personne, depot: string, coffre: boolean) {
  const d = await gh<Depot>(`repos/${depot}`).catch((e) => { if (e instanceof ErreurGitHub && e.status === 404) return null; throw e })
  if (!d) return false
  if (d.owner.id !== moi.id || d.full_name.toLowerCase() !== depot.toLowerCase() || (coffre && !d.topics?.includes(SUJET))) throw new Refus(tr('Le dépôt {0} ne vous appartient pas ou a changé. Supprimez-le sur GitHub.', depot))
  return true
}
/** Efface le projet pour de bon : son dossier, son dépôt privé et, sur demande, le dépôt du code. */
export async function supprimer(moi: Personne, o: { nom: string; code: string | null }) {
  const { equipe } = await lire(), { projet } = lireReglages(), depot = projet?.depot ?? null, code = projet?.fixe ? projet.fixe.code : equipe.code
  if (!projet || (projet.fixe?.createur ?? equipe.createur) !== moi.id) throw new Refus(tr('Seule la personne qui a créé le projet peut le supprimer.'))
  if (o.nom !== equipe.nom) throw new Refus(tr('Écrivez exactement le nom du projet : {0}', equipe.nom))
  if (o.code !== null && (!code || o.code.toLowerCase() !== code.toLowerCase())) throw new Refus(tr('Écrivez exactement le nom du dépôt : {0}', code ?? ''))
  // Tout est vérifié avant de supprimer quoi que ce soit.
  const aSupprimer: string[] = []
  if (o.code !== null && await verifierSuppression(moi, code!, false)) aSupprimer.push(code!)
  if (depot && await verifierSuppression(moi, depot, true)) aSupprimer.push(depot)
  if (aSupprimer.length) {
    const droits = await droitsGitHub()
    if (droits && !droits.includes('delete_repo')) throw new Refus(tr('GitHub demande une autorisation de plus. Lancez cette commande dans un terminal, puis réessayez : {0}', COMMANDE_DROIT))
  }
  for (const d of aSupprimer) await gh(`repos/${d}`, 'DELETE').catch((e) => { throw e instanceof ErreurGitHub && e.status === 403 ? new Refus(tr('GitHub refuse de supprimer {0}. Lancez cette commande dans un terminal, puis réessayez : {1}', d, COMMANDE_DROIT)) : e })
  await verrou(async () => {
    changerReglages({ projet: undefined })
    oublier()
    await rm(dossierCoffre(), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  })
}

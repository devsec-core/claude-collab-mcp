import { existsSync } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { adresseGit, ErreurGitHub, gh, ghListe, git, gitOk, HorsLigne, OutilAbsent } from './commandes.ts'
import { ecrire, enregistrer, lire, lireEquipe, oublier, Refus, synchroniser, verrou } from './coffre.ts'
import { estDepot, estLogin, MAX_MEMBRES, SUJET, type Personne } from './config.ts'
import { Equipe, nomDeFichier } from './format.ts'
import { base, changerReglages, dossierCoffre, lireReglages } from './reglages.ts'

const enJson = (e: Equipe) => `${JSON.stringify(e, null, 2)}\n`
type Depot = { full_name: string; topics?: string[]; default_branch: string; archived: boolean; permissions?: { push?: boolean; admin?: boolean } }
type Invitation = { id: number; repository: { full_name: string }; inviter: { login: string } | null }

const g = globalThis as { __moi?: { t: number; p: Personne } }
/** Le compte GitHub connecté sur l'ordinateur. Sans réseau, celui de la dernière fois. */
export async function quiSuisJe(): Promise<Personne> {
  if (g.__moi && Date.now() - g.__moi.t < 600_000) return g.__moi.p
  const garde = lireReglages().moi
  try {
    const u = await gh<{ login: string; id: number }>('user')
    const p = { login: u.login, id: u.id }
    if (!estLogin(p.login) || !Number.isInteger(p.id)) throw new Refus('Compte GitHub non reconnu.')
    if (lireReglages().projet && garde && garde.id !== p.id) throw new Refus(`Ce projet appartient au compte ${garde.login}. GitHub est connecté avec ${p.login}.`)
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
    erreur: compte instanceof Refus ? compte.message : compte instanceof HorsLigne ? 'GitHub est injoignable.' : null,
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

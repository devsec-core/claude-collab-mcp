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

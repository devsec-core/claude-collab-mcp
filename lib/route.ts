import 'server-only'
import { NextResponse } from 'next/server'
import { memeOrigine } from './acces.ts'
import { expliquerErreur } from './erreurs.ts'
import type { Personne } from './config.ts'
import { quiSuisJe } from './projet.ts'
import { lireReglages } from './reglages.ts'
import { navigateurAutorise } from './session.ts'
import { tr } from './langue.ts'

/** Protège une route : navigateur autorisé, même origine pour les écritures, erreurs lisibles. */
export function route(traiter: (moi: Personne, req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    if (!await navigateurAutorise() || !lireReglages().projet) return NextResponse.json({ erreur: tr('Accès refusé.') }, { status: 401 })
    if (req.method !== 'GET' && !memeOrigine(req.headers.get('origin'), req.headers.get('host'))) return NextResponse.json({ erreur: tr('Origine refusée.') }, { status: 403 })
    try {
      return NextResponse.json(await traiter(await quiSuisJe(), req), { headers: { 'Cache-Control': 'no-store' } })
    } catch (e) {
      return NextResponse.json({ erreur: expliquerErreur(e) }, { status: 502 })
    }
  }
}

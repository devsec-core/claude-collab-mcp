import { notFound } from 'next/navigation'
import { lire } from '../../lib/coffre.ts'

export async function ouvrirDocument(params: Promise<{ nom: string }>) {
  let nom = (await params).nom
  try { nom = decodeURIComponent(nom) } catch { notFound() }
  return (await lire()).documents.find((d) => d.nom === nom) ?? notFound()
}

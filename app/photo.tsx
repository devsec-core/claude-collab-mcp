/** Photo du compte GitHub de la personne. Le nom est toujours écrit à côté. */
export function Photo({ id, taille = 24 }: { id: number; taille?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="photo" src={`https://avatars.githubusercontent.com/u/${id}?s=${taille * 2}`} width={taille} height={taille} alt="" />
}

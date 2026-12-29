import { blocs, morceaux } from '../lib/texte.ts'

const Ligne = ({ t }: { t: string }) => morceaux(t).map((m, i) => (m.genre === 'gras' ? <strong key={i}>{m.texte}</strong> : m.genre === 'code' ? <code key={i}>{m.texte}</code> : m.texte))

export function Texte({ source }: { source: string }) {
  return (
    <div className="document">
      {blocs(source).map((b, i) => {
        if (b.genre === 'titre') return b.niveau === 2 ? <h2 key={i}><Ligne t={b.texte} /></h2> : <h3 key={i}><Ligne t={b.texte} /></h3>
        if (b.genre === 'code') return <pre key={i}>{b.texte}</pre>
        if (b.genre === 'texte') return <p key={i}><Ligne t={b.texte} /></p>
        const l = b.lignes.map((x, k) => <li key={k}><Ligne t={x} /></li>)
        return b.ordre ? <ol key={i}>{l}</ol> : <ul key={i}>{l}</ul>
      })}
    </div>
  )
}

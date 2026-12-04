import { Link, useLocation } from 'react-router'

const SCHEDE = [
  { a: '/magazzino', etichetta: 'Articoli' },
  { a: '/magazzino/attrezzature', etichetta: 'Attrezzature' },
  { a: '/magazzino/fornitori', etichetta: 'Fornitori' },
]

/** Quale parte è aperta: attrezzature e fornitori dal loro indirizzo, tutto il resto è articoli. */
function parteAttiva(percorso: string): string {
  if (percorso.startsWith('/magazzino/attrezzature')) return '/magazzino/attrezzature'
  if (percorso.startsWith('/magazzino/fornitori')) return '/magazzino/fornitori'
  return '/magazzino'
}

/** Le tre parti del magazzino: articoli, attrezzature, fornitori. */
export function SchedeMagazzino() {
  const attiva = parteAttiva(useLocation().pathname)
  return (
    <nav className="schede-filtro schede-magazzino" aria-label="Parti del magazzino">
      {SCHEDE.map((s) => (
        <Link
          key={s.a}
          to={s.a}
          aria-current={s.a === attiva ? 'page' : undefined}
          className={s.a === attiva ? 'schede-filtro__voce schede-filtro__voce--attiva' : 'schede-filtro__voce'}
        >
          {s.etichetta}
        </Link>
      ))}
    </nav>
  )
}

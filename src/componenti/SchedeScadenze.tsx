import { Link, useLocation } from 'react-router'

const SCHEDE = [
  { a: '/scadenze', etichetta: 'Scadenze' },
  { a: '/scadenze/mezzi', etichetta: 'Mezzi' },
  { a: '/scadenze/tipi', etichetta: 'Tipi' },
]

/** Le parti di Scadenze: l'elenco delle scadenze, i mezzi con le loro e i tipi di scadenza. */
export function SchedeScadenze() {
  const { pathname } = useLocation()
  const attiva = SCHEDE.slice(1).find((s) => pathname.startsWith(s.a))?.a ?? '/scadenze'
  return (
    <nav className="schede-filtro schede-sezione" aria-label="Parti di scadenze">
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

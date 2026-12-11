import { Link, useLocation } from 'react-router'

const SCHEDE = [
  { a: '/scadenze', etichetta: 'Scadenze' },
  { a: '/scadenze/furgoni', etichetta: 'Furgoni' },
]

/** Le parti di Scadenze: l'elenco delle scadenze e i furgoni con le loro. */
export function SchedeScadenze() {
  const { pathname } = useLocation()
  const attiva = pathname.startsWith('/scadenze/furgoni') ? '/scadenze/furgoni' : '/scadenze'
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

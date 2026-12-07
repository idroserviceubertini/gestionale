import { Link, useLocation } from 'react-router'

const SCHEDE = [
  { a: '/personale', etichetta: 'Personale' },
  { a: '/personale/ore', etichetta: 'Ore' },
]

/** Le due parti di Ore e personale: l'anagrafica delle persone e le ore, con quelle d'ufficio e il riepilogo dell'anno. */
export function SchedePersonale() {
  const { pathname } = useLocation()
  const attiva = pathname.startsWith('/personale/ore') ? '/personale/ore' : '/personale'
  return (
    <nav className="schede-filtro schede-sezione" aria-label="Parti di ore e personale">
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

import { Link, useLocation } from 'react-router'

const SCHEDE = [
  { a: '/da-fatturare', etichetta: 'Da fatturare' },
  { a: '/da-fatturare/fatture', etichetta: 'Fatture e incassi' },
]

/** Le parti di Da fatturare: i lavori con qualcosa da fatturare e il registro delle fatture emesse con gli incassi. */
export function SchedeFatturare() {
  const { pathname } = useLocation()
  const attiva = pathname.startsWith('/da-fatturare/fatture') ? '/da-fatturare/fatture' : '/da-fatturare'
  return (
    <nav className="schede-filtro schede-sezione" aria-label="Parti di da fatturare">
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

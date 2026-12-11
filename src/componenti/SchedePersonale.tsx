import { Link, useLocation } from 'react-router'

const SCHEDE = [
  { a: '/personale', etichetta: 'Personale' },
  { a: '/personale/ore', etichetta: 'Ore' },
  { a: '/personale/assenze', etichetta: 'Assenze' },
  { a: '/personale/corsi', etichetta: 'Corsi e visite' },
  { a: '/personale/mese', etichetta: 'Mese per le paghe' },
]

/**
 * Le parti di Ore e personale: l'anagrafica delle persone, le ore (con quelle d'ufficio e il riepilogo dell'anno),
 * le assenze (ferie, permessi, malattia…), corsi e visite con le scadenze e il mese per le buste paga, con l'Excel per Martina.
 */
export function SchedePersonale() {
  const { pathname } = useLocation()
  const attiva = SCHEDE.slice(1).find((s) => pathname.startsWith(s.a))?.a ?? '/personale'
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

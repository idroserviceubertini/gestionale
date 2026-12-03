import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icona } from './Icona'

interface Props {
  titolo: string
  /** Riga piccola sopra il titolo, per esempio la data. */
  sopra?: string
  /** Pagina della Guida che spiega questa schermata, per esempio "uso/02-schermate". */
  guida?: string
  children?: ReactNode
}

/** Titolo della schermata con le sue azioni e il collegamento alla Guida. */
export function IntestazionePagina({ titolo, sopra, guida, children }: Props) {
  return (
    <header className="intestazione">
      <div className="intestazione__testi">
        {sopra && <p className="intestazione__sopra">{sopra}</p>}
        <h1>{titolo}</h1>
      </div>
      <div className="intestazione__azioni">
        {children}
        {guida && (
          <Link
            to={`/guida/${guida}`}
            className="pulsante pulsante--secondario pulsante--icona"
            title="Guida di questa schermata"
            aria-label="Guida di questa schermata"
          >
            <Icona nome="aiuto" />
          </Link>
        )}
      </div>
    </header>
  )
}

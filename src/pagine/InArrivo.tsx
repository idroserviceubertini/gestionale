import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'

interface SchermataInArrivo {
  titolo: string
  fase: string
  testo: string
}

// Cosa farà ogni schermata e in quale fase arriva (documento mastro, sezione Fasi di sviluppo).
export const SCHERMATE_IN_ARRIVO = {
  scadenze: {
    titolo: 'Scadenze',
    fase: 'Fase 4',
    testo:
      'Manutenzioni dei clienti, controlli F-gas, contratti di manutenzione, furgoni, tarature, garanzie e scadenze del personale, con avvisi via email e calendario Google.',
  },
} satisfies Record<string, SchermataInArrivo>

export type ChiaveSchermata = keyof typeof SCHERMATE_IN_ARRIVO

/** Segnaposto onesto per le schermate non ancora costruite. */
export function InArrivo({ schermata }: { schermata: ChiaveSchermata }) {
  const s: SchermataInArrivo = SCHERMATE_IN_ARRIVO[schermata]
  return (
    <>
      <IntestazionePagina titolo={s.titolo} guida="uso/02-schermate" />
      <section className="scheda scheda--in-arrivo">
        <span className="etichetta etichetta--attesa">{s.fase}</span>
        <h2>Cosa farà questa schermata</h2>
        <p>{s.testo}</p>
        <p className="testo-tenue">
          Il database per questa parte è già pronto. L'ordine di costruzione è nella{' '}
          <Link to="/guida/uso/02-schermate">Guida</Link>.
        </p>
      </section>
    </>
  )
}

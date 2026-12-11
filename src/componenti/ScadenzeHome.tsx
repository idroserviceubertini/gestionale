import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formattaData } from '../lib/formato'
import { caricaScadenze, daGuardare, infoSituazione, oggiInTesto, quandoScade, situazione, type ScadenzaCompleta } from '../lib/scadenze'

const MASSIMO = 5

/** Riquadro della Home: scadenze scadute o dentro il preavviso, dalla più vicina. */
export function ScadenzeHome() {
  const [scadenze, setScadenze] = useState<ScadenzaCompleta[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)

  useEffect(() => {
    caricaScadenze().then(
      (s) => setScadenze(daGuardare(s)),
      (e: Error) => setErrore(e.message),
    )
  }, [])

  const oggi = oggiInTesto()
  return (
    <section className="scheda">
      <h2>Scadenze da guardare</h2>
      {errore && <p className="testo-tenue">Impossibile leggere le scadenze: {errore}</p>}
      {!scadenze && !errore && <p className="testo-tenue">Lettura in corso</p>}
      {scadenze && scadenze.length === 0 && <p>Niente di scaduto o in arrivo.</p>}
      {scadenze && scadenze.length > 0 && (
        <ul className="elenco-semplice">
          {scadenze.slice(0, MASSIMO).map((s) => {
            const info = infoSituazione(situazione(s, oggi))
            return (
              <li key={s.id}>
                <span className={info.classe}>{info.etichetta}</span>{' '}
                <Link to={`/scadenze/${s.id}`}>{s.titolo}</Link>{' '}
                <span className="testo-tenue">
                  {formattaData(s.data_scadenza)}, {quandoScade(s, oggi)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <Link to="/scadenze" className="collegamento-forte">
        {scadenze && scadenze.length > MASSIMO ? `Tutte le ${scadenze.length} da guardare` : 'Scadenze'}
      </Link>
    </section>
  )
}

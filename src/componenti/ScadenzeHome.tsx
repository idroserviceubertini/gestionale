import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formattaData } from '../lib/formato'
import { infoSituazione, oggiInTesto, quandoScade, situazione } from '../lib/scadenze'
import { useImpostazioni } from '../lib/useImpostazioni'
import { useTipiScadenza } from '../lib/useTipiScadenza'
import { caricaVoci, vociDaGuardare, type VoceScadenza } from '../lib/vociScadenza'

const MASSIMO = 5

/** Riquadro della Home: scadenze (anche del personale) scadute o dentro il preavviso, dalla più vicina. */
export function ScadenzeHome() {
  const [scadenze, setScadenze] = useState<VoceScadenza[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const tipi = useTipiScadenza()
  const impostazioni = useImpostazioni()
  const preavviso = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.giorni_preavviso_predefiniti : null

  useEffect(() => {
    if (!tipi || preavviso === null) return
    caricaVoci(tipi, preavviso).then(
      (s) => setScadenze(vociDaGuardare(s)),
      (e: Error) => setErrore(e.message),
    )
  }, [tipi, preavviso])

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
              <li key={s.chiave}>
                <span className={info.classe}>{info.etichetta}</span> <Link to={s.indirizzo}>{s.titolo}</Link>{' '}
                <span className="testo-tenue">
                  {s.collegamento && `${s.collegamento}, `}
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

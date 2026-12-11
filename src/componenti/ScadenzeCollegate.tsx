import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { formattaData } from '../lib/formato'
import {
  caricaScadenze,
  infoSituazione,
  nomeTipo,
  oggiInTesto,
  quandoScade,
  situazione,
  type FiltroCollegamento,
  type ScadenzaCompleta,
} from '../lib/scadenze'
import { useTipiScadenza } from '../lib/useTipiScadenza'
import { Caricamento } from './SchermataSemplice'

interface Props {
  /** A cosa sono collegate: un cliente, un lavoro, un mezzo o un'attrezzatura. */
  filtro: FiltroCollegamento
  /** Parametri per "Aggiungi una scadenza", per esempio "cliente=…". */
  nuova: string
  /** Titolo della sezione. */
  titolo?: string
}

/** Le scadenze aperte di un cliente, un lavoro, un mezzo o un'attrezzatura, con le ultime fatte e il pulsante per aggiungerne. */
export function ScadenzeCollegate({ filtro, nuova, titolo = 'Scadenze' }: Props) {
  const [scadenze, setScadenze] = useState<ScadenzaCompleta[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [tutteLeFatte, setTutteLeFatte] = useState(false)
  const tipi = useTipiScadenza()
  const chiave = JSON.stringify(filtro)

  useEffect(() => {
    let attivo = true
    caricaScadenze(filtro).then(
      (s) => attivo && setScadenze(s),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [chiave])

  const oggi = oggiInTesto()
  const aperte = scadenze?.filter((s) => !s.fatta) ?? []
  const fatte = (scadenze?.filter((s) => s.fatta) ?? []).reverse()
  const fatteVisibili = tutteLeFatte ? fatte : fatte.slice(0, 3)

  return (
    <section className="scheda">
      <div className="riepilogo">
        <h2>{titolo}</h2>
        <Link to={`/scadenze/nuova?${nuova}`} className="pulsante pulsante--secondario">
          Aggiungi una scadenza
        </Link>
      </div>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere le scadenze: {errore}
        </p>
      )}
      {!scadenze && !errore && <Caricamento />}
      {scadenze && scadenze.length === 0 && <p className="testo-tenue">Nessuna scadenza.</p>}
      {(aperte.length > 0 || fatteVisibili.length > 0) && (
        <ul className="elenco-semplice">
          {[...aperte, ...fatteVisibili].map((s) => {
            const info = infoSituazione(situazione(s, oggi))
            return (
              <li key={s.id}>
                <span className={info.classe}>{info.etichetta}</span>{' '}
                <Link to={`/scadenze/${s.id}`} className="forte">
                  {s.titolo}
                </Link>{' '}
                <span className="testo-tenue">
                  {nomeTipo(tipi, s.tipo)}, {formattaData(s.data_scadenza)}, {quandoScade(s, oggi)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {fatte.length > 3 && (
        <button type="button" className="pulsante pulsante--secondario" onClick={() => setTutteLeFatte((v) => !v)}>
          {tutteLeFatte ? 'Mostra solo le ultime fatte' : `Mostra tutte le fatte (${fatte.length})`}
        </button>
      )}
    </section>
  )
}

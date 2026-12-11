import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { PannelloFoto } from '../componenti/PannelloFoto'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { numeroInTesto } from '../lib/articoli'
import { caricaBollaCaricata, type SchedaBollaCaricata } from '../lib/bolleCaricate'
import { formattaData, formattaDataOra, formattaEuro } from '../lib/formato'

/** Una bolla caricata, in sola lettura: da dove viene, dove è andata, le righe e i rapportini che la citano. */
export function BollaCaricataScheda() {
  const { id = '' } = useParams()
  const [scheda, setScheda] = useState<SchedaBollaCaricata | null | undefined>(undefined)
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let attivo = true
    caricaBollaCaricata(id).then(
      (s) => attivo && setScheda(s),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [id])

  const briciole = (
    <p className="briciole">
      <Link to="/magazzino/bolle-caricate">Bolle caricate</Link>
    </p>
  )

  if (scheda === undefined && !errore) return <Caricamento />
  if (!scheda) {
    return (
      <>
        {briciole}
        <IntestazionePagina titolo="Bolla" guida="uso/06-magazzino" />
        <p className="messaggio messaggio--errore" role="alert">
          {errore ? `Impossibile leggere la bolla: ${errore}` : 'Bolla non trovata.'}
        </p>
      </>
    )
  }

  const { bolla, righe, usi, foto } = scheda
  const daAbbinare = righe.filter((r) => r.daAbbinare).length

  return (
    <>
      {briciole}
      <IntestazionePagina titolo={`Bolla n. ${bolla.numero}`} sopra={bolla.fornitore?.denominazione} guida="uso/06-magazzino" />
      <SchedeMagazzino />

      <div className={foto.length > 0 ? 'con-foto' : undefined}>
        {foto.length > 0 && <PannelloFoto indirizzi={foto} di="della bolla" />}
        <div className={foto.length > 0 ? 'con-foto__modulo' : undefined}>
          <section className="scheda">
            <h2>Dati della bolla</h2>
            <p>
              Fornitore:{' '}
              {bolla.fornitore ? <Link to={`/magazzino/fornitori/${bolla.fornitore.id}`}>{bolla.fornitore.denominazione}</Link> : 'non indicato'}
            </p>
            <p>
              Numero <strong>{bolla.numero}</strong> del <strong>{formattaData(bolla.data)}</strong> (la data scritta sulla bolla)
            </p>
            <p>
              Consegnata:{' '}
              {bolla.destinazione === 'lavoro' ? (
                <>
                  in cantiere
                  {bolla.lavoro && (
                    <>
                      , lavoro{' '}
                      <Link to={`/lavori/${bolla.lavoro.id}`}>{[bolla.lavoro.codice, bolla.lavoro.titolo].filter(Boolean).join(' ')}</Link>
                    </>
                  )}
                  . Il materiale va sul lavoro quando un rapportino dice che viene da questa bolla.
                </>
              ) : (
                'in magazzino.'
              )}
            </p>
            <p>
              Caricata nell'app il {formattaDataOra(bolla.creatoIl)}, {bolla.bollaFoto ? 'dalle foto' : 'dal foglio Carichi'}.
              {bolla.bollaFoto && (
                <>
                  {' '}
                  <Link to={`/magazzino/bolle/${bolla.bollaFoto}`}>Rivedi la lettura delle foto</Link>
                </>
              )}
            </p>
            {bolla.note && <p>Note: {bolla.note}</p>}
          </section>

          <section className="scheda">
            <h2>Righe</h2>
            {righe.length === 0 ? (
              <p className="testo-tenue">Nessuna riga.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--compatta">
                  <thead>
                    <tr>
                      <th>Articolo</th>
                      <th>Scritto sulla bolla</th>
                      <th className="numero">Quantità</th>
                      <th className="numero">Costo unitario</th>
                    </tr>
                  </thead>
                  <tbody>
                    {righe.map((r) => (
                      <tr key={r.id}>
                        <td>
                          {r.articolo ? (
                            <Link to={`/magazzino/articoli/${r.articolo.id}`}>{r.articolo.descrizione}</Link>
                          ) : r.daAbbinare ? (
                            <Link to="/magazzino/da-abbinare" className="etichetta etichetta--attesa">
                              Da abbinare
                            </Link>
                          ) : (
                            <span className="testo-tenue">Nessun articolo</span>
                          )}
                        </td>
                        <td>{r.descrizione}</td>
                        <td className="numero non-a-capo">{numeroInTesto(r.quantita, 0, 3)}</td>
                        <td className="numero non-a-capo">{r.costoUnitario === null ? '' : formattaEuro(r.costoUnitario)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {daAbbinare > 0 && (
              <p className="testo-tenue">
                {daAbbinare === 1 ? '1 riga non è ancora entrata' : `${daAbbinare} righe non sono ancora entrate`} in giacenza: l'app non ha
                riconosciuto l'articolo. Abbinale in <Link to="/magazzino/da-abbinare">Da abbinare</Link>.
              </p>
            )}
          </section>

          {bolla.destinazione === 'lavoro' && (
            <section className="scheda">
              <h2>Rapportini che usano questa bolla</h2>
              {usi.length === 0 ? (
                <p className="testo-tenue">Nessun rapportino verificato cita ancora questa bolla.</p>
              ) : (
                <ul>
                  {usi.map((u, i) => (
                    <li key={`${u.rapportinoId}-${i}`}>
                      <Link to={`/rapportini/${u.rapportinoId}`}>Rapportino n. {u.rapportinoNumero}</Link>
                      {u.data && ` del ${formattaData(u.data)}`}: {u.articolo} × {numeroInTesto(u.quantita, 0, 3)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  )
}

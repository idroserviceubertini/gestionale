import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { numeroInTesto } from '../lib/articoli'
import {
  caricaBolleDelLavoro,
  caricaBolleScritteDaCollegare,
  SENZA_NUMERO,
  testoBolla,
  type BollaDaCollegare,
  type BollaDelLavoro,
} from '../lib/bolleCantiere'
import { formattaData } from '../lib/formato'
import { Caricamento } from './SchermataSemplice'

/** Quanto di ogni riga della bolla è già sui rapportini (per articolo). */
function usatoPerArticolo(b: BollaDelLavoro, articoloId: string | null): number {
  if (!articoloId) return 0
  return b.usi.filter((u) => u.articoloId === articoloId).reduce((s, u) => s + u.quantita, 0)
}

/**
 * Bolle consegnate nel cantiere del lavoro e bolle scritte sui rapportini ma non ancora collegate. Il materiale delle
 * bolle va al lavoro con le righe dei rapportini che le citano ("vedi bolla"), non da solo.
 */
export function BolleCantiere({ lavoroId }: { lavoroId: string }) {
  const [bolle, setBolle] = useState<BollaDelLavoro[] | null>(null)
  const [scritte, setScritte] = useState<BollaDaCollegare[]>([])
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let attivo = true
    Promise.all([caricaBolleDelLavoro(lavoroId), caricaBolleScritteDaCollegare(lavoroId)]).then(
      ([b, s]) => {
        if (!attivo) return
        setBolle(b)
        setScritte(s)
      },
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [lavoroId])

  if (errore) {
    return (
      <section className="scheda">
        <h2>Bolle consegnate in cantiere</h2>
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere le bolle del cantiere: {errore}
        </p>
      </section>
    )
  }
  if (!bolle) {
    return (
      <section className="scheda">
        <h2>Bolle consegnate in cantiere</h2>
        <Caricamento />
      </section>
    )
  }
  // Niente bolle e niente da collegare: la sezione non serve.
  if (bolle.length === 0 && scritte.length === 0) return null

  const nonCitate = bolle.filter((b) => b.usi.length === 0).length

  return (
    <section className="scheda">
      <h2>Bolle consegnate in cantiere</h2>
      {scritte.length > 0 && (
        <div className="messaggio messaggio--avviso">
          <p>
            {scritte.length === 1 ? 'Un rapportino cita una bolla' : `${scritte.length} rapportini citano una bolla`} non ancora
            collegata: aprilo e collega la bolla con il pulsante Bolla della riga, così il magazzino scala le quantità.
          </p>
          <ul className="elenco-semplice">
            {scritte.map((s) => (
              <li key={`${s.rapportinoId}-${s.scritta}`}>
                <Link to={`/rapportini/${s.rapportinoId}`}>
                  Rapportino n. {s.rapportinoNumero}
                  {s.data ? ` del ${formattaData(s.data)}` : ''}
                </Link>
                : bolla {s.scritta === SENZA_NUMERO ? 'senza numero' : s.scritta}, {s.righe === 1 ? '1 riga' : `${s.righe} righe`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {nonCitate > 0 && (
        <p className="messaggio messaggio--avviso">
          {nonCitate === 1
            ? 'Una bolla consegnata qui non è ancora citata da nessun rapportino'
            : `${nonCitate} bolle consegnate qui non sono ancora citate da nessun rapportino`}
          : il suo materiale resta in magazzino e non va nel conto del lavoro finché un rapportino non dice di averlo usato.
        </p>
      )}
      {bolle.map((b) => {
        const rapportini = [...new Map(b.usi.map((u) => [u.rapportinoId, u])).values()]
        return (
          <details key={b.id} className="anteprima-extra">
            <summary>
              Bolla {testoBolla(b)} del {formattaData(b.data)}: {b.righe.length === 1 ? '1 riga' : `${b.righe.length} righe`}
              {rapportini.length === 0
                ? ', nessun rapportino la cita'
                : `, citata da ${rapportini.length === 1 ? '1 rapportino' : `${rapportini.length} rapportini`}`}
            </summary>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th>Riga della bolla</th>
                    <th className="numero">Arrivati</th>
                    <th className="numero">Sui rapportini</th>
                  </tr>
                </thead>
                <tbody>
                  {b.righe.map((r) => {
                    const usato = usatoPerArticolo(b, r.articoloId)
                    return (
                      <tr key={r.id}>
                        <td>
                          {r.articoloId ? (
                            <>
                              <Link to={`/magazzino/articoli/${r.articoloId}`} className="forte">
                                {r.articolo ?? r.descrizione}
                              </Link>
                              {r.articolo && r.articolo !== r.descrizione && <span className="sotto">Sulla bolla: {r.descrizione}</span>}
                            </>
                          ) : (
                            <>
                              {r.descrizione}
                              <span className="sotto sotto--avviso">Da abbinare a un articolo in Magazzino, Da abbinare</span>
                            </>
                          )}
                        </td>
                        <td className="numero non-a-capo">{numeroInTesto(r.quantita, 0, 3)}</td>
                        <td className="numero non-a-capo">
                          {usato ? numeroInTesto(usato, 0, 3) : ''}
                          {usato > r.quantita && <span className="sotto sotto--avviso">Più di quanto arrivato</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {rapportini.length > 0 && (
              <p className="testo-tenue">
                Rapportini:{' '}
                {rapportini.map((u, i) => (
                  <span key={u.rapportinoId}>
                    {i > 0 && ', '}
                    <Link to={`/rapportini/${u.rapportinoId}`}>
                      n. {u.rapportinoNumero}
                      {u.data ? ` del ${formattaData(u.data)}` : ''}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </details>
        )
      })}
      <p className="testo-tenue">
        Le bolle caricano il magazzino anche quando sono consegnate in cantiere. Il materiale va al lavoro con le righe dei
        rapportini collegate alla bolla ("vedi bolla"): esce dal magazzino e nel conto conta la riga del rapportino.
      </p>
    </section>
  )
}

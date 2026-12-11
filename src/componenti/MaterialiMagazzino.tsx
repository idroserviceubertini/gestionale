import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { numeroInTesto } from '../lib/articoli'
import { formattaData, formattaDataOra, formattaEuro } from '../lib/formato'
import {
  articoliDeiRapportini,
  etichettaOperazione,
  materialiDelLavoro,
  type MaterialiDelLavoro,
} from '../lib/operazioniMagazzino'
import { Caricamento } from './SchermataSemplice'

/**
 * Materiali usciti dal magazzino con il terminale per un lavoro: per articolo uscito, rientrato e netto con il valore, e le
 * operazioni. Entrano nel riepilogo economico insieme ai materiali dei rapportini; un articolo che compare in tutti e due si
 * segnala, perché conterebbe due volte se fosse lo stesso materiale.
 */
export function MaterialiMagazzino({ lavoroId }: { lavoroId: string }) {
  const [dati, setDati] = useState<MaterialiDelLavoro | null>(null)
  const [suiRapportini, setSuiRapportini] = useState<Map<string, string[]>>(new Map())
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let attivo = true
    Promise.all([materialiDelLavoro(lavoroId), articoliDeiRapportini(lavoroId)]).then(
      ([d, r]) => {
        if (!attivo) return
        setDati(d)
        setSuiRapportini(r)
      },
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [lavoroId])

  const vuoto = dati !== null && dati.operazioni.length === 0
  const doppi = (dati?.materiali ?? []).filter((m) => m.netto > 0 && suiRapportini.has(m.articoloId))

  return (
    <section className="scheda">
      <div className="scheda__testa">
        <h2>Materiali dal magazzino</h2>
        {dati && !vuoto && <span className="etichetta">{formattaEuro(dati.valore)}</span>}
      </div>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere i materiali del magazzino: {errore}
        </p>
      )}
      {!errore && !dati && <Caricamento />}
      {vuoto && <p className="testo-tenue">Nessuna uscita dal magazzino con il terminale per questo lavoro.</p>}
      {dati && !vuoto && (
        <>
          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta">
              <thead>
                <tr>
                  <th>Articolo</th>
                  <th className="numero">Uscito</th>
                  <th className="numero">Rientrato</th>
                  <th className="numero">Al lavoro</th>
                  <th className="numero">Valore</th>
                </tr>
              </thead>
              <tbody>
                {dati.materiali.map((m) => (
                  <tr key={m.articoloId}>
                    <td>
                      <Link to={`/magazzino/articoli/${m.articoloId}`} className="forte">
                        {m.descrizione || m.codice}
                      </Link>
                      <span className="sotto codice">{m.codice}</span>
                    </td>
                    <td className="numero non-a-capo">{m.uscito ? numeroInTesto(m.uscito, 0, 3) : ''}</td>
                    <td className="numero non-a-capo">{m.rientrato ? numeroInTesto(m.rientrato, 0, 3) : ''}</td>
                    <td className="numero non-a-capo">
                      <strong>{numeroInTesto(m.netto, 0, 3)}</strong> {m.unita}
                    </td>
                    <td className="numero non-a-capo">
                      {formattaEuro(m.valore)}
                      {m.senzaPrezzo > 0 && <span className="sotto sotto--avviso">Senza prezzo</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>Totale uscite meno rientri</td>
                  <td className="numero non-a-capo">
                    <strong>{formattaEuro(dati.valore)}</strong>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {dati.senzaPrezzo > 0 && (
            <p className="messaggio messaggio--avviso">
              {dati.senzaPrezzo === 1
                ? "1 riga è senza prezzo, perché all'uscita l'articolo non aveva un costo d'acquisto: finché non ha un prezzo resta fuori dal valore."
                : `${dati.senzaPrezzo} righe sono senza prezzo, perché all'uscita gli articoli non avevano un costo d'acquisto: finché non hanno un prezzo restano fuori dal valore.`}{' '}
              Apri l'operazione qui sotto e scrivi il prezzo, oppure usa Prendi i prezzi di oggi.
            </p>
          )}
          {doppi.length > 0 && (
            <div className="messaggio messaggio--avviso">
              <p>
                {doppi.length === 1 ? 'Questo articolo è' : 'Questi articoli sono'} anche sui rapportini del lavoro. Se è
                lo stesso materiale conta due volte: toglilo dal rapportino o dall'operazione.
              </p>
              <ul className="elenco-semplice">
                {doppi.map((m) => (
                  <li key={m.articoloId}>
                    <strong>{m.descrizione || m.codice}</strong>:{' '}
                    {(suiRapportini.get(m.articoloId) ?? []).length === 1 ? 'rapportino del' : 'rapportini del'}{' '}
                    {(suiRapportini.get(m.articoloId) ?? []).map((d) => formattaData(d)).join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <details className="anteprima-extra materiali-magazzino__operazioni">
            <summary>
              {dati.operazioni.length === 1 ? '1 operazione dal terminale' : `${dati.operazioni.length} operazioni dal terminale`}
            </summary>
            <ul className="elenco-semplice">
              {dati.operazioni.map((o) => (
                <li key={o.id}>
                  <Link to={`/magazzino/uscite/${o.id}`}>
                    {etichettaOperazione(o.tipo)} del {o.avvenuto_il ? formattaDataOra(o.avvenuto_il) : ''}
                  </Link>
                  {o.persona && `, ${o.persona}`}: {o.righe === 1 ? '1 articolo' : `${o.righe} articoli`},{' '}
                  {formattaEuro(Math.abs(o.valore ?? 0))}
                  {o.da_assegnare && <span className="testo-tenue"> (scritto dal tecnico: {o.da_assegnare})</span>}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      <p className="testo-tenue">
        Questi materiali, uscite meno rientri, entrano nel riepilogo economico del lavoro insieme a quelli scritti sui
        rapportini, che servono per il materiale non passato dal terminale (furgone di scorta, extra). Se al terminale il
        tecnico ha scritto il nome del cantiere a mano invece di scegliere il lavoro, quell'uscita o rientro qui non compare
        e non conta: compare dopo che l'ufficio la collega al lavoro, in Magazzino, Uscite e rientri.
      </p>
    </section>
  )
}

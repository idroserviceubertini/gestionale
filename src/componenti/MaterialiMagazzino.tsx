import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { numeroInTesto } from '../lib/articoli'
import { formattaDataOra, formattaEuro } from '../lib/formato'
import { etichettaOperazione, materialiDelLavoro, type MaterialiDelLavoro } from '../lib/operazioniMagazzino'
import { useImpostazioni } from '../lib/useImpostazioni'
import { Caricamento } from './SchermataSemplice'

/**
 * Materiali usciti dal magazzino con il terminale per un lavoro: per articolo uscito, rientrato e netto con il valore, e le
 * operazioni. Il riepilogo economico li conta solo se nelle Impostazioni fanno fede i materiali del magazzino.
 */
export function MaterialiMagazzino({ lavoroId }: { lavoroId: string }) {
  const [dati, setDati] = useState<MaterialiDelLavoro | null>(null)
  const [errore, setErrore] = useState('')
  const impostazioni = useImpostazioni()
  const fonte = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.fonte_materiali : null

  useEffect(() => {
    let attivo = true
    materialiDelLavoro(lavoroId).then(
      (d) => attivo && setDati(d),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [lavoroId])

  const vuoto = dati !== null && dati.operazioni.length === 0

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
              {dati.senzaPrezzo === 1 ? '1 riga è senza prezzo' : `${dati.senzaPrezzo} righe sono senza prezzo`} (all'uscita
              l'articolo non aveva un costo): restano fuori dal valore. Apri l'operazione qui sotto per scrivere il prezzo.
            </p>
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
        {fonte === 'magazzino'
          ? 'Nel riepilogo economico del lavoro contano questi materiali, più le bolle consegnate in cantiere (Impostazioni, Materiali da fatturare).'
          : 'Per ora il riepilogo economico del lavoro conta solo i materiali scritti sui rapportini, quindi questo elenco non entra nei conti. Con il prossimo aggiornamento conteranno tutti e due: il terminale per il materiale preso in magazzino, il rapportino per quello che non passa dal terminale (furgone, extra).'}
      </p>
    </section>
  )
}

import { useState, type ReactNode } from 'react'
import { euro, numeroInTesto, variazione } from '../lib/articoli'
import { dataInTesto, type CostoCarico, type RigaCarico } from '../lib/importCarichi'

// Parti dell'anteprima di un carico usate dal foglio Carichi e dalla fattura elettronica: costi che cambiano, righe con
// l'esito e gli avvisi.

const RIGHE_PER_PAGINA = 200

export function EsitoCarico({ riga }: { riga: RigaCarico }) {
  switch (riga.esito) {
    case 'carica':
      return <span className="etichetta etichetta--ok">Si carica</span>
    case 'costo':
      return riga.aggiornaCosto ? (
        <span className="etichetta etichetta--ok">Aggiorna il costo</span>
      ) : (
        <span className="etichetta">Riconosciuta</span>
      )
    case 'da-abbinare':
      return <span className="etichetta etichetta--attesa">Da abbinare</span>
    case 'gia-caricata':
      return <span className="etichetta">Bolla già caricata</span>
    case 'saltata':
      return <span className="etichetta">Saltata</span>
    default:
      return <span className="etichetta etichetta--errore">{riga.errore}</span>
  }
}

/** I costi degli articoli che cambiano, con la variazione; in evidenza quelli che cambiano di molto. */
export function TabellaCosti({ costi }: { costi: CostoCarico[] }) {
  return (
    <div className="tabella-scorrevole">
      <table className="tabella tabella--compatta">
        <thead>
          <tr>
            <th>Articolo</th>
            <th className="numero">Prima</th>
            <th className="numero">Dopo</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          {costi.map((c) => {
            const v = variazione(c.prima, c.dopo)
            return (
              <tr key={c.articoloId} className={c.importante && c.prima !== null ? 'riga--avviso' : undefined}>
                <td>{c.etichetta}</td>
                <td className="numero">{c.prima === null ? '' : euro(c.prima)}</td>
                <td className="numero non-a-capo">
                  {euro(c.dopo)}
                  {v !== null && ` (${v > 0 ? '+' : ''}${numeroInTesto(v, 0, 1)}%)`}
                </td>
                <td>{dataInTesto(c.data)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

interface PropsRighe {
  righe: RigaCarico[]
  /** Cosa scrivere nella colonna Riga: di partenza il numero della riga del foglio. */
  etichetta?: (riga: RigaCarico) => ReactNode
  /** Informazioni in più sotto la descrizione. */
  dettaglio?: (riga: RigaCarico) => ReactNode
  intestazione?: string
  /** Fattura: la legenda degli esiti sopra la tabella. */
  legendaFattura?: boolean
}

/** Le righe del carico con il filtro "Solo righe da controllare" e le pagine da 200. */
export function TabellaRigheCarico({ righe, etichetta, dettaglio, intestazione = 'Nel file', legendaFattura = false }: PropsRighe) {
  const [mostrate, setMostrate] = useState(RIGHE_PER_PAGINA)
  const [soloDaControllare, setSoloDaControllare] = useState(false)
  // Da controllare: righe da abbinare, con avvisi o con errori.
  const visibili = righe.filter((r) => !soloDaControllare || r.esito === 'da-abbinare' || r.errore || r.avvisi.length > 0)

  return (
    <>
      {legendaFattura && (
        <ul className="legenda-esiti testo-tenue">
          <li>
            <span className="etichetta etichetta--ok">Aggiorna il costo</span> articolo riconosciuto: caricando, il suo costo diventa
            quello della riga (lo vedi nella tabella Costi).
          </li>
          <li>
            <span className="etichetta">Riconosciuta</span> articolo riconosciuto, ma il costo non cambia: sotto c'è il perché.
          </li>
          <li>
            <span className="etichetta etichetta--attesa">Da abbinare</span> articolo non riconosciuto: va in Da abbinare, dove scegli
            l'articolo giusto o ne crei uno nuovo.
          </li>
          <li>
            <span className="etichetta">Saltata</span> la riga non cambia niente (reso, costo zero).
          </li>
        </ul>
      )}
      <label className="spunta">
        <input type="checkbox" checked={soloDaControllare} onChange={(e) => setSoloDaControllare(e.target.checked)} />
        Solo righe da controllare (da abbinare, con avvisi o con errori)
      </label>
      {visibili.length === 0 && <p className="testo-tenue">Nessuna riga da controllare.</p>}
      <div className="tabella-scorrevole">
        <table className="tabella tabella--compatta">
          <thead>
            <tr>
              <th>Riga</th>
              <th>{intestazione}</th>
              <th className="numero">Quantità</th>
              <th className="numero">Costo</th>
              <th>Articolo</th>
              <th>Esito e avvisi</th>
            </tr>
          </thead>
          <tbody>
            {visibili.slice(0, mostrate).map((r) => (
              <tr key={r.numero}>
                <td className="non-a-capo">{etichetta ? etichetta(r) : r.numero}</td>
                <td>
                  <span className="forte">{r.descrizione}</span>
                  {r.codiceFornitore && <span className="sotto codice">{r.codiceFornitore}</span>}
                  {dettaglio?.(r)}
                </td>
                <td className="numero non-a-capo">{r.quantita === null ? '' : `${numeroInTesto(r.quantita, 0, 3)} ${r.unita}`}</td>
                <td className="numero">{r.costo === null ? '' : euro(r.costo)}</td>
                <td>
                  {r.articolo ? (
                    <>
                      <span className="forte">{r.articolo.descrizione}</span>
                      <span className="sotto codice">{r.articolo.codice}</span>
                    </>
                  ) : (
                    r.esito === 'da-abbinare' && <span className="sotto">Da abbinare</span>
                  )}
                  {r.come && <span className="sotto testo-tenue">{r.come}</span>}
                </td>
                <td>
                  <EsitoCarico riga={r} />
                  {r.conversione && <span className="sotto">{r.conversione}</span>}
                  {r.notaCosto && <span className="sotto testo-tenue">{r.notaCosto}</span>}
                  {r.avvisi.map((a) => (
                    <span key={a} className="sotto sotto--avviso">
                      {a}
                    </span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {visibili.length > mostrate && (
        <p>
          <button type="button" className="collegamento" onClick={() => setMostrate((n) => n + RIGHE_PER_PAGINA)}>
            Mostra altre righe ({visibili.length - mostrate} ancora)
          </button>
        </p>
      )}
    </>
  )
}

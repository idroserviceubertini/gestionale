import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { caricaArticoli, euro, numeroInTesto, variazione } from '../lib/articoli'
import { caricaCodiciFornitore } from '../lib/codiciFornitore'
import { caricaFornitori } from '../lib/fornitori'
import {
  bolleGiaCaricate,
  caricaLavoriScelta,
  COLONNE_CARICHI,
  dataInTesto,
  eseguiCarichi,
  preparaCarichi,
  trovaColonneCarichi,
  type AnteprimaCarichi,
  type LavoroScelta,
  type RigaCarico,
  type RisultatoCarichi,
} from '../lib/importCarichi'
import { leggiFile } from '../lib/importClienti'
import { STATI_APERTI } from '../lib/lavori'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

type Passo = 'file' | 'anteprima' | 'fatto'

const RIGHE_PER_PAGINA = 200
const MAGAZZINO = 'magazzino'

/** Carico di bolle e fatture dal foglio "Carichi": anteprima con articoli trovati e nuovi, destinazioni e costi. */
export function CarichiImporta() {
  const [passo, setPasso] = useState<Passo>('file')
  const [nomeFile, setNomeFile] = useState('')
  const [anteprima, setAnteprima] = useState<AnteprimaCarichi | null>(null)
  const [lavori, setLavori] = useState<LavoroScelta[]>([])
  const [destinazioni, setDestinazioni] = useState<Map<string, string>>(new Map())
  const [ricaricoPredefinito, setRicaricoPredefinito] = useState<number | null>(null)
  const [mostrate, setMostrate] = useState(RIGHE_PER_PAGINA)
  const [soloAvvisi, setSoloAvvisi] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const [risultato, setRisultato] = useState<RisultatoCarichi | null>(null)

  useAvvisoUscita(passo === 'anteprima')

  async function scegliFile(evento: ChangeEvent<HTMLInputElement>) {
    const scelto = evento.target.files?.[0]
    evento.target.value = ''
    if (!scelto) return
    setErrore(null)
    setInCorso(true)
    try {
      const file = await leggiFile(scelto, 'Carichi')
      const { riga, colonne, mancanti } = trovaColonneCarichi(file.righe)
      if (mancanti.length > 0)
        throw new Error(
          `mancano le colonne ${mancanti.join(', ')}. Usa il foglio "Carichi" del file che scarichi con Esporta dal magazzino.`,
        )
      const [articoli, fornitori, codici, elencoLavori, caricate, impostazioni] = await Promise.all([
        caricaArticoli(),
        caricaFornitori(),
        caricaCodiciFornitore(),
        caricaLavoriScelta(),
        bolleGiaCaricate(file, riga, colonne),
        supabase.from('impostazioni').select('ricarico_predefinito').single(),
      ])
      if (impostazioni.error) throw new Error(impostazioni.error.message)
      const preparata = preparaCarichi(file, riga, colonne, { articoli, fornitori, codici, lavori: elencoLavori, bolleCaricate: caricate })
      if (preparata.righe.length === 0) throw new Error('il foglio non ha righe sotto le intestazioni.')
      setNomeFile(file.nome)
      setLavori(elencoLavori)
      setRicaricoPredefinito(impostazioni.data.ricarico_predefinito)
      setAnteprima(preparata)
      setDestinazioni(
        new Map(preparata.bolle.map((b) => [b.chiave, b.lavoroId === undefined ? '' : (b.lavoroId ?? MAGAZZINO)])),
      )
      setMostrate(RIGHE_PER_PAGINA)
      setPasso('anteprima')
    } catch (e) {
      setErrore(`Impossibile preparare il carico: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  const conteggi = useMemo(() => {
    if (!anteprima) return null
    const bolleNuove = anteprima.bolle.filter((b) => !b.giaCaricata && anteprima.righe.some((r) => r.chiaveBolla === b.chiave && r.esito === 'carica'))
    return {
      bolleNuove: bolleNuove.length,
      bolleGia: anteprima.bolle.filter((b) => b.giaCaricata).length,
      righe: anteprima.righe.filter((r) => r.esito === 'carica').length,
      saltate: anteprima.righe.filter((r) => r.esito === 'saltata').length,
      errori: anteprima.righe.filter((r) => r.esito === 'errore').length,
      daScegliere: bolleNuove.filter((b) => !destinazioni.get(b.chiave)).length,
    }
  }, [anteprima, destinazioni])

  async function carica() {
    if (!anteprima) return
    setErrore(null)
    setInCorso(true)
    try {
      const scelte = new Map([...destinazioni].map(([chiave, valore]) => [chiave, valore === MAGAZZINO || !valore ? null : valore]))
      setRisultato(await eseguiCarichi(anteprima, scelte, ricaricoPredefinito))
      setPasso('fatto')
    } catch (e) {
      setErrore(`Carico non completato: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  function ricomincia() {
    setAnteprima(null)
    setRisultato(null)
    setErrore(null)
    setPasso('file')
  }

  const righeVisibili = anteprima ? anteprima.righe.filter((r) => !soloAvvisi || r.errore || r.avvisi.length > 0) : []
  const lavoriAperti = lavori.filter((l) => STATI_APERTI.includes(l.stato))

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino">Magazzino</Link>
      </p>
      <IntestazionePagina titolo="Carica bolle da file" guida="uso/06-magazzino" />

      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}

      {passo === 'file' && (
        <section className="scheda scheda--stretta">
          <h2>Scegli il file</h2>
          <p>
            Il file è quello che scarichi con <strong>Esporta</strong> dall'elenco degli articoli: nel foglio "Carichi" ogni riga è
            una riga di bolla, compilata a mano o dall'IA partendo dalla fattura elettronica. Colonne:{' '}
            {COLONNE_CARICHI.map((c) => c.intestazione).join(', ')}.
          </p>
          <label className="pulsante pulsante--primario scegli-file">
            {inCorso ? 'Lettura in corso' : 'Scegli il file'}
            <input type="file" accept=".xlsx,.csv,.txt" onChange={(e) => void scegliFile(e)} disabled={inCorso} />
          </label>
          <p className="testo-tenue">
            L'articolo si trova dal codice articolo o dal codice del fornitore; se mancano entrambi, o il codice fornitore è nuovo
            e il codice articolo è vuoto, si crea un articolo nuovo con il codice automatico. Ogni bolla si carica una volta sola:
            se c'è già, dal file si prendono solo i costi. Per ogni articolo vale il documento più recente e, nello stesso
            documento, il prezzo più alto.
          </p>
        </section>
      )}

      {passo === 'anteprima' && anteprima && conteggi && (
        <>
          <section className="scheda">
            <h2>Controlla l'anteprima</h2>
            <p className="testo-tenue">{nomeFile}</p>
            <div className="contatori">
              <div className="contatore">
                <strong>{conteggi.bolleNuove}</strong> bolle da caricare
              </div>
              <div className="contatore">
                <strong>{conteggi.righe}</strong> righe
              </div>
              <div className="contatore">
                <strong>{anteprima.nuovi.length}</strong> articoli nuovi
              </div>
              <div className="contatore">
                <strong>{anteprima.costi.filter((c) => c.prima !== null).length}</strong> costi che cambiano
              </div>
              <div className="contatore">
                <strong>{anteprima.codici.length}</strong> codici fornitore nuovi
              </div>
              {conteggi.bolleGia > 0 && (
                <div className="contatore">
                  <strong>{conteggi.bolleGia}</strong> bolle già caricate: solo costi
                </div>
              )}
              {conteggi.saltate > 0 && (
                <div className="contatore">
                  <strong>{conteggi.saltate}</strong> righe saltate (resi)
                </div>
              )}
              {conteggi.errori > 0 && (
                <div className="contatore">
                  <strong>{conteggi.errori}</strong> righe con errori
                </div>
              )}
            </div>
            {conteggi.errori > 0 && (
              <p className="messaggio messaggio--errore">
                Correggi le righe con errori nel file e ricaricalo: finché ci sono errori non si carica niente, così nessuna
                bolla resta a metà.
              </p>
            )}
          </section>

          <section className="scheda">
            <h2>Bolle</h2>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th>Fornitore</th>
                    <th>Bolla</th>
                    <th>Documento</th>
                    <th className="numero">Righe</th>
                    <th>Destinazione</th>
                  </tr>
                </thead>
                <tbody>
                  {anteprima.bolle.map((b) => {
                    const righe = anteprima.righe.filter((r) => r.chiaveBolla === b.chiave && r.esito !== 'errore')
                    const scelta = destinazioni.get(b.chiave) ?? ''
                    return (
                      <tr key={b.chiave}>
                        <td>{b.fornitore}</td>
                        <td className="non-a-capo">
                          {b.numero} del {dataInTesto(b.data)}
                        </td>
                        <td>{b.documento}</td>
                        <td className="numero">{righe.length}</td>
                        <td>
                          {b.giaCaricata ? (
                            <span className="etichetta">Già caricata: solo costi</span>
                          ) : (
                            <>
                              <select
                                aria-label={`Destinazione della bolla ${b.numero}`}
                                value={scelta}
                                onChange={(e) => setDestinazioni((d) => new Map(d).set(b.chiave, e.target.value))}
                              >
                                <option value="">Scegli</option>
                                <option value={MAGAZZINO}>Magazzino</option>
                                {lavori
                                  .filter((l) => lavoriAperti.includes(l) || l.id === scelta)
                                  .map((l) => (
                                    <option key={l.id} value={l.id}>
                                      {[l.codice, l.titolo].filter(Boolean).join(' ')}
                                    </option>
                                  ))}
                              </select>
                              {b.cantiere && (
                                <span className={scelta ? 'sotto' : 'sotto sotto--avviso'}>
                                  Nel file: {b.cantiere}
                                  {!scelta && ': lavoro non trovato, scegli la destinazione'}
                                </span>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {anteprima.costi.length > 0 && (
            <section className="scheda">
              <h2>Costi</h2>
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
                    {anteprima.costi.map((c) => {
                      const v = variazione(c.prima, c.dopo)
                      return (
                        <tr key={c.bersaglio} className={c.importante && c.prima !== null ? 'riga--avviso' : undefined}>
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
            </section>
          )}

          <section className="scheda">
            <h2>Righe</h2>
            <label className="spunta">
              <input type="checkbox" checked={soloAvvisi} onChange={(e) => setSoloAvvisi(e.target.checked)} />
              Solo righe con avvisi o errori
            </label>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th>Riga</th>
                    <th>Nel file</th>
                    <th className="numero">Quantità</th>
                    <th className="numero">Costo</th>
                    <th>Articolo</th>
                    <th>Esito e avvisi</th>
                  </tr>
                </thead>
                <tbody>
                  {righeVisibili.slice(0, mostrate).map((r) => (
                    <tr key={r.numero}>
                      <td>{r.numero}</td>
                      <td>
                        {r.codiceFornitore && <span className="forte codice">{r.codiceFornitore}</span>}
                        <span className="sotto">{r.descrizione}</span>
                      </td>
                      <td className="numero non-a-capo">
                        {numeroInTesto(r.quantita, 0, 3)} {r.unita}
                      </td>
                      <td className="numero">{euro(r.costo)}</td>
                      <td>
                        {r.articolo ? (
                          <>
                            <span className="forte codice">{r.articolo.codice}</span>
                            <span className="sotto">{r.articolo.descrizione}</span>
                          </>
                        ) : (
                          r.nuovo && <span className="sotto">Nuovo, codice automatico</span>
                        )}
                        {r.come && <span className="sotto testo-tenue">{r.come}</span>}
                      </td>
                      <td>
                        <EsitoCarico riga={r} />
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
            {righeVisibili.length > mostrate && (
              <p>
                <button type="button" className="collegamento" onClick={() => setMostrate((n) => n + RIGHE_PER_PAGINA)}>
                  Mostra altre righe ({righeVisibili.length - mostrate} ancora)
                </button>
              </p>
            )}
            {conteggi.daScegliere > 0 && (
              <p className="messaggio messaggio--avviso">Scegli la destinazione delle bolle senza destinazione.</p>
            )}
            <div className="azioni">
              <button type="button" className="pulsante pulsante--secondario" onClick={ricomincia} disabled={inCorso}>
                Cambia file
              </button>
              <button
                type="button"
                className="pulsante pulsante--primario"
                onClick={() => void carica()}
                disabled={inCorso || conteggi.errori > 0 || conteggi.daScegliere > 0}
              >
                {inCorso ? 'Carico in corso' : 'Carica'}
              </button>
            </div>
          </section>
        </>
      )}

      {passo === 'fatto' && risultato && (
        <section className="scheda scheda--stretta">
          <h2>Carico completato</h2>
          <p>
            Bolle registrate: <strong>{risultato.bolle}</strong>, con <strong>{risultato.righe}</strong> righe. Costi aggiornati:{' '}
            <strong>{risultato.costi}</strong>. Codici fornitore aggiunti: <strong>{risultato.codici}</strong>.
          </p>
          {risultato.articoliNuovi.length > 0 && (
            <>
              <p>Articoli nuovi, da etichettare:</p>
              <ul>
                {risultato.articoliNuovi.map((a) => (
                  <li key={a.codice}>
                    <span className="forte codice">{a.codice}</span> {a.descrizione}
                  </li>
                ))}
              </ul>
            </>
          )}
          {risultato.errori.length > 0 && (
            <div className="messaggio messaggio--errore">
              <p>Non riuscito:</p>
              <ul>
                {risultato.errori.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="azioni">
            <Link to="/magazzino" className="pulsante pulsante--primario">
              Torna al magazzino
            </Link>
            <button type="button" className="pulsante pulsante--secondario" onClick={ricomincia}>
              Carica un altro file
            </button>
          </div>
        </section>
      )}
    </>
  )
}

function EsitoCarico({ riga }: { riga: RigaCarico }) {
  switch (riga.esito) {
    case 'carica':
      return <span className="etichetta etichetta--ok">{riga.nuovo ? 'Si carica, articolo nuovo' : 'Si carica'}</span>
    case 'solo-costo':
      return <span className="etichetta">Bolla già caricata: solo costo</span>
    case 'saltata':
      return <span className="etichetta">Saltata</span>
    default:
      return <span className="etichetta etichetta--errore">{riga.errore}</span>
  }
}

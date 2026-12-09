import { useMemo, useState, type ChangeEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EtichettaIa } from '../componenti/EtichettaIa'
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
  type TipoCarico,
} from '../lib/importCarichi'
import { leggiFile } from '../lib/importClienti'
import { STATI_APERTI } from '../lib/lavori'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

type Passo = 'file' | 'anteprima' | 'fatto'

const RIGHE_PER_PAGINA = 200
const MAGAZZINO = 'magazzino'

/** Carico di bolle (quantità) o di una fattura (costi) dal foglio "Carichi": anteprima, destinazioni, coda da abbinare. */
export function CarichiImporta() {
  const [passo, setPasso] = useState<Passo>('file')
  // Il tipo arriva dalla pagina di scelta (?tipo=fattura); si può cambiare qui.
  const [parametri] = useSearchParams()
  const [tipo, setTipo] = useState<TipoCarico>(parametri.get('tipo') === 'fattura' ? 'fattura' : 'bolle')
  const [nomeFile, setNomeFile] = useState('')
  const [anteprima, setAnteprima] = useState<AnteprimaCarichi | null>(null)
  const [lavori, setLavori] = useState<LavoroScelta[]>([])
  const [destinazioni, setDestinazioni] = useState<Map<string, string>>(new Map())
  const [mostrate, setMostrate] = useState(RIGHE_PER_PAGINA)
  const [soloDaControllare, setSoloDaControllare] = useState(false)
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
      const { riga, colonne, mancanti } = trovaColonneCarichi(file.righe, tipo)
      if (mancanti.length > 0)
        throw new Error(
          `mancano le colonne ${mancanti.join(', ')}. Usa il foglio "Carichi" del file che scarichi con Esporta dal magazzino.`,
        )
      const [articoli, fornitori, codici, elencoLavori, caricate] = await Promise.all([
        caricaArticoli(),
        caricaFornitori(),
        caricaCodiciFornitore(),
        caricaLavoriScelta(),
        tipo === 'bolle' ? bolleGiaCaricate(file, riga, colonne) : Promise.resolve(new Set<string>()),
      ])
      const preparata = preparaCarichi(
        file,
        riga,
        colonne,
        { articoli, fornitori, codici, lavori: elencoLavori, bolleCaricate: caricate },
        tipo,
      )
      if (preparata.righe.length === 0) throw new Error('il foglio non ha righe sotto le intestazioni.')
      setNomeFile(file.nome)
      setLavori(elencoLavori)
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
    const bolleNuove = anteprima.bolle.filter(
      (b) => !b.giaCaricata && anteprima.righe.some((r) => r.chiaveBolla === b.chiave && (r.esito === 'carica' || r.esito === 'da-abbinare')),
    )
    return {
      bolleNuove: bolleNuove.length,
      bolleGia: anteprima.bolle.filter((b) => b.giaCaricata).length,
      righe: anteprima.righe.filter((r) => r.esito === 'carica').length,
      daAbbinare: anteprima.righe.filter((r) => r.esito === 'da-abbinare').length,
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
      setRisultato(await eseguiCarichi(anteprima, scelte))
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

  // Da controllare: righe da abbinare, con avvisi o con errori.
  const righeVisibili = anteprima
    ? anteprima.righe.filter((r) => !soloDaControllare || r.esito === 'da-abbinare' || r.errore || r.avvisi.length > 0)
    : []
  const lavoriAperti = lavori.filter((l) => STATI_APERTI.includes(l.stato))

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino/carica">Carica bolle e fatture</Link>
      </p>
      <IntestazionePagina titolo="Carica bolle e fatture da file" guida="uso/06-magazzino" />

      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}

      {passo === 'file' && (
        <section className="scheda scheda--stretta">
          {tipo === 'bolle' && (
            <p className="messaggio messaggio--avviso">
              Hai la foto o il PDF di una bolla? Caricala da <Link to="/magazzino/bolle">Bolle da foto</Link>: la legge Claude e
              non serve compilare il foglio.
            </p>
          )}
          <h2>
            Cosa carichi <EtichettaIa conIa={false} />
          </h2>
          <label className="spunta">
            <input type="radio" name="tipo" checked={tipo === 'bolle'} onChange={() => setTipo('bolle')} />
            <span>
              <strong>Bolle</strong>: caricano le quantità, in magazzino o sul cantiere. Il costo degli articoli non cambia.
            </span>
          </label>
          <label className="spunta">
            <input type="radio" name="tipo" checked={tipo === 'fattura'} onChange={() => setTipo('fattura')} />
            <span>
              <strong>Fattura</strong>: aggiorna solo il costo degli articoli. Le quantità non cambiano.
            </span>
          </label>
          <h2>Scegli il file</h2>
          <p>
            Il file è quello che scarichi con <strong>Esporta</strong> dall'elenco degli articoli: nel foglio "Carichi" ogni riga è
            una riga di bolla o di fattura, compilata a mano o preparata fuori dall'app. Colonne:{' '}
            {COLONNE_CARICHI.map((c) => c.intestazione).join(', ')}.
          </p>
          <label className="pulsante pulsante--primario scegli-file">
            {inCorso ? 'Lettura in corso' : 'Scegli il file'}
            <input type="file" accept=".xlsx,.csv,.txt" onChange={(e) => void scegliFile(e)} disabled={inCorso} />
          </label>
          <p className="testo-tenue">
            L'articolo si trova dal codice articolo o dal codice del fornitore. Se l'app non lo riconosce non crea niente: la
            riga va in <Link to="/magazzino/da-abbinare">Da abbinare</Link>, dove scegli l'articolo giusto o ne crei uno nuovo, e
            la volta dopo lo riconosce da sola.{' '}
            {tipo === 'bolle'
              ? 'Ogni bolla si carica una volta sola. Le righe da abbinare entrano in giacenza o sul cantiere quando le abbini.'
              : 'Per ogni articolo vale il documento più recente e, nello stesso documento, il prezzo più alto.'}
          </p>
        </section>
      )}

      {passo === 'anteprima' && anteprima && conteggi && (
        <>
          <section className="scheda">
            <h2>Controlla l'anteprima</h2>
            <p className="testo-tenue">{nomeFile}</p>
            <div className="contatori">
              {anteprima.tipo === 'bolle' ? (
                <>
                  <div className="contatore">
                    <strong>{conteggi.bolleNuove}</strong> bolle da caricare
                  </div>
                  <div className="contatore">
                    <strong>{conteggi.righe}</strong> righe riconosciute
                  </div>
                </>
              ) : (
                <div className="contatore">
                  <strong>{anteprima.costi.length}</strong> costi che cambiano
                </div>
              )}
              <div className="contatore">
                <strong>{anteprima.tipo === 'bolle' ? conteggi.daAbbinare : anteprima.coda.length}</strong> righe da abbinare
              </div>
              <div className="contatore">
                <strong>{anteprima.codici.length}</strong> codici fornitore nuovi
              </div>
              {conteggi.bolleGia > 0 && (
                <div className="contatore">
                  <strong>{conteggi.bolleGia}</strong> bolle già caricate: si saltano
                </div>
              )}
              {conteggi.saltate > 0 && (
                <div className="contatore">
                  <strong>{conteggi.saltate}</strong> righe saltate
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

          {anteprima.tipo === 'bolle' && (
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
                              <span className="etichetta">Già caricata: si salta</span>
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
          )}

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
            </section>
          )}

          <section className="scheda">
            <h2>Righe</h2>
            <label className="spunta">
              <input type="checkbox" checked={soloDaControllare} onChange={(e) => setSoloDaControllare(e.target.checked)} />
              Solo righe da controllare (da abbinare, con avvisi o con errori)
            </label>
            {righeVisibili.length === 0 && <p className="testo-tenue">Nessuna riga da controllare.</p>}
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
                        {r.quantita === null ? '' : `${numeroInTesto(r.quantita, 0, 3)} ${r.unita}`}
                      </td>
                      <td className="numero">{r.costo === null ? '' : euro(r.costo)}</td>
                      <td>
                        {r.articolo ? (
                          <>
                            <span className="forte codice">{r.articolo.codice}</span>
                            <span className="sotto">{r.articolo.descrizione}</span>
                          </>
                        ) : (
                          r.esito === 'da-abbinare' && <span className="sotto">Da abbinare</span>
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
            {anteprima?.tipo === 'bolle' && (
              <>
                Bolle registrate: <strong>{risultato.bolle}</strong>, con <strong>{risultato.righe}</strong> righe.{' '}
              </>
            )}
            Costi aggiornati: <strong>{risultato.costi}</strong>. Codici fornitore aggiunti: <strong>{risultato.codici}</strong>.
            Righe da abbinare: <strong>{risultato.coda}</strong>.
          </p>
          {risultato.coda > 0 && (
            <p>
              Le righe da abbinare aspettano in <Link to="/magazzino/da-abbinare">Da abbinare</Link>
              {anteprima?.tipo === 'bolle' && ': entrano in giacenza o sul cantiere quando le abbini'}.
            </p>
          )}
          <div className="azioni">
            {risultato.coda > 0 ? (
              <Link to="/magazzino/da-abbinare" className="pulsante pulsante--primario">
                Abbina le righe
              </Link>
            ) : (
              <Link to="/magazzino" className="pulsante pulsante--primario">
                Torna al magazzino
              </Link>
            )}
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
      return <span className="etichetta etichetta--ok">Si carica</span>
    case 'costo':
      return <span className="etichetta etichetta--ok">Costo</span>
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

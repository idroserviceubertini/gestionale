import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { caricaArticoli, indiceCodiciUniti } from '../lib/articoli'
import { caricaCodiciFornitore } from '../lib/codiciFornitore'
import { caricaFornitori, type FornitoreElenco } from '../lib/fornitori'
import {
  abbinaColonneArticoli,
  campiImportArticoli,
  eseguiImportArticoli,
  haImportanti,
  leggiFile,
  preparaRigheArticoli,
  SOGLIA_VARIAZIONE,
  trovaRigaIntestazioniArticoli,
  type CampoImportArticolo,
  type RigaImportArticolo,
  type RisultatoImportArticoli,
} from '../lib/importArticoli'
import type { FileLetto } from '../lib/importClienti'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

type Passo = 'file' | 'colonne' | 'anteprima' | 'fatto'

const PASSI: { passo: Passo; etichetta: string }[] = [
  { passo: 'file', etichetta: 'File' },
  { passo: 'colonne', etichetta: 'Colonne' },
  { passo: 'anteprima', etichetta: 'Anteprima' },
  { passo: 'fatto', etichetta: 'Fatto' },
]

const FILTRI = {
  tutte: 'Tutte',
  importanti: 'Cambiamenti importanti',
  nuovi: 'Nuovi',
  aggiorna: 'Aggiornamenti',
  presenti: 'Senza modifiche',
  avvisi: 'Con avvisi o errori',
  escluse: 'Escluse',
} as const

type Filtro = keyof typeof FILTRI

function filtra(righe: RigaImportArticolo[], filtro: Filtro): RigaImportArticolo[] {
  switch (filtro) {
    case 'importanti':
      return righe.filter((r) => r.esito === 'aggiorna' && haImportanti(r))
    case 'nuovi':
      return righe.filter((r) => r.esito === 'nuovo')
    case 'aggiorna':
      return righe.filter((r) => r.esito === 'aggiorna')
    case 'presenti':
      return righe.filter((r) => r.esito === 'invariato')
    case 'avvisi':
      return righe.filter((r) => r.avvisi.length > 0 || r.errore)
    case 'escluse':
      return righe.filter((r) => !r.includi && (r.esito === 'nuovo' || r.esito === 'aggiorna'))
    default:
      return righe
  }
}

function esempio(file: FileLetto, rigaIntestazioni: number, colonna: number): string {
  for (const riga of file.righe.slice(rigaIntestazioni + 1)) if (riga[colonna]) return riga[colonna]
  return ''
}

/** Righe che si vedono per volta nell'anteprima: con mille articoli la pagina resta veloce. */
const RIGHE_PER_PAGINA = 200

export function ArticoliImporta() {
  const [passo, setPasso] = useState<Passo>('file')
  const [file, setFile] = useState<FileLetto | null>(null)
  const [rigaIntestazioni, setRigaIntestazioni] = useState(0)
  const [abbinamento, setAbbinamento] = useState<(CampoImportArticolo | '')[]>([])
  const [fornitori, setFornitori] = useState<FornitoreElenco[]>([])
  const [righe, setRighe] = useState<RigaImportArticolo[]>([])
  const [filtro, setFiltro] = useState<Filtro>('tutte')
  const [mostrate, setMostrate] = useState(RIGHE_PER_PAGINA)
  const [inCorso, setInCorso] = useState(false)
  const [avanzamento, setAvanzamento] = useState<{ fatti: number; totale: number } | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [risultato, setRisultato] = useState<RisultatoImportArticoli | null>(null)

  useAvvisoUscita(passo === 'colonne' || passo === 'anteprima')

  async function scegliFile(evento: ChangeEvent<HTMLInputElement>) {
    const scelto = evento.target.files?.[0]
    evento.target.value = ''
    if (!scelto) return
    setErrore(null)
    setInCorso(true)
    try {
      const [letto, elencoFornitori] = await Promise.all([leggiFile(scelto, 'Articoli'), caricaFornitori()])
      const intestazioni = trovaRigaIntestazioniArticoli(letto.righe)
      setFile(letto)
      setFornitori(elencoFornitori)
      setRigaIntestazioni(intestazioni)
      setAbbinamento(abbinaColonneArticoli(letto.righe, intestazioni, elencoFornitori))
      setPasso('colonne')
    } catch (e) {
      setErrore(`Impossibile leggere il file: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  function abbina(colonna: number, campo: CampoImportArticolo | '') {
    setAbbinamento((attuale) => attuale.map((c, i) => (i === colonna ? campo : c === campo && campo !== '' ? '' : c)))
  }

  const campiAbbinati = new Set(abbinamento.filter(Boolean))
  const abbinamentoValido = campiAbbinati.has('codice')

  async function vaiAnteprima() {
    if (!file) return
    setErrore(null)
    setInCorso(true)
    try {
      const [esistenti, elencoFornitori, codici, attrezzature, impostazioni, codiciUniti] = await Promise.all([
        caricaArticoli(),
        caricaFornitori(),
        caricaCodiciFornitore(),
        supabase.from('attrezzature').select('codice'),
        supabase.from('impostazioni').select('ricarico_predefinito').single(),
        indiceCodiciUniti(),
      ])
      if (attrezzature.error) throw new Error(attrezzature.error.message)
      if (impostazioni.error) throw new Error(impostazioni.error.message)
      setRighe(
        preparaRigheArticoli(file, rigaIntestazioni, abbinamento, {
          esistenti,
          fornitori: elencoFornitori,
          codici,
          codiciAttrezzature: new Set(attrezzature.data.map((a) => a.codice.toLowerCase())),
          codiciUniti,
          ricaricoPredefinito: impostazioni.data.ricarico_predefinito,
          migliaiaColPunto: !file.nome.toLowerCase().endsWith('.xlsx'),
        }),
      )
      setFiltro('tutte')
      setMostrate(RIGHE_PER_PAGINA)
      setPasso('anteprima')
    } catch (e) {
      setErrore(`Impossibile leggere gli articoli già presenti: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  async function importa() {
    if (!file) return
    setErrore(null)
    setInCorso(true)
    try {
      const esito = await eseguiImportArticoli(righe, file.nome, (fatti, totale) => setAvanzamento({ fatti, totale }))
      setRisultato(esito)
      setPasso('fatto')
    } catch (e) {
      setErrore(`Import interrotto: ${(e as Error).message}. Le righe già scritte restano: riapri l'anteprima per vedere cosa manca.`)
    }
    setAvanzamento(null)
    setInCorso(false)
  }

  function ricomincia() {
    setPasso('file')
    setFile(null)
    setRighe([])
    setRisultato(null)
    setErrore(null)
  }

  const conteggi = useMemo(
    () => ({
      nuovi: righe.filter((r) => r.includi && r.esito === 'nuovo').length,
      aggiorna: righe.filter((r) => r.includi && r.esito === 'aggiorna').length,
      importanti: righe.filter((r) => r.esito === 'aggiorna' && haImportanti(r)).length,
      invariati: righe.filter((r) => r.esito === 'invariato').length,
      errori: righe.filter((r) => r.esito === 'errore').length,
    }),
    [righe],
  )
  const filtrate = filtra(righe, filtro)
  const visibili = filtrate.slice(0, mostrate)
  const daImportare = conteggi.nuovi + conteggi.aggiorna

  function cambiaRiga(numero: number, includi: boolean) {
    setRighe((attuali) => attuali.map((r) => (r.numero === numero ? { ...r, includi } : r)))
  }

  function includiFiltrate(includi: boolean) {
    const numeri = new Set(filtrate.filter((r) => r.esito === 'nuovo' || r.esito === 'aggiorna').map((r) => r.numero))
    setRighe((attuali) => attuali.map((r) => (numeri.has(r.numero) ? { ...r, includi } : r)))
  }

  const indicePasso = PASSI.findIndex((p) => p.passo === passo)

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino">Magazzino</Link>
      </p>
      <IntestazionePagina titolo="Importa articoli" guida="uso/06-magazzino" />

      <ol className="passi" aria-label="Passaggi dell'import">
        {PASSI.map((p, i) => (
          <li
            key={p.passo}
            className={i === indicePasso ? 'passi__passo passi__passo--attivo' : i < indicePasso ? 'passi__passo passi__passo--fatto' : 'passi__passo'}
            aria-current={i === indicePasso ? 'step' : undefined}
          >
            {i + 1}. {p.etichetta}
          </li>
        ))}
      </ol>

      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}

      {passo === 'file' && (
        <section className="scheda scheda--stretta">
          <h2>Scegli il file</h2>
          <p>
            File Excel (.xlsx) o CSV con una riga di intestazioni: l'export di questa schermata modificato in Excel, oppure
            l'esportazione degli articoli di Levante salvata come .xlsx. Nulla viene scritto finché non confermi l'anteprima.
          </p>
          <label className="pulsante pulsante--primario scegli-file">
            {inCorso ? 'Lettura in corso' : 'Scegli il file'}
            <input type="file" accept=".xlsx,.csv,.txt" onChange={(e) => void scegliFile(e)} disabled={inCorso} />
          </label>
          <p className="testo-tenue">
            Fa fede il codice: se un codice c'è già, l'articolo si aggiorna anche se nel file ha un nome diverso, e l'anteprima
            te lo segnala. Per aggiornare i prezzi basta cambiare il costo netto: il prezzo di vendita segue con lo stesso
            ricarico. Per l'inventario scrivi le quantità nella colonna "Giacenza contata". I codici dei fornitori si aggiungono
            nelle colonne "Codici EDIF", "Codici AEF" e così via, più codici separati da " / ". Per caricare bolle e fatture c'è{' '}
            <Link to="/magazzino/carica">Carica bolle e fatture</Link>.
          </p>
        </section>
      )}

      {passo === 'colonne' && file && (
        <section className="scheda">
          <h2>Abbina le colonne</h2>
          <p>
            <strong>{file.nome}</strong>: {file.righe.length - rigaIntestazioni - 1} righe, intestazioni lette dalla riga{' '}
            {rigaIntestazioni + 1}. Le colonne riconosciute sono già abbinate: controlla e cambia se serve.
          </p>
          <div className="tabella-scorrevole">
            <table className="tabella">
              <thead>
                <tr>
                  <th>Colonna del file</th>
                  <th>Esempio</th>
                  <th>Campo del gestionale</th>
                </tr>
              </thead>
              <tbody>
                {file.righe[rigaIntestazioni].map((intestazione, colonna) => {
                  const valore = esempio(file, rigaIntestazioni, colonna)
                  if (!intestazione && !valore) return null
                  return (
                    <tr key={colonna} className={abbinamento[colonna] ? undefined : 'riga--tenue'}>
                      <td className="forte">{intestazione || `Colonna ${colonna + 1}`}</td>
                      <td className="testo-tenue">{valore || 'vuota'}</td>
                      <td>
                        <select
                          aria-label={`Campo per la colonna ${intestazione || colonna + 1}`}
                          value={abbinamento[colonna]}
                          onChange={(e) => abbina(colonna, e.target.value as CampoImportArticolo | '')}
                        >
                          <option value="">Non importare</option>
                          {campiImportArticoli(fornitori).map((c) => (
                            <option key={c.campo} value={c.campo}>
                              {c.etichetta}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="testo-tenue">
            Non si importano la giacenza di altri programmi (si calcola dai movimenti: per l'inventario c'è "Giacenza contata"),
            listini e sconti.
          </p>
          {!abbinamentoValido && <p className="messaggio messaggio--avviso">Abbina la colonna del codice: fa fede quella.</p>}
          <div className="azioni">
            <button type="button" className="pulsante pulsante--secondario" onClick={ricomincia} disabled={inCorso}>
              Cambia file
            </button>
            <button
              type="button"
              className="pulsante pulsante--primario"
              onClick={() => void vaiAnteprima()}
              disabled={!abbinamentoValido || inCorso}
            >
              {inCorso ? 'Preparazione in corso' : "Vedi l'anteprima"}
            </button>
          </div>
        </section>
      )}

      {passo === 'anteprima' && (
        <section className="scheda">
          <h2>Controlla l'anteprima</h2>
          <div className="contatori">
            <div className="contatore">
              <strong>{conteggi.nuovi}</strong> nuovi da importare
            </div>
            <div className="contatore">
              <strong>{conteggi.aggiorna}</strong> da aggiornare
            </div>
            <div className="contatore">
              <strong>{conteggi.importanti}</strong> con cambiamenti importanti
            </div>
            <div className="contatore">
              <strong>{conteggi.invariati}</strong> senza modifiche
            </div>
            {conteggi.errori > 0 && (
              <div className="contatore">
                <strong>{conteggi.errori}</strong> righe con errori, non importate
              </div>
            )}
          </div>
          <p className="testo-tenue">
            Importanti: descrizione, tipo, unità di misura o stato cambiati, costo o prezzo di vendita che variano più del{' '}
            {SOGLIA_VARIAZIONE}%. Le celle vuote non cancellano i dati già presenti. Il prezzo di vendita non si scrive: si
            ricalcola da costo e ricarico.
          </p>

          <div className="schede-filtro" role="group" aria-label="Filtra le righe">
            {(Object.keys(FILTRI) as Filtro[]).map((f) => (
              <button
                key={f}
                type="button"
                className={f === filtro ? 'schede-filtro__voce schede-filtro__voce--attiva' : 'schede-filtro__voce'}
                aria-pressed={f === filtro}
                onClick={() => {
                  setFiltro(f)
                  setMostrate(RIGHE_PER_PAGINA)
                }}
              >
                {FILTRI[f]} ({filtra(righe, f).length})
              </button>
            ))}
            <span className="schede-filtro__azioni">
              <button type="button" className="collegamento" onClick={() => includiFiltrate(true)}>
                Includi tutte
              </button>
              <button type="button" className="collegamento" onClick={() => includiFiltrate(false)}>
                Escludi tutte
              </button>
            </span>
          </div>

          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta">
              <thead>
                <tr>
                  <th>Importa</th>
                  <th>Riga</th>
                  <th>Articolo</th>
                  <th>Cosa cambia</th>
                  <th>Esito e avvisi</th>
                </tr>
              </thead>
              <tbody>
                {visibili.map((r) => {
                  const modificabile = r.esito === 'nuovo' || r.esito === 'aggiorna'
                  return (
                    <tr key={r.numero} className={r.includi ? undefined : 'riga--tenue'}>
                      <td className="colonna-spunta">
                        <input
                          type="checkbox"
                          aria-label={`Importa la riga ${r.numero}`}
                          checked={r.includi}
                          disabled={!modificabile}
                          onChange={(e) => cambiaRiga(r.numero, e.target.checked)}
                        />
                      </td>
                      <td>{r.numero}</td>
                      <td>
                        <span className="forte codice">{r.codice || '(senza codice)'}</span>
                        <span className="sotto">{r.descrizione}</span>
                      </td>
                      <td>
                        {r.modifiche.map((m) => (
                          <span key={m.etichetta} className={m.importante ? 'sotto sotto--avviso' : 'sotto'}>
                            {m.importante && <strong>Da guardare. </strong>}
                            {m.etichetta}: {m.prima} → {m.dopo}
                            {!m.scritta && ' (calcolato)'}
                          </span>
                        ))}
                        {r.esito === 'nuovo' && <span className="sotto">Articolo nuovo</span>}
                      </td>
                      <td>
                        <EsitoRiga riga={r} />
                        {r.avvisi.map((a) => (
                          <span key={a} className="sotto sotto--avviso">
                            {a}
                          </span>
                        ))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {filtrate.length > mostrate && (
            <p>
              <button type="button" className="collegamento" onClick={() => setMostrate((n) => n + RIGHE_PER_PAGINA)}>
                Mostra altre righe ({filtrate.length - mostrate} ancora)
              </button>
            </p>
          )}

          <div className="azioni">
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setPasso('colonne')} disabled={inCorso}>
              Indietro
            </button>
            <button
              type="button"
              className="pulsante pulsante--primario"
              onClick={() => void importa()}
              disabled={daImportare === 0 || inCorso}
            >
              {avanzamento
                ? `Import in corso: ${avanzamento.fatti} di ${avanzamento.totale}`
                : `Importa ${conteggi.nuovi} nuovi e aggiorna ${conteggi.aggiorna}`}
            </button>
          </div>
        </section>
      )}

      {passo === 'fatto' && risultato && (
        <section className="scheda scheda--stretta">
          <h2>Import completato</h2>
          <p>
            Articoli nuovi: <strong>{risultato.inseriti}</strong>. Articoli aggiornati: <strong>{risultato.aggiornati}</strong>.
            {risultato.inventari > 0 && (
              <>
                {' '}
                Inventari registrati: <strong>{risultato.inventari}</strong>.
              </>
            )}
            {risultato.codiciFornitore > 0 && (
              <>
                {' '}
                Codici fornitore aggiunti o spostati: <strong>{risultato.codiciFornitore}</strong>.
              </>
            )}
          </p>
          {risultato.fornitoriCreati.length > 0 && <p>Fornitori creati: {risultato.fornitoriCreati.join(', ')}.</p>}
          {risultato.errori.length > 0 && (
            <div className="messaggio messaggio--errore avvisi" role="alert">
              <p>Righe non importate:</p>
              {risultato.errori.map((e) => (
                <p key={e.numero}>
                  Riga {e.numero}: {e.messaggio}
                </p>
              ))}
            </div>
          )}
          <div className="azioni">
            <Link to="/magazzino" className="pulsante pulsante--primario">
              Vai al magazzino
            </Link>
            <button type="button" className="pulsante pulsante--secondario" onClick={ricomincia}>
              Importa un altro file
            </button>
          </div>
        </section>
      )}
    </>
  )
}

function EsitoRiga({ riga }: { riga: RigaImportArticolo }) {
  switch (riga.esito) {
    case 'nuovo':
      return <span className="etichetta etichetta--ok">Nuovo</span>
    case 'aggiorna':
      return haImportanti(riga) ? (
        <span className="etichetta etichetta--attesa">Aggiorna, da guardare</span>
      ) : (
        <span className="etichetta etichetta--blu">Aggiorna</span>
      )
    case 'invariato':
      return <span className="etichetta">Già presente, nessuna modifica</span>
    default:
      return <span className="etichetta etichetta--errore">{riga.errore}</span>
  }
}

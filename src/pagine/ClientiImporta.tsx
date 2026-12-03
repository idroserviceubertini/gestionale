import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { caricaClienti, CATEGORIE, eCategoria } from '../lib/clienti'
import {
  abbinaColonne,
  CAMPI_IMPORT,
  descriviCategoria,
  descriviModifiche,
  eseguiImport,
  leggiFile,
  preparaRighe,
  scegliCategoria,
  trovaRigaIntestazioni,
  type CampoImport,
  type CategoriaPredefinita,
  type FileLetto,
  type RigaImport,
  type RisultatoImport,
} from '../lib/importClienti'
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
  nuovi: 'Nuovi',
  aggiorna: 'Aggiornamenti',
  presenti: 'Già presenti',
  avvisi: 'Con avvisi',
  escluse: 'Escluse',
} as const

type Filtro = keyof typeof FILTRI

function filtra(righe: RigaImport[], filtro: Filtro): RigaImport[] {
  switch (filtro) {
    case 'nuovi':
      return righe.filter((r) => r.esito === 'nuovo')
    case 'aggiorna':
      return righe.filter((r) => r.esito === 'aggiorna')
    case 'presenti':
      return righe.filter((r) => r.esito === 'invariato')
    case 'avvisi':
      return righe.filter((r) => r.avvisi.length > 0 || r.errore)
    case 'escluse':
      return righe.filter((r) => !r.includi && r.esito !== 'invariato')
    default:
      return righe
  }
}

/** Primo valore non vuoto di una colonna, per riconoscerla nell'abbinamento. */
function esempio(file: FileLetto, rigaIntestazioni: number, colonna: number): string {
  for (const riga of file.righe.slice(rigaIntestazioni + 1)) if (riga[colonna]) return riga[colonna]
  return ''
}

export function ClientiImporta() {
  const [passo, setPasso] = useState<Passo>('file')
  const [file, setFile] = useState<FileLetto | null>(null)
  const [rigaIntestazioni, setRigaIntestazioni] = useState(0)
  const [abbinamento, setAbbinamento] = useState<(CampoImport | '')[]>([])
  const [categoriaPredefinita, setCategoriaPredefinita] = useState<CategoriaPredefinita>('proponi')
  const [righe, setRighe] = useState<RigaImport[]>([])
  const [filtro, setFiltro] = useState<Filtro>('tutte')
  const [inCorso, setInCorso] = useState(false)
  const [avanzamento, setAvanzamento] = useState<{ fatti: number; totale: number } | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [risultato, setRisultato] = useState<RisultatoImport | null>(null)

  useAvvisoUscita(passo === 'colonne' || passo === 'anteprima')

  async function scegliFile(evento: ChangeEvent<HTMLInputElement>) {
    const scelto = evento.target.files?.[0]
    evento.target.value = ''
    if (!scelto) return
    setErrore(null)
    setInCorso(true)
    try {
      const letto = await leggiFile(scelto)
      const intestazioni = trovaRigaIntestazioni(letto.righe)
      setFile(letto)
      setRigaIntestazioni(intestazioni)
      setAbbinamento(abbinaColonne(letto.righe[intestazioni]))
      setPasso('colonne')
    } catch (e) {
      setErrore(`Impossibile leggere il file: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  function abbina(colonna: number, campo: CampoImport | '') {
    setAbbinamento((attuale) => attuale.map((c, i) => (i === colonna ? campo : c === campo && campo !== '' ? '' : c)))
  }

  const campiAbbinati = new Set(abbinamento.filter(Boolean))
  const abbinamentoValido = campiAbbinati.has('denominazione') || campiAbbinati.has('codice_esterno') || campiAbbinati.has('id')

  async function vaiAnteprima() {
    if (!file) return
    setErrore(null)
    setInCorso(true)
    try {
      const esistenti = await caricaClienti()
      setRighe(preparaRighe(file, rigaIntestazioni, abbinamento, esistenti, categoriaPredefinita))
      setFiltro('tutte')
      setPasso('anteprima')
    } catch (e) {
      setErrore(`Impossibile leggere i clienti già presenti: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  async function importa() {
    setErrore(null)
    setInCorso(true)
    try {
      const esito = await eseguiImport(righe, (fatti, totale) => setAvanzamento({ fatti, totale }))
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
      invariati: righe.filter((r) => r.esito === 'invariato').length,
      escluse: righe.filter((r) => !r.includi && r.esito !== 'invariato').length,
    }),
    [righe],
  )
  const visibili = filtra(righe, filtro)
  const daImportare = conteggi.nuovi + conteggi.aggiorna

  function cambiaRiga(numero: number, modifica: (r: RigaImport) => RigaImport) {
    setRighe((attuali) => attuali.map((r) => (r.numero === numero ? modifica(r) : r)))
  }

  function includiVisibili(includi: boolean) {
    const numeri = new Set(visibili.filter((r) => r.esito === 'nuovo' || r.esito === 'aggiorna').map((r) => r.numero))
    setRighe((attuali) => attuali.map((r) => (numeri.has(r.numero) ? { ...r, includi } : r)))
  }

  const indicePasso = PASSI.findIndex((p) => p.passo === passo)

  return (
    <>
      <p className="briciole">
        <Link to="/clienti">Clienti</Link>
      </p>
      <IntestazionePagina titolo="Importa clienti" guida="uso/03-clienti" />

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
            File Excel (.xlsx) o CSV con una riga di intestazioni, per esempio l'esportazione dei clienti di Levante o
            un file scaricato da Google Sheets. Nulla viene scritto finché non confermi l'anteprima.
          </p>
          <label className="pulsante pulsante--primario scegli-file">
            {inCorso ? 'Lettura in corso' : 'Scegli il file'}
            <input type="file" accept=".xlsx,.csv,.txt" onChange={(e) => void scegliFile(e)} disabled={inCorso} />
          </label>
          <p className="testo-tenue">
            Per aggiornare in massa i clienti già presenti: esporta l'elenco, modifica il file in Excel e reimportalo.
            Le righe vengono riconosciute dall'ID gestionale o dal codice esterno.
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
                          onChange={(e) => abbina(colonna, e.target.value as CampoImport | '')}
                        >
                          <option value="">Non importare</option>
                          {CAMPI_IMPORT.map((c) => (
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

          <label className="campo campo--medio">
            <span>Categoria dei clienti nuovi senza categoria nel file</span>
            <select
              value={categoriaPredefinita}
              onChange={(e) => setCategoriaPredefinita(e.target.value as CategoriaPredefinita)}
            >
              <option value="proponi">Proponi dai dati, da controllare nell'anteprima</option>
              {CATEGORIE.map((c) => (
                <option key={c.valore} value={c.valore}>
                  Tutti {c.etichetta.toLowerCase()}
                </option>
              ))}
            </select>
            <small className="campo__aiuto">
              La proposta mette "amministratore di condominio" se il nome contiene "condominio", "azienda finale" se c'è
              una partita IVA, un codice fiscale numerico o una forma societaria nel nome (srl, snc, coop), altrimenti
              "privato".
            </small>
          </label>

          {!abbinamentoValido && (
            <p className="messaggio messaggio--avviso">Abbina almeno la denominazione, oppure il codice esterno per aggiornare clienti già presenti.</p>
          )}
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
              <strong>{conteggi.invariati}</strong> già presenti senza modifiche
            </div>
            <div className="contatore">
              <strong>{conteggi.escluse}</strong> esclusi
            </div>
          </div>
          <p className="testo-tenue">
            I valori sono già puliti (spazi, maiuscole, telefoni, partite IVA). Le righe con un possibile doppione sono
            escluse: spuntale se sono clienti diversi. Le celle vuote non cancellano i dati già presenti.
          </p>

          <div className="schede-filtro" role="group" aria-label="Filtra le righe">
            {(Object.keys(FILTRI) as Filtro[]).map((f) => (
              <button
                key={f}
                type="button"
                className={f === filtro ? 'schede-filtro__voce schede-filtro__voce--attiva' : 'schede-filtro__voce'}
                aria-pressed={f === filtro}
                onClick={() => setFiltro(f)}
              >
                {FILTRI[f]} ({filtra(righe, f).length})
              </button>
            ))}
            <span className="schede-filtro__azioni">
              <button type="button" className="collegamento" onClick={() => includiVisibili(true)}>
                Includi tutte
              </button>
              <button type="button" className="collegamento" onClick={() => includiVisibili(false)}>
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
                  <th>Cliente</th>
                  <th>Categoria</th>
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
                          onChange={(e) => cambiaRiga(r.numero, (x) => ({ ...x, includi: e.target.checked }))}
                        />
                      </td>
                      <td>{r.numero}</td>
                      <td>
                        <span className="forte">{r.dati.denominazione ?? r.esistente?.denominazione ?? '(senza nome)'}</span>
                        <span className="sotto">
                          {[r.dati.comune ?? r.esistente?.comune, r.dati.partita_iva ?? r.dati.codice_fiscale, r.dati.cellulare ?? r.dati.telefono]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </td>
                      <td>
                        {r.esito === 'errore' ? (
                          ''
                        ) : (
                          <>
                            <select
                              aria-label={`Categoria della riga ${r.numero}`}
                              value={r.categoria ?? ''}
                              onChange={(e) =>
                                cambiaRiga(r.numero, (x) =>
                                  scegliCategoria(x, eCategoria(e.target.value) ? e.target.value : null),
                                )
                              }
                            >
                              {r.esistente && <option value="">{descriviCategoria({ ...r, categoria: null })}</option>}
                              {CATEGORIE.map((c) => (
                                <option key={c.valore} value={c.valore}>
                                  {c.etichetta}
                                </option>
                              ))}
                            </select>
                            {r.origineCategoria === 'proposta' && <span className="sotto">Proposta, da controllare</span>}
                          </>
                        )}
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
            Clienti nuovi: <strong>{risultato.inseriti}</strong>. Clienti aggiornati: <strong>{risultato.aggiornati}</strong>.
          </p>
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
            <Link to="/clienti" className="pulsante pulsante--primario">
              Vai ai clienti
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

function EsitoRiga({ riga }: { riga: RigaImport }) {
  switch (riga.esito) {
    case 'nuovo':
      return <span className="etichetta etichetta--ok">Nuovo</span>
    case 'aggiorna':
      return <span className="etichetta etichetta--attesa">Aggiorna: {descriviModifiche(riga)}</span>
    case 'invariato':
      return <span className="etichetta">Già presente, nessuna modifica</span>
    default:
      return <span className="etichetta etichetta--errore">{riga.errore}</span>
  }
}

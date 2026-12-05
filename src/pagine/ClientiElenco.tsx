import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  aggiornaClienti,
  avvisiCliente,
  caricaClienti,
  CATEGORIE,
  eAzienda,
  etichettaCategoria,
  haRecapiti,
  trovaDoppioni,
  type Cliente,
} from '../lib/clienti'
import { esportaClienti, nomeFileExport } from '../lib/esportaClienti'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; clienti: Cliente[] }
  | { stato: 'errore'; messaggio: string }

const CONTROLLI = {
  'senza-piva': 'Aziende senza partita IVA',
  'senza-recapiti': 'Senza telefono né email',
  'dati-non-validi': 'Dati da correggere',
  doppioni: 'Possibili doppioni',
} as const

type Controllo = keyof typeof CONTROLLI

interface Colonna {
  chiave: string
  etichetta: string
  valore: (c: Cliente) => string
  /** Su telefono la colonna si nasconde per non dover scorrere la tabella. */
  soloSchermoLargo?: boolean
}

const COLONNE: Colonna[] = [
  { chiave: 'denominazione', etichetta: 'Cliente', valore: (c) => c.denominazione },
  { chiave: 'categoria', etichetta: 'Categoria', valore: (c) => etichettaCategoria(c.categoria) },
  { chiave: 'comune', etichetta: 'Comune', valore: (c) => c.comune ?? '' },
  { chiave: 'telefono', etichetta: 'Telefono', valore: (c) => c.cellulare ?? c.telefono ?? '' },
  { chiave: 'email', etichetta: 'Email', valore: (c) => c.email ?? '', soloSchermoLargo: true },
  {
    chiave: 'fiscale',
    etichetta: 'P.IVA o codice fiscale',
    valore: (c) => c.partita_iva ?? c.codice_fiscale ?? '',
    soloSchermoLargo: true,
  },
]

const confronto = new Intl.Collator('it', { sensitivity: 'base', numeric: true })

/** Testo su cui si cerca: nome, comune, dati fiscali, recapiti, referente, codice Levante. */
function testoRicerca(c: Cliente): string {
  return [
    c.denominazione,
    c.comune,
    c.partita_iva,
    c.codice_fiscale,
    c.telefono,
    c.cellulare,
    c.email,
    c.pec,
    c.referente,
    c.codice_esterno,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

export function ClientiElenco() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const [selezionati, setSelezionati] = useState<Set<string>>(new Set())
  const [nuovaCategoria, setNuovaCategoria] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)
  const naviga = useNavigate()

  const ricerca = parametri.get('q') ?? ''
  const categoria = parametri.get('categoria') ?? ''
  const archiviati = parametri.get('archiviati') === '1'
  const controllo = (parametri.get('controllo') ?? '') as Controllo | ''
  const ordine = parametri.get('ordine') ?? 'denominazione'
  const discendente = parametri.get('verso') === 'giu'

  const carica = useCallback(async () => {
    try {
      setLettura({ stato: 'pronto', clienti: await caricaClienti() })
    } catch (errore) {
      setLettura({ stato: 'errore', messaggio: (errore as Error).message })
    }
  }, [])

  useEffect(() => {
    void carica()
  }, [carica])

  function cambiaParametro(nome: string, valore: string) {
    setParametri(
      (attuali) => {
        const nuovi = new URLSearchParams(attuali)
        if (valore) nuovi.set(nome, valore)
        else nuovi.delete(nome)
        return nuovi
      },
      { replace: true },
    )
    setSelezionati(new Set())
  }

  function cambiaOrdine(chiave: string) {
    setParametri(
      (attuali) => {
        const nuovi = new URLSearchParams(attuali)
        const stessa = (attuali.get('ordine') ?? 'denominazione') === chiave
        nuovi.set('ordine', chiave)
        if (stessa && attuali.get('verso') !== 'giu') nuovi.set('verso', 'giu')
        else nuovi.delete('verso')
        return nuovi
      },
      { replace: true },
    )
  }

  const clienti = lettura.stato === 'pronto' ? lettura.clienti : []
  const doppioni = useMemo(() => trovaDoppioni(clienti.filter((c) => !c.archiviato)), [clienti])

  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    const filtrati = clienti.filter((c) => {
      if (!archiviati && c.archiviato) return false
      if (categoria && c.categoria !== categoria) return false
      if (controllo === 'senza-piva' && !(eAzienda(c.categoria) && !c.partita_iva)) return false
      if (controllo === 'senza-recapiti' && haRecapiti(c)) return false
      if (controllo === 'dati-non-validi' && avvisiCliente(c).filter((a) => a !== 'Azienda senza partita IVA').length === 0)
        return false
      if (controllo === 'doppioni' && !doppioni.has(c.id)) return false
      if (parole.length) {
        const testo = testoRicerca(c)
        const testoCifre = testo.replace(/[^\d ]/g, '')
        if (!parole.every((p) => testo.includes(p) || (/^\d+$/.test(p) && testoCifre.includes(p)))) return false
      }
      return true
    })
    const colonna = COLONNE.find((c) => c.chiave === ordine) ?? COLONNE[0]
    return filtrati.sort((a, b) => {
      const va = colonna.valore(a)
      const vb = colonna.valore(b)
      // I valori vuoti vanno sempre in fondo.
      if (!va && vb) return 1
      if (va && !vb) return -1
      const r = confronto.compare(va, vb)
      if (r) return discendente ? -r : r
      return confronto.compare(a.denominazione, b.denominazione)
    })
  }, [clienti, ricerca, categoria, archiviati, controllo, ordine, discendente, doppioni])

  const archiviatiNascosti = archiviati ? 0 : clienti.filter((c) => c.archiviato).length
  const idSelezionati = visibili.filter((c) => selezionati.has(c.id)).map((c) => c.id)
  const tuttiSelezionati = visibili.length > 0 && idSelezionati.length === visibili.length

  function selezionaTutti() {
    setSelezionati(tuttiSelezionati ? new Set() : new Set(visibili.map((c) => c.id)))
  }

  function selezionaUno(id: string) {
    setSelezionati((attuali) => {
      const nuovi = new Set(attuali)
      if (nuovi.has(id)) nuovi.delete(id)
      else nuovi.add(id)
      return nuovi
    })
  }

  async function applica(modifiche: Parameters<typeof aggiornaClienti>[1], descrizione: string) {
    setInCorso(true)
    setEsito(null)
    try {
      await aggiornaClienti(idSelezionati, modifiche)
      setEsito({ tipo: 'ok', testo: `${descrizione}: ${idSelezionati.length} ${idSelezionati.length === 1 ? 'cliente' : 'clienti'}.` })
      setSelezionati(new Set())
      setNuovaCategoria('')
      await carica()
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  async function esporta() {
    setEsito(null)
    try {
      await esportaClienti(visibili, nomeFileExport())
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Export non riuscito: ${(errore as Error).message}` })
    }
  }

  const filtriAttivi = Boolean(ricerca || categoria || controllo || archiviati)

  return (
    <>
      <IntestazionePagina titolo="Clienti" guida="uso/03-clienti">
        <Link to="/clienti/importa" className="pulsante pulsante--secondario">
          Importa
        </Link>
        <button
          type="button"
          className="pulsante pulsante--secondario"
          onClick={() => void esporta()}
          disabled={visibili.length === 0}
          title="Scarica in Excel i clienti che vedi nell'elenco"
        >
          Esporta
        </button>
        <Link to="/clienti/nuovo" className="pulsante pulsante--primario">
          Nuovo cliente
        </Link>
      </IntestazionePagina>

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Nome, comune, P.IVA, codice fiscale, telefono"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Categoria</span>
              <select value={categoria} onChange={(e) => cambiaParametro('categoria', e.target.value)}>
                <option value="">Tutte</option>
                {CATEGORIE.map((c) => (
                  <option key={c.valore} value={c.valore}>
                    {c.etichetta}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Controlli</span>
              <select value={controllo} onChange={(e) => cambiaParametro('controllo', e.target.value)}>
                <option value="">Nessuno</option>
                {Object.entries(CONTROLLI).map(([valore, etichetta]) => (
                  <option key={valore} value={valore}>
                    {etichetta}
                  </option>
                ))}
              </select>
            </label>
            <label className="spunta filtri__spunta">
              <input
                type="checkbox"
                checked={archiviati}
                onChange={(e) => cambiaParametro('archiviati', e.target.checked ? '1' : '')}
              />
              Mostra archiviati
            </label>
          </div>
          {lettura.stato === 'pronto' && clienti.length > 0 && (
            <>
              <div className="riepilogo">
                <p>
                  <strong>{visibili.length}</strong> {visibili.length === 1 ? 'cliente' : 'clienti'}
                  {archiviatiNascosti > 0 && <span className="testo-tenue"> · {archiviatiNascosti} archiviati nascosti</span>}
                </p>
                {filtriAttivi && (
                  <button type="button" className="collegamento" onClick={() => setParametri({}, { replace: true })}>
                    Togli i filtri
                  </button>
                )}
              </div>

              {idSelezionati.length > 0 && (
                <div className="barra-selezione" role="region" aria-label="Azioni sui clienti selezionati">
                  <strong>{idSelezionati.length} selezionati</strong>
                  <label className="barra-selezione__gruppo">
                    <span className="nascosto">Nuova categoria</span>
                    <select value={nuovaCategoria} onChange={(e) => setNuovaCategoria(e.target.value)} disabled={inCorso}>
                      <option value="">Cambia categoria in...</option>
                      {CATEGORIE.map((c) => (
                        <option key={c.valore} value={c.valore}>
                          {c.etichetta}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="pulsante pulsante--primario"
                    disabled={!nuovaCategoria || inCorso}
                    onClick={() => void applica({ categoria: nuovaCategoria }, `Categoria cambiata in ${etichettaCategoria(nuovaCategoria)}`)}
                  >
                    Applica
                  </button>
                  <button
                    type="button"
                    className="pulsante pulsante--secondario"
                    disabled={inCorso}
                    onClick={() => void applica({ archiviato: true }, 'Archiviati')}
                  >
                    Archivia
                  </button>
                  {archiviati && (
                    <button
                      type="button"
                      className="pulsante pulsante--secondario"
                      disabled={inCorso}
                      onClick={() => void applica({ archiviato: false }, 'Ripristinati')}
                    >
                      Ripristina
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </ControlliElenco>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere i clienti: {lettura.messaggio}
          </p>
        )}

        {lettura.stato === 'pronto' && clienti.length === 0 && (
          <div className="vuoto">
            <p>Non ci sono ancora clienti. Aggiungili uno alla volta oppure importali da un file Excel o CSV.</p>
          </div>
        )}

        {lettura.stato === 'pronto' && clienti.length > 0 && (
          <>
            {visibili.length === 0 ? (
              <p className="testo-tenue">Nessun cliente corrisponde ai filtri.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--elenco">
                  <thead>
                    <tr>
                      <th className="colonna-spunta">
                        <input
                          type="checkbox"
                          aria-label="Seleziona tutti i clienti dell'elenco"
                          checked={tuttiSelezionati}
                          onChange={selezionaTutti}
                        />
                      </th>
                      <th className="numero colonna-posizione">#</th>
                      {COLONNE.map((colonna) => {
                        const attiva = ordine === colonna.chiave
                        return (
                          <th
                            key={colonna.chiave}
                            className={colonna.soloSchermoLargo ? 'solo-schermo-largo' : undefined}
                            aria-sort={attiva ? (discendente ? 'descending' : 'ascending') : undefined}
                          >
                            <button type="button" className="ordina" onClick={() => cambiaOrdine(colonna.chiave)}>
                              {colonna.etichetta}
                              <span className="ordina__freccia" aria-hidden="true">
                                {attiva ? (discendente ? '↓' : '↑') : ''}
                              </span>
                            </button>
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {visibili.map((c, i) => (
                      <tr
                        key={c.id}
                        className={c.archiviato ? 'riga--archiviata' : undefined}
                        onClick={() => naviga(`/clienti/${c.id}`)}
                      >
                        <td className="colonna-spunta" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Seleziona ${c.denominazione}`}
                            checked={selezionati.has(c.id)}
                            onChange={() => selezionaUno(c.id)}
                          />
                        </td>
                        <td className="numero colonna-posizione">{i + 1}</td>
                        <td>
                          <Link to={`/clienti/${c.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                            {c.denominazione}
                          </Link>
                          {c.archiviato && <span className="etichetta etichetta--spazio">Archiviato</span>}
                          {c.referente && <span className="sotto">{c.referente}</span>}
                        </td>
                        <td>
                          <span className="etichetta">{etichettaCategoria(c.categoria)}</span>
                        </td>
                        <td className="non-a-capo">
                          {c.comune}
                          {c.provincia && <span className="testo-tenue"> ({c.provincia})</span>}
                        </td>
                        <td className="non-a-capo">{c.cellulare ?? c.telefono}</td>
                        <td className="solo-schermo-largo">{c.email}</td>
                        <td className="non-a-capo solo-schermo-largo">{c.partita_iva ?? c.codice_fiscale}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData } from '../lib/formato'
import {
  caricaLavori,
  classeStato,
  CONTROLLI,
  controlliElenco,
  etichettaModalita,
  etichettaStato,
  etichettaTipo,
  normalizzaCodiceCercato,
  ordineStato,
  riepilogoPratiche,
  STATI,
  STATI_APERTI,
  TIPI,
  type Controllo,
  type LavoroElenco,
} from '../lib/lavori'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; lavori: LavoroElenco[] }
  | { stato: 'errore'; messaggio: string }

interface Colonna {
  chiave: string
  etichetta: string
  confronta: (a: LavoroElenco, b: LavoroElenco) => number
  soloSchermoLargo?: boolean
}

const testi = new Intl.Collator('it', { sensitivity: 'base', numeric: true })

function perTesto(valore: (l: LavoroElenco) => string | null | undefined) {
  return (a: LavoroElenco, b: LavoroElenco) => {
    const va = valore(a) ?? ''
    const vb = valore(b) ?? ''
    // I valori vuoti vanno sempre in fondo.
    if (!va && vb) return 1
    if (va && !vb) return -1
    return testi.compare(va, vb)
  }
}

const perNumero = (a: LavoroElenco, b: LavoroElenco) => a.anno - b.anno || a.progressivo - b.progressivo

const COLONNE: Colonna[] = [
  { chiave: 'numero', etichetta: 'N.', confronta: perNumero },
  { chiave: 'titolo', etichetta: 'Lavoro', confronta: perTesto((l) => l.titolo) },
  { chiave: 'cliente', etichetta: 'Cliente', confronta: perTesto((l) => l.cliente?.denominazione) },
  { chiave: 'luogo', etichetta: 'Luogo dei lavori', confronta: perTesto((l) => [l.comune, l.indirizzo].filter(Boolean).join(' ')) },
  { chiave: 'stato', etichetta: 'Stato', confronta: (a, b) => ordineStato(a.stato) - ordineStato(b.stato) },
  { chiave: 'inizio', etichetta: 'Inizio', confronta: perTesto((l) => l.data_inizio), soloSchermoLargo: true },
]

/** Testo su cui si cerca: numero, titolo, cliente, luogo, nomi dei rapportini, descrizione. */
function testoRicerca(l: LavoroElenco): string {
  return [
    l.codice,
    l.titolo,
    l.cliente?.denominazione,
    l.indirizzo,
    l.comune,
    ...l.nomi_rapportini,
    l.descrizione,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

export function LavoriElenco() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const naviga = useNavigate()

  const ricerca = parametri.get('q') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const stato = parametri.get('stato') ?? ''
  const controllo = (parametri.get('controllo') ?? '') as Controllo | ''
  const cliente = parametri.get('cliente') ?? ''
  const ordine = parametri.get('ordine') ?? 'numero'
  // Il numero si ordina dal più recente, le altre colonne dalla A alla Z.
  const discendente = (parametri.get('verso') ?? (ordine === 'numero' ? 'giu' : 'su')) === 'giu'

  const carica = useCallback(async () => {
    try {
      setLettura({ stato: 'pronto', lavori: await caricaLavori() })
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
  }

  function cambiaOrdine(chiave: string) {
    setParametri(
      (attuali) => {
        const nuovi = new URLSearchParams(attuali)
        const stessa = (attuali.get('ordine') ?? 'numero') === chiave
        nuovi.set('ordine', chiave)
        nuovi.set('verso', stessa ? (discendente ? 'su' : 'giu') : chiave === 'numero' ? 'giu' : 'su')
        return nuovi
      },
      { replace: true },
    )
  }

  const lavori = lettura.stato === 'pronto' ? lettura.lavori : []
  const nomeCliente = useMemo(() => {
    if (!cliente) return ''
    for (const l of lavori) if (l.cliente?.id === cliente) return l.cliente.denominazione
    return 'cliente scelto'
  }, [lavori, cliente])

  const visibili = useMemo(() => {
    const parole = ricerca
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => normalizzaCodiceCercato(p) ?? p)
    const filtrati = lavori.filter((l) => {
      if (tipo && l.tipo !== tipo) return false
      if (stato === 'aperti' && !STATI_APERTI.includes(l.stato)) return false
      if (stato && stato !== 'aperti' && l.stato !== stato) return false
      if (cliente && l.cliente_id !== cliente) return false
      if (controllo && !controlliElenco(l).includes(controllo)) return false
      if (parole.length) {
        const testo = testoRicerca(l)
        if (!parole.every((p) => testo.includes(p))) return false
      }
      return true
    })
    const colonna = COLONNE.find((c) => c.chiave === ordine) ?? COLONNE[0]
    return filtrati.sort((a, b) => {
      const r = colonna.confronta(a, b)
      if (r) return discendente ? -r : r
      return perNumero(b, a)
    })
  }, [lavori, ricerca, tipo, stato, cliente, controllo, ordine, discendente])

  const filtriAttivi = Boolean(ricerca || tipo || stato || controllo || cliente)
  const nuovoLavoro = cliente ? `/lavori/nuovo?cliente=${cliente}` : '/lavori/nuovo'

  return (
    <>
      <IntestazionePagina titolo="Cantieri e interventi" guida="uso/04-lavori">
        <Link to={`${nuovoLavoro}${cliente ? '&' : '?'}tipo=intervento`} className="pulsante pulsante--secondario">
          Nuovo intervento
        </Link>
        <Link to={nuovoLavoro} className="pulsante pulsante--primario">
          Nuovo cantiere
        </Link>
      </IntestazionePagina>

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri filtri--lavori">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Numero, titolo, cliente, via, comune"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Tutti</option>
                {TIPI.map((t) => (
                  <option key={t.valore} value={t.valore}>
                    {t.etichetta === 'Cantiere' ? 'Cantieri' : 'Interventi'}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Stato</span>
              <select value={stato} onChange={(e) => cambiaParametro('stato', e.target.value)}>
                <option value="">Tutti</option>
                <option value="aperti">Aperti, da sopralluogo a in corso</option>
                {STATI.map((s) => (
                  <option key={s.valore} value={s.valore}>
                    {s.etichetta}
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
          </div>
          {lettura.stato === 'pronto' && lavori.length > 0 && (
            <>
              <div className="riepilogo">
                <p>
                  <strong>{visibili.length}</strong> {visibili.length === 1 ? 'lavoro' : 'lavori'}
                </p>
                {filtriAttivi && (
                  <button type="button" className="collegamento" onClick={() => setParametri({}, { replace: true })}>
                    Togli i filtri
                  </button>
                )}
              </div>
            </>
          )}
        </ControlliElenco>

        {cliente && (
          <p className="filtro-attivo">
            Lavori di <Link to={`/clienti/${cliente}`}>{nomeCliente}</Link>.{' '}
            <button type="button" className="collegamento" onClick={() => cambiaParametro('cliente', '')}>
              Mostra tutti i clienti
            </button>
          </p>
        )}

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere i lavori: {lettura.messaggio}
          </p>
        )}

        {lettura.stato === 'pronto' && lavori.length === 0 && (
          <div className="vuoto">
            <p>Non ci sono ancora cantieri o interventi. Creali da qui o dalla scheda del cliente.</p>
          </div>
        )}

        {lettura.stato === 'pronto' && lavori.length > 0 && (
          <>
            {visibili.length === 0 ? (
              <p className="testo-tenue">Nessun lavoro corrisponde ai filtri.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--elenco">
                  <thead>
                    <tr>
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
                    {visibili.map((l, i) => {
                      const avvisi = controlliElenco(l).filter((c) => c !== 'pratiche-aperte' && c !== 'pratiche-dati-mancanti')
                      const pratiche = riepilogoPratiche(l.certificazioni)
                      return (
                        <tr key={l.id} onClick={() => naviga(`/lavori/${l.id}`)}>
                          <td className="numero colonna-posizione">{i + 1}</td>
                          <td className="non-a-capo">
                            <Link to={`/lavori/${l.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                              {l.codice}
                            </Link>
                          </td>
                          <td>
                            {l.titolo}
                            <span className="sotto">
                              {etichettaTipo(l.tipo)}, {etichettaModalita(l.modalita).toLowerCase()}
                            </span>
                            {avvisi.length > 0 && (
                              <span className="sotto sotto--avviso">{avvisi.map((a) => CONTROLLI[a]).join(', ')}</span>
                            )}
                          </td>
                          <td>{l.cliente?.denominazione}</td>
                          <td>
                            {l.indirizzo ?? <span className="testo-tenue">Via mancante</span>}
                            <span className="sotto">
                              {l.comune ?? 'Comune mancante'}
                              {l.provincia && ` (${l.provincia})`}
                            </span>
                          </td>
                          <td>
                            <span className={classeStato(l.stato)}>{etichettaStato(l.stato)}</span>
                            {pratiche.aperte > 0 && (
                              <span className={pratiche.conMancanti > 0 ? 'sotto sotto--avviso' : 'sotto'}>
                                {pratiche.aperte} {pratiche.aperte === 1 ? 'pratica aperta' : 'pratiche aperte'}
                                {pratiche.conMancanti > 0 && `, a ${pratiche.conMancanti} mancano dati`}
                              </span>
                            )}
                          </td>
                          <td className="non-a-capo solo-schermo-largo">{l.data_inizio && formattaData(l.data_inizio)}</td>
                        </tr>
                      )
                    })}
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

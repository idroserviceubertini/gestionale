import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { oggiInItalia } from '../lib/articoli'
import { formattaData } from '../lib/formato'
import {
  CERTIFICAZIONI,
  classeStato,
  etichettaStato,
  normalizzaCodiceCercato,
  situazionePratica,
  statiPratica,
  titoloPratica,
} from '../lib/lavori'
import { supabase, type Riga } from '../lib/supabase'

type Pratica = Riga<'certificazioni'> & {
  lavoro: {
    id: string
    codice: string | null
    titolo: string
    stato: string
    comune: string | null
    cliente: { id: string; denominazione: string } | null
  } | null
}

type Esito = { tipo: 'ok' | 'errore'; testo: string } | null

const PAGINA = 1000

async function caricaPratiche(): Promise<Pratica[]> {
  const tutte: Pratica[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('certificazioni')
      .select('*, lavoro:lavori(id, codice, titolo, stato, comune, cliente:clienti(id, denominazione))')
      .order('creato_il')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutte.push(...(data as unknown as Pratica[]))
    if (data.length < PAGINA) return tutte
  }
}

const NOMI_STATO: Record<string, string> = {
  da_fare: 'da rilasciare o caricare',
  fatta: 'rilasciata o caricata sul portale',
  consegnata: 'consegnata',
}

const SITUAZIONI = [
  { valore: '', etichetta: 'Da fare' },
  { valore: 'consegnare', etichetta: 'Rilasciate, da consegnare' },
  { valore: 'chiuse', etichetta: 'Chiuse' },
  { valore: 'tutte', etichetta: 'Tutte' },
] as const

/** In che punto è la pratica, per i filtri: da fare, rilasciata da consegnare, chiusa. */
function fase(p: Pratica): 'da_fare' | 'consegnare' | 'chiusa' {
  if (p.stato === 'da_fare') return 'da_fare'
  if (p.stato === 'fatta' && p.tipo !== 'estensione_garanzia') return 'consegnare'
  return 'chiusa'
}

function testoRicerca(p: Pratica): string {
  return [p.lavoro?.codice, p.lavoro?.titolo, p.lavoro?.cliente?.denominazione, p.lavoro?.comune, titoloPratica(p.tipo, p.variante), p.note]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/** Tutte le certificazioni e pratiche ancora da fare, con cosa manca per rilasciarle, anche sui lavori già incassati. */
export function CertificazioniElenco() {
  const [parametri, setParametri] = useSearchParams()
  const ricerca = parametri.get('q') ?? ''
  const situazione = parametri.get('situazione') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const soloMancanti = parametri.get('mancanti') === '1'

  const [pratiche, setPratiche] = useState<Pratica[] | null>(null)
  const [errore, setErrore] = useState('')
  const [versione, setVersione] = useState(0)
  const [scelte, setScelte] = useState<Set<string>>(new Set())
  const [dataScelte, setDataScelte] = useState(oggiInItalia())
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  useEffect(() => {
    let attivo = true
    caricaPratiche().then(
      (p) => attivo && setPratiche(p),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [versione])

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

  const visibili = useMemo(() => {
    const parole = ricerca
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => normalizzaCodiceCercato(p) ?? p)
    return (pratiche ?? [])
      .filter((p) => {
        const f = fase(p)
        if (situazione === '' && f !== 'da_fare') return false
        if (situazione === 'consegnare' && f !== 'consegnare') return false
        if (situazione === 'chiuse' && f !== 'chiusa') return false
        if (tipo && p.tipo !== tipo) return false
        if (soloMancanti && situazionePratica(p).mancanti.length === 0) return false
        if (parole.length) {
          const testo = testoRicerca(p)
          if (!parole.every((x) => testo.includes(x))) return false
        }
        return true
      })
      .sort((a, b) => (a.lavoro?.codice ?? '').localeCompare(b.lavoro?.codice ?? '') || a.creato_il.localeCompare(b.creato_il))
  }, [pratiche, ricerca, situazione, tipo, soloMancanti])

  const conteggi = useMemo(() => {
    const c = { daFare: 0, conMancanti: 0, pronte: 0, consegnare: 0 }
    for (const p of pratiche ?? []) {
      const f = fase(p)
      if (f === 'da_fare') {
        c.daFare++
        if (situazionePratica(p).mancanti.length > 0) c.conMancanti++
        else c.pronte++
      }
      if (f === 'consegnare') c.consegnare++
    }
    return c
  }, [pratiche])

  const scelteVisibili = visibili.filter((p) => scelte.has(p.id))
  const daRilasciare = scelteVisibili.filter((p) => p.stato === 'da_fare')
  const daConsegnare = scelteVisibili.filter((p) => p.tipo !== 'estensione_garanzia' && p.stato !== 'consegnata')
  const tutteScelte = visibili.length > 0 && scelteVisibili.length === visibili.length
  const filtriAttivi = Boolean(ricerca || situazione || tipo || soloMancanti)

  async function cambiaStato(ids: string[], stato: string, data: string | null) {
    if (ids.length === 0) return
    setInCorso(true)
    setEsito(null)
    const modifiche = data ? { stato, data } : { stato }
    const { error } = await supabase.from('certificazioni').update(modifiche).in('id', ids)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non salvata: ${error.message}` })
    setEsito({ tipo: 'ok', testo: `${ids.length === 1 ? 'Pratica aggiornata' : `${ids.length} pratiche aggiornate`}: ${NOMI_STATO[stato] ?? stato}.` })
    setScelte(new Set())
    setVersione((v) => v + 1)
  }

  return (
    <>
      <IntestazionePagina titolo="Certificazioni" guida="uso/08-fatture-e-certificazioni" />

      {pratiche && (
        <section className="scheda">
          <div className="cifre">
            <div className="cifra">
              <span className="cifra__etichetta">Da fare</span>
              <span className="cifra__valore">{conteggi.daFare}</span>
            </div>
            <div className="cifra">
              <span className="cifra__etichetta">Pronte</span>
              <span className="cifra__valore">{conteggi.pronte}</span>
              <span className="cifra__nota">Hanno tutti i dati</span>
            </div>
            <div className="cifra">
              <span className="cifra__etichetta">Mancano dati</span>
              <span className="cifra__valore">{conteggi.conMancanti}</span>
            </div>
            <div className="cifra">
              <span className="cifra__etichetta">Rilasciate da consegnare</span>
              <span className="cifra__valore">{conteggi.consegnare}</span>
            </div>
          </div>
        </section>
      )}

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri filtri--lavori">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Numero o titolo del lavoro, cliente, comune"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Situazione</span>
              <select value={situazione} onChange={(e) => cambiaParametro('situazione', e.target.value)}>
                {SITUAZIONI.map((s) => (
                  <option key={s.valore} value={s.valore}>
                    {s.etichetta}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Tutti</option>
                {CERTIFICAZIONI.map((c) => (
                  <option key={c.valore} value={c.valore}>
                    {c.etichetta}
                  </option>
                ))}
              </select>
            </label>
            <label className="spunta">
              <input type="checkbox" checked={soloMancanti} onChange={(e) => cambiaParametro('mancanti', e.target.checked ? '1' : '')} />
              Solo con dati mancanti
            </label>
          </div>
          {pratiche && pratiche.length > 0 && (
            <div className="riepilogo">
              <p>
                <strong>{visibili.length}</strong> {visibili.length === 1 ? 'pratica' : 'pratiche'}
              </p>
              {filtriAttivi && (
                <button type="button" className="collegamento" onClick={() => setParametri({}, { replace: true })}>
                  Togli i filtri
                </button>
              )}
            </div>
          )}
        </ControlliElenco>

        {errore && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere certificazioni e pratiche: {errore}
          </p>
        )}
        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}
        {pratiche === null && !errore && <Caricamento />}
        {pratiche && pratiche.length === 0 && (
          <div className="vuoto">
            <p>
              Nessuna certificazione o pratica segnata. Si aggiungono dalla scheda del lavoro, nella parte Certificazioni e
              pratiche.
            </p>
          </div>
        )}

        {pratiche && pratiche.length > 0 && (
          <>
            <div className="incasso-scelte">
              <label className="campo">
                <span>Data</span>
                <input type="date" value={dataScelte} onChange={(e) => setDataScelte(e.target.value)} />
              </label>
              <button
                type="button"
                className="pulsante pulsante--secondario"
                disabled={inCorso || daRilasciare.length === 0}
                onClick={() =>
                  void cambiaStato(
                    daRilasciare.map((p) => p.id),
                    'fatta',
                    dataScelte || null,
                  )
                }
              >
                Segna rilasciate{daRilasciare.length > 0 ? ` (${daRilasciare.length})` : ''}
              </button>
              <button
                type="button"
                className="pulsante pulsante--secondario"
                disabled={inCorso || daConsegnare.length === 0}
                onClick={() =>
                  void cambiaStato(
                    daConsegnare.map((p) => p.id),
                    'consegnata',
                    dataScelte || null,
                  )
                }
              >
                Segna consegnate{daConsegnare.length > 0 ? ` (${daConsegnare.length})` : ''}
              </button>
            </div>
            {visibili.length === 0 ? (
              <p className="testo-tenue">Nessuna pratica corrisponde ai filtri.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--compatta">
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Scegli tutte"
                          checked={tutteScelte}
                          onChange={() => setScelte(tutteScelte ? new Set() : new Set(visibili.map((p) => p.id)))}
                        />
                      </th>
                      <th className="numero colonna-posizione">#</th>
                      <th>Pratica</th>
                      <th>Lavoro</th>
                      <th>Stato del lavoro</th>
                      <th>Data</th>
                      <th>Stato</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibili.map((p, i) => {
                      const s = situazionePratica(p)
                      const stati = statiPratica(p.tipo)
                      return (
                        <tr key={p.id}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Scegli ${titoloPratica(p.tipo, p.variante)} di ${p.lavoro?.codice ?? ''}`}
                              checked={scelte.has(p.id)}
                              onChange={() =>
                                setScelte((attuali) => {
                                  const nuove = new Set(attuali)
                                  if (nuove.has(p.id)) nuove.delete(p.id)
                                  else nuove.add(p.id)
                                  return nuove
                                })
                              }
                            />
                          </td>
                          <td className="numero colonna-posizione">{i + 1}</td>
                          <td>
                            <span className="forte">{titoloPratica(p.tipo, p.variante)}</span>{' '}
                            <span className={s.classe}>{s.testo}</span>
                            {s.mancanti.length > 0 && <span className="sotto sotto--avviso">Manca: {s.mancanti.join(', ')}.</span>}
                            {p.file_url && (
                              <span className="sotto">
                                <a href={p.file_url} target="_blank" rel="noopener noreferrer">
                                  Apri il file
                                </a>
                              </span>
                            )}
                            {p.note && <span className="sotto">{p.note}</span>}
                          </td>
                          <td>
                            {p.lavoro && (
                              <>
                                <Link to={`/lavori/${p.lavoro.id}`}>{p.lavoro.codice}</Link> {p.lavoro.titolo}
                                <span className="sotto">
                                  {p.lavoro.cliente?.denominazione}
                                  {p.lavoro.comune && `, ${p.lavoro.comune}`}
                                </span>
                              </>
                            )}
                          </td>
                          <td>
                            {p.lavoro && <span className={classeStato(p.lavoro.stato)}>{etichettaStato(p.lavoro.stato)}</span>}
                          </td>
                          <td className="non-a-capo">{p.data ? formattaData(p.data) : ''}</td>
                          <td>
                            <select
                              aria-label={`Stato di ${titoloPratica(p.tipo, p.variante)} di ${p.lavoro?.codice ?? ''}`}
                              value={p.stato}
                              disabled={inCorso}
                              onChange={(e) =>
                                void cambiaStato(
                                  [p.id],
                                  e.target.value,
                                  e.target.value !== 'da_fare' && !p.data ? oggiInItalia() : null,
                                )
                              }
                            >
                              {stati.map((x) => (
                                <option key={x.valore} value={x.valore}>
                                  {x.etichetta}
                                </option>
                              ))}
                              {!stati.some((x) => x.valore === p.stato) && <option value={p.stato}>{p.stato}</option>}
                            </select>
                          </td>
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

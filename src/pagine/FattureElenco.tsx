import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { SchedeFatturare } from '../componenti/SchedeFatturare'
import { oggiInItalia } from '../lib/articoli'
import {
  caricaFatture,
  etichettaTipoFattura,
  giorniTra,
  linkNuovaFattura,
  testoAttesa,
  testoIncasso,
  TIPI_FATTURA,
  type FatturaElenco,
} from '../lib/fatture'
import { formattaData, formattaEuro } from '../lib/formato'
import { supabase } from '../lib/supabase'

type Esito = { tipo: 'ok' | 'errore'; testo: string } | null

function testoRicerca(f: FatturaElenco): string {
  return [f.numero, f.cliente?.denominazione, f.note, ...f.fatture_lavori.flatMap((fl) => [fl.lavoro?.codice, fl.lavoro?.titolo])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/** Registro delle fatture emesse, con gli incassi: si segnano incassate anche più fatture insieme. */
export function FattureElenco() {
  const [parametri, setParametri] = useSearchParams()
  const oggi = oggiInItalia()
  const annoCorrente = Number(oggi.slice(0, 4))
  const testoAnno = parametri.get('anno')
  const anno = testoAnno === null ? annoCorrente : Number(testoAnno) || 0
  const ricerca = parametri.get('q') ?? ''
  const incasso = parametri.get('incasso') ?? ''
  const tipo = parametri.get('tipo') ?? ''

  const [fatture, setFatture] = useState<FatturaElenco[] | null>(null)
  const [errore, setErrore] = useState('')
  const [versione, setVersione] = useState(0)
  const [scelte, setScelte] = useState<Set<string>>(new Set())
  const [dataIncasso, setDataIncasso] = useState(oggi)
  const [lavoriIncassati, setLavoriIncassati] = useState(true)
  const [inCorso, setInCorso] = useState(false)
  const posizione = useLocation()
  const [esito, setEsito] = useState<Esito>((posizione.state as { esito?: Esito } | null)?.esito ?? null)
  const naviga = useNavigate()

  useEffect(() => {
    let attivo = true
    setFatture(null)
    setErrore('')
    caricaFatture(anno).then(
      (f) => attivo && setFatture(f),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [anno, versione])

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
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    return (fatture ?? []).filter((f) => {
      if (incasso === 'da' && f.incassata) return false
      if (incasso === 'fatto' && !f.incassata) return false
      if (tipo && f.tipo !== tipo) return false
      if (parole.length) {
        const testo = testoRicerca(f)
        if (!parole.every((p) => testo.includes(p))) return false
      }
      return true
    })
  }, [fatture, ricerca, incasso, tipo])

  const scelteVisibili = visibili.filter((f) => scelte.has(f.id))
  const daSegnare = scelteVisibili.filter((f) => !f.incassata)
  const tutteScelte = visibili.length > 0 && scelteVisibili.length === visibili.length
  const imponibile = visibili.reduce((t, f) => t + f.imponibile, 0)
  const incassato = visibili.filter((f) => f.incassata).reduce((t, f) => t + f.imponibile, 0)
  const anni = [...new Set([annoCorrente, annoCorrente - 1, annoCorrente - 2, ...(anno ? [anno] : [])])].sort((a, b) => b - a)
  const filtriAttivi = Boolean(ricerca || incasso || tipo || testoAnno !== null)

  const scegli = useCallback((id: string) => {
    setScelte((attuali) => {
      const nuove = new Set(attuali)
      if (nuove.has(id)) nuove.delete(id)
      else nuove.add(id)
      return nuove
    })
  }, [])

  async function segnaIncassate() {
    if (daSegnare.length === 0 || !dataIncasso) return
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase.rpc('segna_incasso', {
      p_fatture: daSegnare.map((f) => f.id),
      p_data: dataIncasso,
      p_lavori_incassati: lavoriIncassati,
    })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Incasso non segnato: ${error.message}` })
    const r = (data ?? {}) as { fatture?: number; lavori?: number }
    const quante = r.fatture ?? 0
    const lavori = r.lavori ?? 0
    setEsito({
      tipo: 'ok',
      testo:
        `${quante === 1 ? 'Segnata incassata 1 fattura' : `Segnate incassate ${quante} fatture`} il ${formattaData(dataIncasso)}.` +
        (lavori > 0 ? ` ${lavori === 1 ? '1 lavoro è passato' : `${lavori} lavori sono passati`} a Incassato.` : ''),
    })
    setScelte(new Set())
    setVersione((v) => v + 1)
  }

  return (
    <>
      <IntestazionePagina titolo="Da fatturare" guida="uso/08-fatture-e-certificazioni">
        <Link to={linkNuovaFattura(null)} className="pulsante pulsante--primario">
          Registra fattura
        </Link>
      </IntestazionePagina>
      <SchedeFatturare />

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri filtri--lavori">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Numero, cliente, lavoro"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Anno</span>
              <select value={anno} onChange={(e) => cambiaParametro('anno', e.target.value === String(annoCorrente) ? '' : e.target.value)}>
                {anni.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
                <option value={0}>Tutti gli anni</option>
              </select>
            </label>
            <label className="campo">
              <span>Incasso</span>
              <select value={incasso} onChange={(e) => cambiaParametro('incasso', e.target.value)}>
                <option value="">Tutte</option>
                <option value="da">Da incassare</option>
                <option value="fatto">Incassate</option>
              </select>
            </label>
            <label className="campo">
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Acconti e saldi</option>
                {TIPI_FATTURA.map((t) => (
                  <option key={t.valore} value={t.valore}>
                    {t.etichetta}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {fatture && fatture.length > 0 && (
            <div className="riepilogo">
              <p>
                <strong>{visibili.length}</strong> {visibili.length === 1 ? 'fattura' : 'fatture'}, imponibile{' '}
                <strong>{formattaEuro(imponibile)}</strong>, incassato {formattaEuro(incassato)}, da incassare{' '}
                <strong>{formattaEuro(imponibile - incassato)}</strong>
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
            Impossibile leggere le fatture: {errore}
          </p>
        )}
        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}
        {fatture === null && !errore && <Caricamento />}
        {fatture && fatture.length === 0 && (
          <div className="vuoto">
            <p>
              Nessuna fattura registrata {anno ? `nel ${anno}` : ''}. Le fatture si emettono con il programma di fatturazione; qui
              si registrano numero, data, importo e lavori coperti, partendo da{' '}
              <Link to="/da-fatturare">Da fatturare</Link> o dal pulsante Registra fattura.
            </p>
          </div>
        )}

        {fatture && fatture.length > 0 && (
          <>
            <div className="incasso-scelte">
              <label className="campo">
                <span>Data dell'incasso</span>
                <input type="date" value={dataIncasso} onChange={(e) => setDataIncasso(e.target.value)} />
              </label>
              <label className="spunta">
                <input type="checkbox" checked={lavoriIncassati} onChange={(e) => setLavoriIncassati(e.target.checked)} />
                Porta a Incassato i lavori pagati del tutto (tutte le loro fatture incassate e niente più da fatturare)
              </label>
              <button
                type="button"
                className="pulsante pulsante--secondario"
                disabled={daSegnare.length === 0 || !dataIncasso || inCorso}
                onClick={() => void segnaIncassate()}
              >
                {inCorso ? 'Salvataggio…' : `Segna incassate le scelte${daSegnare.length > 0 ? ` (${daSegnare.length})` : ''}`}
              </button>
            </div>
            {visibili.length === 0 ? (
              <p className="testo-tenue">Nessuna fattura corrisponde ai filtri.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--elenco tabella--compatta">
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Scegli tutte"
                          checked={tutteScelte}
                          onChange={() => setScelte(tutteScelte ? new Set() : new Set(visibili.map((f) => f.id)))}
                        />
                      </th>
                      <th className="numero colonna-posizione">#</th>
                      <th>Fattura</th>
                      <th>Cliente</th>
                      <th>Lavori</th>
                      <th className="numero">Imponibile</th>
                      <th className="numero">Con IVA</th>
                      <th>Incasso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibili.map((f, i) => (
                      <tr key={f.id} onClick={() => naviga(`/da-fatturare/fatture/${f.id}`)}>
                        <td onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Scegli la fattura ${f.numero}`}
                            checked={scelte.has(f.id)}
                            onChange={() => scegli(f.id)}
                          />
                        </td>
                        <td className="numero colonna-posizione">{i + 1}</td>
                        <td className="non-a-capo">
                          <Link to={`/da-fatturare/fatture/${f.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                            {f.numero}
                          </Link>
                          <span className="sotto">
                            {etichettaTipoFattura(f.tipo)} del {formattaData(f.data)}
                          </span>
                        </td>
                        <td>
                          {f.cliente && (
                            <Link to={`/clienti/${f.cliente.id}`} onClick={(e) => e.stopPropagation()}>
                              {f.cliente.denominazione}
                            </Link>
                          )}
                        </td>
                        <td>
                          {f.fatture_lavori.map((fl) => (
                            <span key={fl.lavoro_id} className="riga-lavoro">
                              <Link to={`/lavori/${fl.lavoro_id}`} onClick={(e) => e.stopPropagation()}>
                                {fl.lavoro?.codice}
                              </Link>{' '}
                              {fl.lavoro?.titolo}
                              {f.fatture_lavori.length > 1 && <span className="testo-tenue">, {formattaEuro(fl.imponibile)}</span>}
                            </span>
                          ))}
                        </td>
                        <td className="numero non-a-capo">{formattaEuro(f.imponibile)}</td>
                        <td className="numero non-a-capo">{f.totale === null ? '' : formattaEuro(f.totale)}</td>
                        <td className="non-a-capo">
                          <span className={f.incassata ? 'etichetta etichetta--ok' : 'etichetta etichetta--attesa'}>
                            {testoIncasso(f, formattaData)}
                          </span>
                          {!f.incassata && <span className="sotto">{testoAttesa(giorniTra(f.data, oggi))}</span>}
                        </td>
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

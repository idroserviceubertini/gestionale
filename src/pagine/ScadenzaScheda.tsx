import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Campo, Gruppo } from '../componenti/Modulo'
import { SceltaCliente } from '../componenti/SceltaCliente'
import { SceltaLavoro } from '../componenti/SceltaLavoro'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaAttrezzature, type AttrezzaturaElenco } from '../lib/attrezzature'
import { formattaData, formattaDataOra } from '../lib/formato'
import { caricaLavori, type LavoroElenco } from '../lib/lavori'
import {
  aggiungiMesi,
  caricaMezzi,
  caricaScadenza,
  caricaSuccessiva,
  eTipoFurgone,
  etichettaRicorrenza,
  infoSituazione,
  oggiInTesto,
  quandoScade,
  RICORRENZE,
  segnaFatta,
  situazione,
  TIPI_SCADENZA,
  type Mezzo,
  type Scadenza,
  type ScadenzaCompleta,
} from '../lib/scadenze'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'
import { useClienti } from '../lib/useClienti'
import { useImpostazioni } from '../lib/useImpostazioni'

interface Modulo {
  tipo: string
  titolo: string
  data_scadenza: string
  giorni_preavviso: string
  ricorrenza_mesi: string
  cliente_id: string
  lavoro_id: string
  mezzo_id: string
  attrezzatura_id: string
  note: string
}

const CAMPI_MODULO: (keyof Modulo)[] = [
  'tipo',
  'titolo',
  'data_scadenza',
  'giorni_preavviso',
  'ricorrenza_mesi',
  'cliente_id',
  'lavoro_id',
  'mezzo_id',
  'attrezzatura_id',
  'note',
]

function daScadenza(s: Scadenza): Modulo {
  return {
    tipo: s.tipo,
    titolo: s.titolo,
    data_scadenza: s.data_scadenza,
    giorni_preavviso: String(s.giorni_preavviso),
    ricorrenza_mesi: s.ricorrenza_mesi ? String(s.ricorrenza_mesi) : '',
    cliente_id: s.cliente_id ?? '',
    lavoro_id: s.lavoro_id ?? '',
    mezzo_id: s.mezzo_id ?? '',
    attrezzatura_id: s.attrezzatura_id ?? '',
    note: s.note ?? '',
  }
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; scadenza: ScadenzaCompleta | null; successiva: Pick<Scadenza, 'id' | 'data_scadenza' | 'fatta'> | null }
  | { stato: 'errore'; messaggio: string }

type Errori = Partial<Record<'titolo' | 'data_scadenza' | 'giorni_preavviso', string>>

export function ScadenzaScheda() {
  const { id } = useParams()
  const nuova = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const [parametri] = useSearchParams()
  const statoArrivo = posizione.state as { esito?: string } | null
  const impostazioni = useImpostazioni()
  const preavvisoPredefinito = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.giorni_preavviso_predefiniti : 30
  const clienti = useClienti()
  const [lavori, setLavori] = useState<LavoroElenco[] | null>(null)
  const [mezzi, setMezzi] = useState<Mezzo[]>([])
  const [attrezzature, setAttrezzature] = useState<AttrezzaturaElenco[]>([])
  const [lettura, setLettura] = useState<Lettura>(nuova ? { stato: 'pronto', scadenza: null, successiva: null } : { stato: 'caricamento' })
  const [letture, setLetture] = useState(0)
  const [modulo, setModulo] = useState<Modulo>(() => moduloNuovo())
  const [iniziale, setIniziale] = useState<Modulo>(() => moduloNuovo())
  const [provato, setProvato] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    statoArrivo?.esito ? { tipo: 'ok', testo: statoArrivo.esito } : null,
  )
  const [confermaElimina, setConfermaElimina] = useState(false)

  function moduloNuovo(): Modulo {
    const mezzo = parametri.get('mezzo') ?? ''
    return {
      tipo: parametri.get('tipo') ?? (mezzo ? 'mezzo_tagliando' : parametri.get('attrezzatura') ? 'taratura_strumento' : 'manutenzione_cliente'),
      titolo: '',
      data_scadenza: '',
      giorni_preavviso: '',
      ricorrenza_mesi: '',
      cliente_id: parametri.get('cliente') ?? '',
      lavoro_id: parametri.get('lavoro') ?? '',
      mezzo_id: mezzo,
      attrezzatura_id: parametri.get('attrezzatura') ?? '',
      note: '',
    }
  }

  useEffect(() => {
    caricaLavori().then(setLavori, () => setLavori([]))
    caricaMezzi().then(setMezzi, () => setMezzi([]))
    caricaAttrezzature().then(setAttrezzature, () => setAttrezzature([]))
  }, [])

  useEffect(() => {
    if (nuova) {
      const vuoto = moduloNuovo()
      setLettura({ stato: 'pronto', scadenza: null, successiva: null })
      setModulo(vuoto)
      setIniziale(vuoto)
      return
    }
    let attivo = true
    Promise.all([caricaScadenza(id), caricaSuccessiva(id)]).then(
      ([scadenza, successiva]) => {
        if (!attivo) return
        if (!scadenza) return setLettura({ stato: 'errore', messaggio: 'Scadenza non trovata: forse è stata eliminata.' })
        setLettura({ stato: 'pronto', scadenza, successiva })
        setModulo(daScadenza(scadenza))
        setIniziale(daScadenza(scadenza))
      },
      (errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }),
    )
    return () => {
      attivo = false
    }
  }, [id, nuova, letture])

  useEffect(() => {
    if (statoArrivo?.esito) setEsito({ tipo: 'ok', testo: statoArrivo.esito })
  }, [posizione.key])

  const modificato = CAMPI_MODULO.some((c) => modulo[c] !== iniziale[c])
  useAvvisoUscita(modificato)

  function cambia(campo: keyof Modulo, valore: string) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  const preavviso = modulo.giorni_preavviso.trim()
  const errori: Errori = {}
  if (!modulo.titolo.trim()) errori.titolo = 'Scrivi cosa scade, per esempio "Tagliando Ducato" o "Manutenzione caldaia".'
  if (!modulo.data_scadenza) errori.data_scadenza = 'Indica la data di scadenza.'
  if (preavviso && !/^\d{1,3}$/.test(preavviso)) errori.giorni_preavviso = 'Scrivi un numero di giorni, da 0 a 999.'
  const avvisoFurgone = eTipoFurgone(modulo.tipo) && !modulo.mezzo_id ? 'Per le scadenze dei furgoni scegli il furgone.' : null

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setProvato(true)
    if (Object.keys(errori).length > 0) return setEsito({ tipo: 'errore', testo: 'Controlla i campi segnati in rosso.' })
    const dati = {
      tipo: modulo.tipo,
      titolo: modulo.titolo.trim(),
      data_scadenza: modulo.data_scadenza,
      giorni_preavviso: preavviso ? Number(preavviso) : preavvisoPredefinito,
      ricorrenza_mesi: modulo.ricorrenza_mesi ? Number(modulo.ricorrenza_mesi) : null,
      cliente_id: modulo.cliente_id || null,
      lavoro_id: modulo.lavoro_id || null,
      mezzo_id: modulo.mezzo_id || null,
      attrezzatura_id: modulo.attrezzatura_id || null,
      note: modulo.note.trim() || null,
    }
    setInCorso(true)
    setEsito(null)
    if (nuova) {
      const { data, error } = await supabase.from('scadenze').insert(dati).select('id').single()
      setInCorso(false)
      if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
      setIniziale(modulo)
      naviga(`/scadenze/${data.id}`, { replace: true, state: { esito: 'Scadenza salvata.' } })
      return
    }
    const { error } = await supabase.from('scadenze').update(dati).eq('id', id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
    setProvato(false)
    setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    setLetture((n) => n + 1)
  }

  async function elimina() {
    if (!id) return
    setInCorso(true)
    const { error } = await supabase.from('scadenze').delete().eq('id', id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    setIniziale(modulo)
    naviga('/scadenze', { replace: true })
  }

  async function riapri() {
    if (!id) return
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('scadenze').update({ fatta: false, fatta_il: null }).eq('id', id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setEsito({ tipo: 'ok', testo: 'Scadenza riaperta.' })
    setLetture((n) => n + 1)
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Scadenza" guida="uso/09-scadenze" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/scadenze">Torna alle scadenze</Link>
        </p>
      </>
    )
  }

  const scadenza = lettura.scadenza
  const info = scadenza ? infoSituazione(situazione(scadenza)) : null
  const mostraErrore = (campo: keyof Errori) => (provato || (campo === 'giorni_preavviso' && preavviso) ? errori[campo] : undefined)

  return (
    <>
      <p className="briciole">
        <Link to="/scadenze">Scadenze</Link>
        {scadenza?.mezzo && (
          <>
            {' '}
            · <Link to={`/scadenze/furgoni/${scadenza.mezzo.id}`}>{scadenza.mezzo.targa}</Link>
          </>
        )}
      </p>
      <IntestazionePagina titolo={nuova ? 'Nuova scadenza' : (scadenza?.titolo ?? 'Scadenza')} guida="uso/09-scadenze" />

      {scadenza && info && (
        <p>
          <span className={info.classe}>{info.etichetta}</span> {formattaData(scadenza.data_scadenza)}, {quandoScade(scadenza)}
          {scadenza.precedente_id && (
            <>
              {' '}
              · <Link to={`/scadenze/${scadenza.precedente_id}`}>Scadenza precedente</Link>
            </>
          )}
          {lettura.successiva && (
            <>
              {' '}
              · <Link to={`/scadenze/${lettura.successiva.id}`}>Prossima: {formattaData(lettura.successiva.data_scadenza)}</Link>
            </>
          )}
        </p>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="La scadenza">
          <label className="campo">
            <span>Tipo</span>
            <select value={modulo.tipo} onChange={(e) => cambia('tipo', e.target.value)}>
              {TIPI_SCADENZA.map((t) => (
                <option key={t.valore} value={t.valore}>
                  {t.etichetta}
                </option>
              ))}
            </select>
          </label>
          <Campo
            etichetta="Cosa scade"
            obbligatorio="obbligatorio"
            valore={modulo.titolo}
            onChange={(v) => cambia('titolo', v)}
            segnaposto="Per esempio: Tagliando Ducato, Manutenzione caldaia"
            errore={mostraErrore('titolo')}
          />
          <Campo
            etichetta="Data di scadenza"
            tipo="date"
            obbligatorio="obbligatoria"
            valore={modulo.data_scadenza}
            onChange={(v) => cambia('data_scadenza', v)}
            errore={mostraErrore('data_scadenza')}
          />
          <Campo
            etichetta="Giorni di preavviso"
            inputMode="numeric"
            valore={modulo.giorni_preavviso}
            onChange={(v) => cambia('giorni_preavviso', v)}
            segnaposto={String(preavvisoPredefinito)}
            aiuto={`Da quanti giorni prima compare tra quelle in arrivo. Vuoto: ${preavvisoPredefinito}, come nelle Impostazioni.`}
            errore={mostraErrore('giorni_preavviso')}
          />
          <label className="campo">
            <span>Si ripete</span>
            <select value={modulo.ricorrenza_mesi} onChange={(e) => cambia('ricorrenza_mesi', e.target.value)}>
              <option value="">Una volta</option>
              {RICORRENZE.map((m) => (
                <option key={m} value={m}>
                  {etichettaRicorrenza(m)}
                </option>
              ))}
              {modulo.ricorrenza_mesi && !RICORRENZE.some((m) => String(m) === modulo.ricorrenza_mesi) && (
                <option value={modulo.ricorrenza_mesi}>{etichettaRicorrenza(Number(modulo.ricorrenza_mesi))}</option>
              )}
            </select>
            <small className="campo__aiuto">Se si ripete, quando la segni fatta l'app prepara la prossima.</small>
          </label>
        </Gruppo>

        <Gruppo titolo="Collegata a">
          <label className="campo">
            <span>Furgone</span>
            <select value={modulo.mezzo_id} onChange={(e) => cambia('mezzo_id', e.target.value)} aria-invalid={avvisoFurgone && provato ? true : undefined}>
              <option value="">Nessuno</option>
              {mezzi
                .filter((m) => m.attivo || m.id === modulo.mezzo_id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {[m.targa, m.descrizione].filter(Boolean).join(' ')}
                  </option>
                ))}
            </select>
            {avvisoFurgone && <small className="campo__aiuto">{avvisoFurgone}</small>}
            {mezzi.length === 0 && (
              <small className="campo__aiuto">
                Nessun furgone ancora: aggiungilo in <Link to="/scadenze/furgoni/nuovo">Furgoni</Link>.
              </small>
            )}
          </label>
          <label className="campo">
            <span>Attrezzatura o strumento</span>
            <select value={modulo.attrezzatura_id} onChange={(e) => cambia('attrezzatura_id', e.target.value)}>
              <option value="">Nessuna</option>
              {attrezzature
                .filter((a) => a.attiva || a.id === modulo.attrezzatura_id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.descrizione} ({a.codice})
                  </option>
                ))}
            </select>
          </label>
          <SceltaCliente etichetta="Cliente" clienti={clienti} valore={modulo.cliente_id || null} onChange={(v) => cambia('cliente_id', v ?? '')} />
          <SceltaLavoro
            etichetta="Lavoro"
            lavori={lavori}
            valore={modulo.lavoro_id || null}
            togli="Nessun lavoro"
            onChange={(l) => {
              cambia('lavoro_id', l?.id ?? '')
              if (l?.cliente && !modulo.cliente_id) cambia('cliente_id', l.cliente.id)
            }}
          />
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea
              rows={3}
              value={modulo.note}
              placeholder="Per esempio: impianto, chi chiamare, numero di polizza"
              onChange={(e) => cambia('note', e.target.value)}
            />
          </label>
        </Gruppo>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuova && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuova ? 'Salva la scadenza' : 'Salva le modifiche'}
          </button>
          {!nuova && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuova && (
            <Link to="/scadenze" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {scadenza && (
          <p className="testo-tenue">
            Creata il {formattaDataOra(scadenza.creato_il)}, ultima modifica il {formattaDataOra(scadenza.aggiornato_il)}.
          </p>
        )}
      </form>

      {scadenza && !scadenza.fatta && (
        <SegnaFatta
          scadenza={scadenza}
          bloccata={modificato}
          fatta={(testo, successiva) => {
            setEsito({ tipo: 'ok', testo })
            if (successiva) naviga(`/scadenze/${successiva}`, { state: { esito: testo } })
            else setLetture((n) => n + 1)
          }}
        />
      )}

      {scadenza?.fatta && (
        <section className="scheda modulo-cliente">
          <h2>Fatta</h2>
          <p>
            Segnata fatta{scadenza.fatta_il ? ` il ${formattaData(scadenza.fatta_il)}` : ''}.
            {lettura.successiva && (
              <>
                {' '}
                La prossima è il <Link to={`/scadenze/${lettura.successiva.id}`}>{formattaData(lettura.successiva.data_scadenza)}</Link>.
              </>
            )}
          </p>
          <div className="modulo-cliente__azioni">
            <button type="button" className="pulsante pulsante--secondario" onClick={() => void riapri()} disabled={inCorso}>
              Riapri
            </button>
          </div>
          {lettura.successiva && (
            <p className="testo-tenue">Riaprendola, la prossima già preparata resta: se non serve, eliminala dalla sua scheda.</p>
          )}
        </section>
      )}

      {scadenza && (
        <section className="scheda modulo-cliente">
          <h2>Elimina</h2>
          {!confermaElimina ? (
            <>
              <p className="testo-tenue">Per una scadenza inserita per sbaglio. Una scadenza fatta non si elimina: si segna fatta e resta nello storico.</p>
              <div className="modulo-cliente__azioni">
                <button type="button" className="pulsante pulsante--secondario" onClick={() => setConfermaElimina(true)} disabled={inCorso}>
                  Elimina la scadenza
                </button>
              </div>
            </>
          ) : (
            <div className="messaggio messaggio--avviso">
              <p>La scadenza sparisce e non si può recuperare: confermi?</p>
              <div className="modulo-cliente__azioni">
                <button type="button" className="pulsante pulsante--primario" onClick={() => void elimina()} disabled={inCorso}>
                  Sì, elimina
                </button>
                <button type="button" className="pulsante pulsante--secondario" onClick={() => setConfermaElimina(false)} disabled={inCorso}>
                  Annulla
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </>
  )
}

interface PropsSegnaFatta {
  scadenza: ScadenzaCompleta
  /** Con modifiche non salvate non si segna fatta: prima si salva. */
  bloccata: boolean
  fatta: (testo: string, successiva: string | null) => void
}

/** Segna fatta con la data; se si ripete propone la prossima dalla data di scadenza più la ripetizione. */
function SegnaFatta({ scadenza, bloccata, fatta }: PropsSegnaFatta) {
  const proposta = scadenza.ricorrenza_mesi ? aggiungiMesi(scadenza.data_scadenza, scadenza.ricorrenza_mesi) : ''
  const [fattaIl, setFattaIl] = useState(oggiInTesto())
  const [preparaProssima, setPreparaProssima] = useState(Boolean(scadenza.ricorrenza_mesi))
  const [prossima, setProssima] = useState(proposta)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  useEffect(() => {
    setProssima(proposta)
    setPreparaProssima(Boolean(scadenza.ricorrenza_mesi))
  }, [proposta, scadenza.ricorrenza_mesi])

  const erroreProssima =
    preparaProssima && !prossima
      ? 'Indica la data della prossima.'
      : preparaProssima && prossima <= scadenza.data_scadenza
        ? 'La prossima deve venire dopo questa scadenza.'
        : null

  async function conferma() {
    if (!fattaIl) return setErrore('Indica quando è stata fatta.')
    if (erroreProssima) return setErrore(erroreProssima)
    setInCorso(true)
    setErrore(null)
    try {
      const nuova = await segnaFatta(scadenza.id, fattaIl, preparaProssima ? prossima : null)
      fatta(nuova ? `Segnata fatta. Pronta la prossima, il ${formattaData(prossima)}.` : 'Segnata fatta.', nuova)
    } catch (e) {
      setErrore(`Non segnata: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  return (
    <section className="scheda modulo-cliente">
      <h2>Segna fatta</h2>
      <div className="gruppo__campi">
        <Campo etichetta="Fatta il" tipo="date" valore={fattaIl} onChange={setFattaIl} />
        <label className="spunta">
          <input type="checkbox" checked={preparaProssima} onChange={(e) => setPreparaProssima(e.target.checked)} />
          Prepara la prossima
        </label>
        {preparaProssima && (
          <Campo
            etichetta="Prossima scadenza"
            tipo="date"
            valore={prossima}
            onChange={setProssima}
            aiuto={
              scadenza.ricorrenza_mesi
                ? `Proposta dalla data di scadenza e dalla ripetizione (${etichettaRicorrenza(scadenza.ricorrenza_mesi).toLowerCase()}). Cambiala se serve.`
                : 'Questa scadenza non si ripete: scegli tu la data.'
            }
            errore={erroreProssima ?? undefined}
          />
        )}
      </div>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}
      {bloccata && <p className="messaggio messaggio--avviso">Salva prima le modifiche, poi segnala come fatta.</p>}
      <div className="modulo-cliente__azioni">
        <button type="button" className="pulsante pulsante--primario" onClick={() => void conferma()} disabled={inCorso || bloccata}>
          {inCorso ? 'In corso' : 'Segna fatta'}
        </button>
      </div>
    </section>
  )
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { CampiPersonalizzati } from '../componenti/CampiPersonalizzati'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { ScadenzeCollegate } from '../componenti/ScadenzeCollegate'
import { Campo, Gruppo } from '../componenti/Modulo'
import { SceltaCliente } from '../componenti/SceltaCliente'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  caricaCampi,
  testoInValori,
  valoriInTesto,
  type CampoPersonalizzato,
  type ValoriTesto,
} from '../lib/campiPersonalizzati'
import { normalizzaComune, normalizzaProvincia, pulisciTesto, type Cliente } from '../lib/clienti'
import { formattaDataOra } from '../lib/formato'
import {
  controlliLavoro,
  etichettaStato,
  etichettaTipo,
  importoInTesto,
  lavoriAperti,
  leggiImporto,
  MODALITA,
  normalizzaNomi,
  STATI,
  statoIniziale,
  TIPI,
  type Lavoro,
} from '../lib/lavori'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'
import { useClienti } from '../lib/useClienti'
import { LavoroAllegati, RiepilogoEconomico } from './LavoroAllegati'

interface Modulo {
  tipo: string
  titolo: string
  stato: string
  cliente_id: string
  indirizzo: string
  comune: string
  provincia: string
  modalita: string
  importo: string
  data_inizio: string
  data_fine: string
  descrizione: string
  note: string
  nomi: string
  extra: ValoriTesto
}

function moduloNuovo(tipo: string, clienteId: string): Modulo {
  return {
    tipo,
    titolo: '',
    stato: statoIniziale(tipo),
    cliente_id: clienteId,
    indirizzo: '',
    comune: '',
    provincia: '',
    modalita: 'ore_materiali',
    importo: '',
    data_inizio: '',
    data_fine: '',
    descrizione: '',
    note: '',
    nomi: '',
    extra: {},
  }
}

function daLavoro(l: Lavoro, campi: CampoPersonalizzato[]): Modulo {
  return {
    tipo: l.tipo,
    titolo: l.titolo,
    stato: l.stato,
    cliente_id: l.cliente_id,
    indirizzo: l.indirizzo ?? '',
    comune: l.comune ?? '',
    provincia: l.provincia ?? '',
    modalita: l.modalita,
    importo: importoInTesto(l.importo_preventivo),
    data_inizio: l.data_inizio ?? '',
    data_fine: l.data_fine ?? '',
    descrizione: l.descrizione ?? '',
    note: l.note ?? '',
    nomi: l.nomi_rapportini.join('\n'),
    extra: valoriInTesto(campi, l.campi_extra),
  }
}

function testoLungo(valore: string): string | null {
  const t = valore.trim()
  return t === '' ? null : t
}

/** Dal modulo ai dati da salvare, con gli stessi formati di comune e provincia dei clienti. */
function normalizza(m: Modulo) {
  const importo = leggiImporto(m.importo)
  return {
    tipo: m.tipo,
    titolo: pulisciTesto(m.titolo) ?? '',
    stato: m.stato,
    cliente_id: m.cliente_id,
    indirizzo: pulisciTesto(m.indirizzo),
    comune: normalizzaComune(m.comune),
    provincia: normalizzaProvincia(m.provincia),
    modalita: m.modalita,
    importo_preventivo: m.modalita === 'a_corpo' && Number.isFinite(importo) ? Math.round(importo * 100) / 100 : null,
    data_inizio: m.data_inizio || null,
    data_fine: m.data_fine || null,
    descrizione: testoLungo(m.descrizione),
    note: testoLungo(m.note),
    nomi_rapportini: normalizzaNomi(m.nomi),
  }
}

function uguali(a: Modulo, b: Modulo): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

type LavoroAperto = Awaited<ReturnType<typeof lavoriAperti>>[number]

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; lavoro: Lavoro | null }
  | { stato: 'errore'; messaggio: string }

export function LavoroScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const [parametri] = useSearchParams()
  const naviga = useNavigate()
  const posizione = useLocation()
  const appenaCreato = (posizione.state as { salvato?: boolean } | null)?.salvato === true

  const tipoIniziale = parametri.get('tipo') === 'intervento' ? 'intervento' : 'cantiere'
  const clienteIniziale = parametri.get('cliente') ?? ''

  const [lettura, setLettura] = useState<Lettura>(nuovo ? { stato: 'pronto', lavoro: null } : { stato: 'caricamento' })
  const clienti = useClienti()
  const [campi, setCampi] = useState<CampoPersonalizzato[]>([])
  const [modulo, setModulo] = useState<Modulo>(() => moduloNuovo(tipoIniziale, clienteIniziale))
  const [iniziale, setIniziale] = useState<Modulo>(() => moduloNuovo(tipoIniziale, clienteIniziale))
  const [statoScelto, setStatoScelto] = useState(false)
  // Su un lavoro nuovo i controlli compaiono dopo il primo tentativo di salvataggio, non sul modulo vuoto.
  const [tentato, setTentato] = useState(false)
  const [aperti, setAperti] = useState<LavoroAperto[]>([])
  // Cresce a ogni modifica di importi o extra, così il riepilogo economico si ricalcola.
  const [versioneImporti, setVersioneImporti] = useState(0)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreato ? { tipo: 'ok', testo: 'Lavoro salvato.' } : null,
  )

  useEffect(() => {
    let attivo = true
    setStatoScelto(false)
    setTentato(false)
    const campiAttivi = caricaCampi('lavori').then((tutti) => tutti.filter((c) => c.attivo))
    if (nuovo) {
      const vuoto = moduloNuovo(tipoIniziale, clienteIniziale)
      setLettura({ stato: 'pronto', lavoro: null })
      setModulo(vuoto)
      setIniziale(vuoto)
      campiAttivi.then((c) => attivo && setCampi(c), () => undefined)
      return () => {
        attivo = false
      }
    }
    setLettura({ stato: 'caricamento' })
    Promise.all([supabase.from('lavori').select('*').eq('id', id).maybeSingle(), campiAttivi.catch(() => [])]).then(
      ([{ data, error }, c]) => {
        if (!attivo) return
        if (error) return setLettura({ stato: 'errore', messaggio: error.message })
        if (!data) return setLettura({ stato: 'errore', messaggio: 'Lavoro non trovato.' })
        setCampi(c)
        setLettura({ stato: 'pronto', lavoro: data })
        setModulo(daLavoro(data, c))
        setIniziale(daLavoro(data, c))
      },
    )
    return () => {
      attivo = false
    }
  }, [id, nuovo, tipoIniziale, clienteIniziale])

  // Su un lavoro nuovo avvisa se il cliente ha già lavori aperti: spesso è lo stesso lavoro.
  useEffect(() => {
    if (!nuovo || !modulo.cliente_id) {
      setAperti([])
      return
    }
    let attivo = true
    lavoriAperti(modulo.cliente_id).then(
      (trovati) => attivo && setAperti(trovati),
      () => undefined,
    )
    return () => {
      attivo = false
    }
  }, [nuovo, modulo.cliente_id])

  const modificato = !uguali(modulo, iniziale)
  useAvvisoUscita(modificato)

  const dati = useMemo(() => normalizza(modulo), [modulo])
  const cliente = clienti?.find((c) => c.id === modulo.cliente_id) ?? null
  const controlli = nuovo && !tentato ? [] : controlliLavoro(dati)

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => {
      const nuovoModulo = { ...m, [campo]: valore }
      // Finché non si sceglie uno stato a mano, un lavoro nuovo prende quello tipico del suo tipo.
      if (campo === 'tipo' && nuovo && !statoScelto) nuovoModulo.stato = statoIniziale(String(valore))
      return nuovoModulo
    })
    if (campo === 'stato') setStatoScelto(true)
    setEsito(null)
  }

  function copiaIndirizzo(da: Cliente) {
    if (!da.indirizzo && !da.comune) {
      setEsito({ tipo: 'errore', testo: `${da.denominazione} non ha un indirizzo in anagrafica.` })
      return
    }
    setModulo((m) => ({ ...m, indirizzo: da.indirizzo ?? '', comune: da.comune ?? '', provincia: da.provincia ?? '' }))
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const primoTentativo = !tentato
    setTentato(true)
    const errori: string[] = []
    if (!dati.titolo) errori.push('Scrivi un titolo, per esempio "Sostituzione caldaia" o "Ristrutturazione bagni".')
    if (!dati.cliente_id) errori.push('Scegli il cliente, cioè chi paga il lavoro.')
    if (!dati.comune) errori.push('Scrivi il comune dei lavori: è obbligatorio per ogni cantiere e intervento. Se è quello del cliente, usa Uguale al cliente.')
    if (modulo.modalita === 'a_corpo' && modulo.importo.trim() && !Number.isFinite(leggiImporto(modulo.importo))) {
      errori.push("L'importo del preventivo deve essere un numero, per esempio 4.500,00.")
    } else if (dati.importo_preventivo !== null && dati.importo_preventivo < 0) {
      errori.push("L'importo del preventivo non può essere negativo.")
    }
    if (dati.data_inizio && dati.data_fine && dati.data_fine < dati.data_inizio) {
      errori.push('La data di fine è prima della data di inizio.')
    }
    const extra = testoInValori(campi, modulo.extra, lettura.stato === 'pronto' ? (lettura.lavoro?.campi_extra ?? {}) : {})
    errori.push(...extra.errori)
    if (errori.length > 0) {
      setEsito({ tipo: 'errore', testo: errori.join(' ') })
      return
    }

    // L'indirizzo dei lavori si scrive sempre: su un lavoro nuovo il primo Salva lo chiede, il secondo salva comunque.
    if (nuovo && primoTentativo && !dati.indirizzo) {
      setEsito({
        tipo: 'errore',
        testo: "Manca l'indirizzo dei lavori: scrivilo o usa il pulsante Uguale a. Se ora non lo sai, premi di nuovo Salva: il lavoro resterà tra i controlli finché non lo completi.",
      })
      return
    }
    setInCorso(true)
    setEsito(null)
    const record = { ...dati, campi_extra: extra.valori }

    if (nuovo) {
      const { data, error } = await supabase.from('lavori').insert(record).select('id').single()
      setInCorso(false)
      if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
      setIniziale(modulo)
      naviga(`/lavori/${data.id}`, { replace: true, state: { salvato: true } })
      return
    }

    const { data, error } = await supabase.from('lavori').update(record).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
    setLettura({ stato: 'pronto', lavoro: data })
    setModulo(daLavoro(data, campi))
    setIniziale(daLavoro(data, campi))
    setVersioneImporti((v) => v + 1)
    setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
  }

  async function elimina(lavoro: Lavoro) {
    const conferma = window.confirm(
      `Eliminare il lavoro ${lavoro.codice} "${lavoro.titolo}"? Si eliminano anche certificazioni e documenti collegati. L'operazione non si annulla.`,
    )
    if (!conferma) return
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('lavori').delete().eq('id', lavoro.id)
    setInCorso(false)
    if (error) {
      const collegato = error.code === '23503'
      return setEsito({
        tipo: 'errore',
        testo: collegato
          ? 'Il lavoro ha rapportini, ore, extra, materiali o fatture collegati e non si può eliminare. Se non serve più, cambia lo stato.'
          : `Eliminazione non riuscita: ${error.message}`,
      })
    }
    setIniziale(modulo)
    naviga('/lavori', { replace: true })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Lavoro" guida="uso/04-lavori" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/lavori">Torna a cantieri e interventi</Link>
        </p>
      </>
    )
  }

  const lavoro = lettura.lavoro
  const aPreventivo = modulo.modalita === 'a_corpo'

  return (
    <>
      <p className="briciole">
        <Link to="/lavori">Cantieri e interventi</Link>
      </p>
      <IntestazionePagina
        titolo={lavoro ? `${lavoro.codice} ${lavoro.titolo}` : 'Nuovo lavoro'}
        sopra={lavoro ? `${etichettaTipo(lavoro.tipo)}, ${etichettaStato(lavoro.stato).toLowerCase()}` : undefined}
        guida="uso/04-lavori"
      >
        {lavoro && (
          <button type="button" className="pulsante pulsante--secondario" disabled={inCorso} onClick={() => void elimina(lavoro)}>
            Elimina
          </button>
        )}
      </IntestazionePagina>

      {(controlli.length > 0 || cliente?.archiviato || aperti.length > 0) && (
        <div className="messaggio messaggio--avviso avvisi">
          {controlli.map((c) => (
            <p key={c.testo}>{c.testo}</p>
          ))}
          {cliente?.archiviato && <p>Il cliente è archiviato.</p>}
          {aperti.length > 0 && (
            <p>
              {cliente?.denominazione ?? 'Il cliente'} ha già {aperti.length === 1 ? 'un lavoro aperto' : `${aperti.length} lavori aperti`}:{' '}
              {aperti.map((a, i) => (
                <span key={a.id}>
                  {i > 0 && ', '}
                  <Link to={`/lavori/${a.id}`}>
                    {a.codice} {a.titolo}
                  </Link>
                  {a.comune && ` (${a.comune})`}
                </span>
              ))}
              . Se è uno di questi, aprilo invece di crearne uno nuovo.
            </p>
          )}
        </div>
      )}

 {lavoro && <RiepilogoEconomico lavoroId={lavoro.id} versione={versioneImporti} />}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati principali">
          <label className="campo">
            <span>Tipo</span>
            <select value={modulo.tipo} onChange={(e) => cambia('tipo', e.target.value)}>
              {TIPI.map((t) => (
                <option key={t.valore} value={t.valore}>
                  {t.etichetta}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Stato</span>
            <select value={modulo.stato} onChange={(e) => cambia('stato', e.target.value)}>
              {STATI.map((s) => (
                <option key={s.valore} value={s.valore}>
                  {s.etichetta}
                </option>
              ))}
            </select>
          </label>
          <Campo
            etichetta="Titolo"
            obbligatorio="obbligatorio"
            aiuto="Cosa si fa, in poche parole: Sostituzione caldaia, Ristrutturazione bagni"
            valore={modulo.titolo}
            onChange={(v) => cambia('titolo', v)}
            errore={tentato && !modulo.titolo.trim() ? 'Scrivi il titolo.' : undefined}
            largo
          />
          <SceltaCliente
            etichetta="Cliente"
            obbligatorio="chi paga"
            clienti={clienti}
            valore={modulo.cliente_id || null}
            onChange={(v) => cambia('cliente_id', v ?? '')}
          />
        </Gruppo>

        <Gruppo titolo="Luogo dei lavori">
          <Campo
            etichetta="Via e numero civico"
            obbligatorio="obbligatorio"
            aiuto={nuovo ? 'Se ora non lo sai puoi salvare lo stesso: il lavoro resta tra i controlli finché non lo scrivi.' : undefined}
            valore={modulo.indirizzo}
            onChange={(v) => cambia('indirizzo', v)}
            errore={tentato && nuovo && !modulo.indirizzo.trim() ? 'Manca la via: scrivila, usa Uguale al cliente o premi di nuovo Salva.' : undefined}
            largo
          />
          <Campo
            etichetta="Comune"
            valore={modulo.comune}
            onChange={(v) => cambia('comune', v)}
            obbligatorio="obbligatorio"
            errore={tentato && !modulo.comune.trim() ? 'Scrivi il comune.' : undefined}
          />
          <Campo etichetta="Provincia" valore={modulo.provincia} onChange={(v) => cambia('provincia', v)} />
          {cliente && (
            <div className="campo campo--largo">
              <button type="button" className="pulsante pulsante--secondario" onClick={() => copiaIndirizzo(cliente)}>
                Uguale al cliente
              </button>
              <small className="campo__aiuto">
                Copia l'indirizzo di {cliente.denominazione}
                {cliente.indirizzo || cliente.comune
                  ? `: ${[cliente.indirizzo, cliente.comune].filter(Boolean).join(', ')}`
                  : ', che in anagrafica non ce l\'ha'}
                .
              </small>
            </div>
          )}
        </Gruppo>

        <Gruppo titolo="Come si fattura">
          <fieldset className="campo campo--largo scelta-modalita">
            <legend className="nascosto">Modalità</legend>
            {MODALITA.map((m) => (
              <label key={m.valore} className="spunta spunta--scelta">
                <input
                  type="radio"
                  name="modalita"
                  value={m.valore}
                  checked={modulo.modalita === m.valore}
                  onChange={() => cambia('modalita', m.valore)}
                />
                <span>
                  <span className="forte">{m.etichetta}</span>
                  <span className="sotto">{m.spiegazione}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {aPreventivo && (
            <Campo
              etichetta="Importo del preventivo, IVA esclusa"
              inputMode="decimal"
              segnaposto="Da inserire"
              valore={modulo.importo}
              onChange={(v) => cambia('importo', v)}
            />
          )}
        </Gruppo>

        <Gruppo titolo="Date">
          <Campo etichetta="Inizio" tipo="date" valore={modulo.data_inizio} onChange={(v) => cambia('data_inizio', v)} />
          <Campo etichetta="Fine" tipo="date" valore={modulo.data_fine} onChange={(v) => cambia('data_fine', v)} />
        </Gruppo>

        <Gruppo titolo="Descrizione e note">
          <label className="campo campo--largo">
            <span>Descrizione</span>
            <textarea rows={3} value={modulo.descrizione} onChange={(e) => cambia('descrizione', e.target.value)} />
          </label>
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea rows={2} value={modulo.note} onChange={(e) => cambia('note', e.target.value)} />
          </label>
        </Gruppo>

        <Gruppo titolo="Come scrivono questo lavoro gli operai">
          <p className="campo--largo campo__spiegazione">
            Sui rapportini gli operai non sempre scrivono il cliente come è registrato qui: per esempio "Serena (Edil 2)" invece di
            "Tesori Serena". Scrivi qui questi nomi, uno per riga: quando arriverà un rapportino con uno di questi nomi, l'app capirà
            che appartiene a questo lavoro.
          </p>
          <label className="campo campo--largo">
            <span>Nomi scritti sui rapportini</span>
            <textarea
              rows={3}
              placeholder={'Serena (Edil 2)\nEdil No Problem'}
              value={modulo.nomi}
              onChange={(e) => cambia('nomi', e.target.value)}
            />
          </label>
        </Gruppo>

        <CampiPersonalizzati campi={campi} valori={modulo.extra} onChange={(chiave, v) => cambia('extra', { ...modulo.extra, [chiave]: v })} />

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva il lavoro' : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to={clienteIniziale ? `/clienti/${clienteIniziale}` : '/lavori'} className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {lavoro && (
          <p className="testo-tenue">
            Creato il {formattaDataOra(lavoro.creato_il)}, ultima modifica il {formattaDataOra(lavoro.aggiornato_il)}.
          </p>
        )}
      </form>

      {lavoro && <LavoroAllegati lavoro={lavoro} onCambioImporti={() => setVersioneImporti((v) => v + 1)} />}
      {lavoro && (
        <ScadenzeCollegate
          filtro={{ lavoro_id: lavoro.id }}
          nuova={`lavoro=${lavoro.id}${lavoro.cliente_id ? `&cliente=${lavoro.cliente_id}` : ''}`}
        />
      )}
    </>
  )
}

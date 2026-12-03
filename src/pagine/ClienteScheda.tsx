import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  avvisiCliente,
  CATEGORIE,
  cercaDoppioni,
  etichettaCategoria,
  normalizzaCap,
  normalizzaCodiceFiscale,
  normalizzaComune,
  normalizzaEmail,
  normalizzaPartitaIva,
  normalizzaProvincia,
  normalizzaTelefono,
  pulisciTesto,
  type Cliente,
} from '../lib/clienti'
import { formattaData, formattaDataOra, formattaEuro } from '../lib/formato'
import { supabase, type Riga } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

const CAMPI_TESTO = [
  'denominazione',
  'referente',
  'partita_iva',
  'codice_fiscale',
  'pec',
  'indirizzo',
  'cap',
  'comune',
  'provincia',
  'telefono',
  'cellulare',
  'email',
  'note',
  'codice_esterno',
] as const

type CampoTesto = (typeof CAMPI_TESTO)[number]
type Modulo = Record<CampoTesto, string> & { categoria: string }
type DatiCliente = Pick<Cliente, CampoTesto | 'categoria'>
type Doppione = Pick<Cliente, 'id' | 'denominazione' | 'archiviato'>

const MODULO_VUOTO: Modulo = {
  categoria: 'privato',
  ...(Object.fromEntries(CAMPI_TESTO.map((campo) => [campo, ''])) as Record<CampoTesto, string>),
}

function daCliente(c: Cliente): Modulo {
  const modulo = { ...MODULO_VUOTO, categoria: c.categoria }
  for (const campo of CAMPI_TESTO) modulo[campo] = c[campo] ?? ''
  return modulo
}

/** Pulisce i valori come fa l'import: stessi formati da qualunque parte arrivino. */
function normalizza(m: Modulo): DatiCliente {
  const note = m.note.trim()
  return {
    categoria: m.categoria,
    denominazione: pulisciTesto(m.denominazione) ?? '',
    referente: pulisciTesto(m.referente),
    partita_iva: normalizzaPartitaIva(m.partita_iva),
    codice_fiscale: normalizzaCodiceFiscale(m.codice_fiscale),
    pec: normalizzaEmail(m.pec),
    indirizzo: pulisciTesto(m.indirizzo),
    cap: normalizzaCap(m.cap),
    comune: normalizzaComune(m.comune),
    provincia: normalizzaProvincia(m.provincia),
    telefono: normalizzaTelefono(m.telefono),
    cellulare: normalizzaTelefono(m.cellulare),
    email: normalizzaEmail(m.email),
    note: note === '' ? null : note,
    codice_esterno: pulisciTesto(m.codice_esterno),
  }
}

function messaggioErrore(messaggio: string): string {
  if (messaggio.includes('clienti_codice_esterno_key')) return 'Il codice esterno è già usato da un altro cliente.'
  return `Salvataggio non riuscito: ${messaggio}`
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; cliente: Cliente | null }
  | { stato: 'errore'; messaggio: string }

export function ClienteScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const appenaCreato = (posizione.state as { salvato?: boolean } | null)?.salvato === true
  const [lettura, setLettura] = useState<Lettura>(nuovo ? { stato: 'pronto', cliente: null } : { stato: 'caricamento' })
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  const [iniziale, setIniziale] = useState<Modulo>(MODULO_VUOTO)
  const [doppioni, setDoppioni] = useState<Doppione[]>([])
  const [doppioniConfermati, setDoppioniConfermati] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreato ? { tipo: 'ok', testo: 'Cliente salvato.' } : null,
  )

  useEffect(() => {
    setDoppioniConfermati(false)
    if (nuovo) {
      setLettura({ stato: 'pronto', cliente: null })
      setModulo(MODULO_VUOTO)
      setIniziale(MODULO_VUOTO)
      setDoppioni([])
      return
    }
    let attivo = true
    setLettura({ stato: 'caricamento' })
    supabase
      .from('clienti')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (!attivo) return
        if (error) return setLettura({ stato: 'errore', messaggio: error.message })
        if (!data) return setLettura({ stato: 'errore', messaggio: 'Cliente non trovato.' })
        setLettura({ stato: 'pronto', cliente: data })
        setModulo(daCliente(data))
        setIniziale(daCliente(data))
        try {
          const trovati = await cercaDoppioni({ ...data, escludiId: data.id })
          if (attivo) setDoppioni(trovati)
        } catch {
          // Il controllo dei doppioni è un aiuto: se non riesce la scheda si usa lo stesso.
        }
      })
    return () => {
      attivo = false
    }
  }, [id, nuovo])

  const modificato = CAMPI_TESTO.some((c) => modulo[c] !== iniziale[c]) || modulo.categoria !== iniziale.categoria
  useAvvisoUscita(modificato)

  const dati = useMemo(() => normalizza(modulo), [modulo])
  const avvisi = avvisiCliente(dati)

  function cambia(campo: keyof Modulo, valore: string) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    if (campo === 'denominazione' || campo === 'partita_iva' || campo === 'codice_fiscale') setDoppioniConfermati(false)
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!dati.denominazione) {
      setEsito({ tipo: 'errore', testo: 'La denominazione è obbligatoria.' })
      return
    }
    setInCorso(true)
    setEsito(null)

    const iniz = normalizza(iniziale)
    const datiChiaveCambiati =
      nuovo ||
      dati.denominazione !== iniz.denominazione ||
      dati.partita_iva !== iniz.partita_iva ||
      dati.codice_fiscale !== iniz.codice_fiscale
    if (datiChiaveCambiati && !doppioniConfermati) {
      try {
        const trovati = await cercaDoppioni({ ...dati, escludiId: id })
        if (trovati.length > 0) {
          setDoppioni(trovati)
          setDoppioniConfermati(true)
          setInCorso(false)
          setEsito({
            tipo: 'errore',
            testo: 'Ci sono già clienti con la stessa denominazione, partita IVA o codice fiscale: li trovi nel riquadro in alto. Se è un cliente diverso, premi di nuovo Salva.',
          })
          return
        }
      } catch {
        // Se il controllo non riesce si salva comunque: è solo un aiuto.
      }
    }

    if (nuovo) {
      const { data, error } = await supabase.from('clienti').insert(dati).select('id').single()
      setInCorso(false)
      if (error) return setEsito({ tipo: 'errore', testo: messaggioErrore(error.message) })
      setIniziale(modulo)
      naviga(`/clienti/${data.id}`, { replace: true, state: { salvato: true } })
      return
    }

    const { data, error } = await supabase.from('clienti').update(dati).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: messaggioErrore(error.message) })
    setLettura({ stato: 'pronto', cliente: data })
    setModulo(daCliente(data))
    setIniziale(daCliente(data))
    setDoppioniConfermati(false)
    setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    cercaDoppioni({ ...data, escludiId: data.id }).then(setDoppioni, () => undefined)
  }

  async function cambiaArchiviazione(archiviato: boolean) {
    if (!id) return
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase.from('clienti').update({ archiviato }).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: messaggioErrore(error.message) })
    setLettura({ stato: 'pronto', cliente: data })
    setEsito({ tipo: 'ok', testo: archiviato ? 'Cliente archiviato: non compare più nell\'elenco, salvo con "Mostra archiviati".' : 'Cliente ripristinato.' })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Cliente" guida="uso/03-clienti" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/clienti">Torna ai clienti</Link>
        </p>
      </>
    )
  }

  const cliente = lettura.cliente

  return (
    <>
      <p className="briciole">
        <Link to="/clienti">Clienti</Link>
      </p>
      <IntestazionePagina
        titolo={nuovo ? 'Nuovo cliente' : (cliente?.denominazione ?? 'Cliente')}
        sopra={cliente ? etichettaCategoria(cliente.categoria) : undefined}
        guida="uso/03-clienti"
      >
        {cliente && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={inCorso}
            onClick={() => void cambiaArchiviazione(!cliente.archiviato)}
          >
            {cliente.archiviato ? 'Ripristina' : 'Archivia'}
          </button>
        )}
      </IntestazionePagina>

      {cliente?.archiviato && (
        <p className="messaggio messaggio--avviso">Cliente archiviato: si consulta ma non compare nell'elenco.</p>
      )}

      {(avvisi.length > 0 || doppioni.length > 0) && (
        <div className="messaggio messaggio--avviso avvisi">
          {avvisi.map((a) => (
            <p key={a}>{a}</p>
          ))}
          {doppioni.length > 0 && (
            <p>
              Possibili doppioni:{' '}
              {doppioni.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ', '}
                  <Link to={`/clienti/${d.id}`}>{d.denominazione}</Link>
                  {d.archiviato && ' (archiviato)'}
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati principali">
          <label className="campo">
            <span>Categoria</span>
            <select value={modulo.categoria} onChange={(e) => cambia('categoria', e.target.value)}>
              {CATEGORIE.map((c) => (
                <option key={c.valore} value={c.valore}>
                  {c.etichetta}
                </option>
              ))}
            </select>
          </label>
          <Campo
            etichetta="Denominazione"
            aiuto="Cognome e nome per i privati, ragione sociale per le aziende"
            valore={modulo.denominazione}
            onChange={(v) => cambia('denominazione', v)}
            obbligatorio
            largo
          />
          <Campo etichetta="Referente" valore={modulo.referente} onChange={(v) => cambia('referente', v)} />
        </Gruppo>

        <Gruppo titolo="Dati fiscali">
          <Campo etichetta="Partita IVA" valore={modulo.partita_iva} onChange={(v) => cambia('partita_iva', v)} />
          <Campo etichetta="Codice fiscale" valore={modulo.codice_fiscale} onChange={(v) => cambia('codice_fiscale', v)} />
          <Campo etichetta="PEC" tipo="email" valore={modulo.pec} onChange={(v) => cambia('pec', v)} />
        </Gruppo>

        <Gruppo titolo="Indirizzo">
          <Campo etichetta="Indirizzo" valore={modulo.indirizzo} onChange={(v) => cambia('indirizzo', v)} largo />
          <Campo etichetta="CAP" valore={modulo.cap} onChange={(v) => cambia('cap', v)} inputMode="numeric" />
          <Campo etichetta="Comune" valore={modulo.comune} onChange={(v) => cambia('comune', v)} />
          <Campo etichetta="Provincia" valore={modulo.provincia} onChange={(v) => cambia('provincia', v)} />
        </Gruppo>

        <Gruppo titolo="Recapiti">
          <Campo etichetta="Telefono" tipo="tel" valore={modulo.telefono} onChange={(v) => cambia('telefono', v)} />
          <Campo etichetta="Cellulare" tipo="tel" valore={modulo.cellulare} onChange={(v) => cambia('cellulare', v)} />
          <Campo etichetta="Email" tipo="email" valore={modulo.email} onChange={(v) => cambia('email', v)} />
        </Gruppo>

        <Gruppo titolo="Altro">
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea rows={3} value={modulo.note} onChange={(e) => cambia('note', e.target.value)} />
          </label>
          <Campo
            etichetta="Codice esterno"
            aiuto="Codice del cliente in Levante, usato dall'import"
            valore={modulo.codice_esterno}
            onChange={(v) => cambia('codice_esterno', v)}
          />
        </Gruppo>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva il cliente' : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/clienti" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {cliente && (
          <p className="testo-tenue">
            Creato il {formattaDataOra(cliente.creato_il)}, ultima modifica il {formattaDataOra(cliente.aggiornato_il)}.
          </p>
        )}
      </form>

      {cliente && <LavoriEFatture clienteId={cliente.id} />}
    </>
  )
}

function Gruppo({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <fieldset className="gruppo">
      <legend>{titolo}</legend>
      <div className="gruppo__campi">{children}</div>
    </fieldset>
  )
}

interface PropsCampo {
  etichetta: string
  valore: string
  onChange: (valore: string) => void
  aiuto?: string
  tipo?: 'text' | 'email' | 'tel'
  inputMode?: 'numeric'
  obbligatorio?: boolean
  largo?: boolean
}

function Campo({ etichetta, valore, onChange, aiuto, tipo = 'text', inputMode, obbligatorio, largo }: PropsCampo) {
  return (
    <label className={largo ? 'campo campo--largo' : 'campo'}>
      <span>
        {etichetta}
        {obbligatorio && <span className="obbligatorio"> (obbligatoria)</span>}
      </span>
      <input
        type={tipo}
        value={valore}
        inputMode={inputMode}
        required={obbligatorio}
        onChange={(e) => onChange(e.target.value)}
      />
      {aiuto && <small className="campo__aiuto">{aiuto}</small>}
    </label>
  )
}

const STATI_LAVORO: Record<string, string> = {
  sopralluogo: 'Sopralluogo',
  preventivo: 'Preventivo',
  accettato: 'Accettato',
  in_corso: 'In corso',
  sospeso: 'Sospeso',
  chiuso: 'Chiuso',
  fatturato: 'Fatturato',
  incassato: 'Incassato',
}

type LavoroBreve = Pick<Riga<'lavori'>, 'id' | 'numero' | 'tipo' | 'titolo' | 'stato' | 'data_inizio'>
type FatturaBreve = Pick<Riga<'fatture'>, 'id' | 'tipo' | 'numero' | 'data' | 'imponibile' | 'incassata' | 'data_incasso'>

/** Sezioni della scheda che si riempiono nelle sessioni successive. */
function LavoriEFatture({ clienteId }: { clienteId: string }) {
  const [lavori, setLavori] = useState<LavoroBreve[] | null>(null)
  const [fatture, setFatture] = useState<FatturaBreve[] | null>(null)

  useEffect(() => {
    let attivo = true
    supabase
      .from('lavori')
      .select('id, numero, tipo, titolo, stato, data_inizio')
      .eq('cliente_id', clienteId)
      .order('numero', { ascending: false })
      .then(({ data }) => attivo && setLavori(data ?? []))
    supabase
      .from('fatture')
      .select('id, tipo, numero, data, imponibile, incassata, data_incasso')
      .eq('cliente_id', clienteId)
      .order('data', { ascending: false })
      .then(({ data }) => attivo && setFatture(data ?? []))
    return () => {
      attivo = false
    }
  }, [clienteId])

  return (
    <div className="griglia griglia--due">
      <section className="scheda">
        <h2>Cantieri e interventi</h2>
        {lavori === null && <Caricamento />}
        {lavori?.length === 0 && (
          <p className="testo-tenue">Nessun cantiere o intervento. Si registrano dalla prossima sessione della fase 1.</p>
        )}
        {lavori && lavori.length > 0 && (
          <table className="tabella">
            <thead>
              <tr>
                <th>N.</th>
                <th>Titolo</th>
                <th>Stato</th>
              </tr>
            </thead>
            <tbody>
              {lavori.map((l) => (
                <tr key={l.id}>
                  <td>{l.numero}</td>
                  <td>
                    {l.titolo}
                    <span className="sotto">
                      {l.tipo === 'cantiere' ? 'Cantiere' : 'Intervento'}
                      {l.data_inizio && `, dal ${formattaData(l.data_inizio)}`}
                    </span>
                  </td>
                  <td>{STATI_LAVORO[l.stato] ?? l.stato}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="scheda">
        <h2>Fatture e incassi</h2>
        {fatture === null && <Caricamento />}
        {fatture?.length === 0 && (
          <p className="testo-tenue">Nessuna fattura registrata. Il registro di fatture e incassi arriva nella fase 2.</p>
        )}
        {fatture && fatture.length > 0 && (
          <table className="tabella">
            <thead>
              <tr>
                <th>Fattura</th>
                <th>Imponibile</th>
                <th>Incasso</th>
              </tr>
            </thead>
            <tbody>
              {fatture.map((f) => (
                <tr key={f.id}>
                  <td>
                    {f.numero} del {formattaData(f.data)}
                    <span className="sotto">{f.tipo === 'acconto' ? 'Acconto' : 'Saldo'}</span>
                  </td>
                  <td className="non-a-capo">{formattaEuro(f.imponibile)}</td>
                  <td>{f.incassata ? (f.data_incasso ? `Incassata il ${formattaData(f.data_incasso)}` : 'Incassata') : 'Da incassare'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

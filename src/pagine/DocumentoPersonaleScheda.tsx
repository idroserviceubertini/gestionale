import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Campo, Gruppo } from '../componenti/Modulo'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  caricaDocumenti,
  caricaDocumento,
  caricaEnti,
  personaDocumento,
  preavvisoDocumento,
  scadenzaProposta,
  situazioneDocumento,
  storicoDocumento,
  type DocumentoCompleto,
} from '../lib/documentiPersonale'
import { formattaData, formattaDataOra } from '../lib/formato'
import { caricaPersonale, nomeCompleto, type PersonaConSoprannomi } from '../lib/personale'
import { etichettaValidita, infoSituazione, quandoScade, tipiPerAmbito } from '../lib/scadenze'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'
import { useImpostazioni } from '../lib/useImpostazioni'
import { useTipiScadenza } from '../lib/useTipiScadenza'

interface Modulo {
  personale_id: string
  tipo: string
  descrizione: string
  data_conseguimento: string
  data_scadenza: string
  giorni_preavviso: string
  ente: string
  file_url: string
  note: string
}

const CAMPI: (keyof Modulo)[] = [
  'personale_id',
  'tipo',
  'descrizione',
  'data_conseguimento',
  'data_scadenza',
  'giorni_preavviso',
  'ente',
  'file_url',
  'note',
]

function daDocumento(d: DocumentoCompleto): Modulo {
  return {
    personale_id: d.personale_id ?? '',
    tipo: d.tipo,
    descrizione: d.descrizione ?? '',
    data_conseguimento: d.data_conseguimento ?? '',
    data_scadenza: d.data_scadenza ?? '',
    giorni_preavviso: d.giorni_preavviso === null ? '' : String(d.giorni_preavviso),
    ente: d.ente ?? '',
    file_url: d.file_url ?? '',
    note: d.note ?? '',
  }
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; documento: DocumentoCompleto | null; storico: DocumentoCompleto[] }
  | { stato: 'errore'; messaggio: string }

/** Situazione in parole, anche per i documenti che non scadono. */
function EtichettaDocumento({ documento, preavviso }: { documento: DocumentoCompleto; preavviso: number }) {
  const s = situazioneDocumento(documento, preavviso)
  if (s === 'non_scade') return <span className="etichetta">Non scade</span>
  const info = infoSituazione(s)
  return <span className={info.classe}>{info.etichetta}</span>
}

/**
 * Scheda di un corso, patentino, visita o altro documento di una persona.
 * Il rinnovo è un documento nuovo dello stesso tipo: quello più recente è quello che vale, gli altri restano come storico.
 */
export function DocumentoPersonaleScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const [parametri] = useSearchParams()
  const statoArrivo = posizione.state as { esito?: string } | null
  const tipi = useTipiScadenza()
  const impostazioni = useImpostazioni()
  const preavvisoPredefinito = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.giorni_preavviso_predefiniti : 30
  const [persone, setPersone] = useState<PersonaConSoprannomi[]>([])
  const [enti, setEnti] = useState<string[]>([])
  const [lettura, setLettura] = useState<Lettura>(nuovo ? { stato: 'pronto', documento: null, storico: [] } : { stato: 'caricamento' })
  const [letture, setLetture] = useState(0)
  const [modulo, setModulo] = useState<Modulo>(() => moduloNuovo())
  const [iniziale, setIniziale] = useState<Modulo>(() => moduloNuovo())
  // La scadenza proposta dall'app: si aggiorna con data e tipo finché chi scrive non la cambia a mano.
  const [scadenzaAuto, setScadenzaAuto] = useState('')
  const [provato, setProvato] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    statoArrivo?.esito ? { tipo: 'ok', testo: statoArrivo.esito } : null,
  )
  const [confermaElimina, setConfermaElimina] = useState(false)

  function moduloNuovo(): Modulo {
    return {
      personale_id: parametri.get('persona') ?? '',
      tipo: parametri.get('tipo') ?? '',
      descrizione: parametri.get('descrizione') ?? '',
      data_conseguimento: '',
      data_scadenza: '',
      giorni_preavviso: '',
      ente: parametri.get('ente') ?? '',
      file_url: '',
      note: '',
    }
  }

  useEffect(() => {
    caricaPersonale().then(setPersone, () => setPersone([]))
    caricaEnti().then(setEnti, () => setEnti([]))
  }, [])

  useEffect(() => {
    if (nuovo) {
      const vuoto = moduloNuovo()
      setLettura({ stato: 'pronto', documento: null, storico: [] })
      setModulo(vuoto)
      setIniziale(vuoto)
      setScadenzaAuto('')
      return
    }
    let attivo = true
    caricaDocumento(id)
      .then(async (documento) => {
        if (!attivo) return
        if (!documento) return setLettura({ stato: 'errore', messaggio: 'Documento non trovato: forse è stato eliminato.' })
        const stessaPersona = documento.personale_id ? await caricaDocumenti(documento.personale_id) : [documento]
        if (!attivo) return
        setLettura({ stato: 'pronto', documento, storico: storicoDocumento(stessaPersona, documento) })
        setModulo(daDocumento(documento))
        setIniziale(daDocumento(documento))
        setScadenzaAuto('')
      })
      .catch((errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }))
    return () => {
      attivo = false
    }
  }, [id, nuovo, letture, posizione.key])

  useEffect(() => {
    if (statoArrivo?.esito) setEsito({ tipo: 'ok', testo: statoArrivo.esito })
  }, [posizione.key])

  const modificato = CAMPI.some((c) => modulo[c] !== iniziale[c])
  useAvvisoUscita(modificato)

  const tipiPersonale = (tipi ?? []).filter((t) => t.ambito === 'personale')
  const tipoScelto = tipiPersonale.find((t) => t.codice === modulo.tipo)

  function cambia(campo: keyof Modulo, valore: string) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  /** Data o tipo cambiati: la scadenza si ricalcola se non è stata scritta a mano. */
  function ricalcola(data: string, codiceTipo: string) {
    const t = tipiPersonale.find((x) => x.codice === codiceTipo)
    const proposta = scadenzaProposta(data, t?.ricorrenza_mesi ?? null)
    setModulo((m) => ({
      ...m,
      data_conseguimento: data,
      tipo: codiceTipo,
      data_scadenza: !m.data_scadenza || m.data_scadenza === scadenzaAuto ? proposta : m.data_scadenza,
    }))
    setScadenzaAuto(proposta)
    setEsito(null)
  }

  const preavviso = modulo.giorni_preavviso.trim()
  const errori: Partial<Record<'tipo' | 'data_scadenza' | 'giorni_preavviso' | 'file_url', string>> = {}
  if (!modulo.tipo) errori.tipo = 'Scegli il tipo.'
  if (modulo.data_scadenza && modulo.data_conseguimento && modulo.data_scadenza < modulo.data_conseguimento)
    errori.data_scadenza = 'La scadenza non può venire prima della data del corso o del documento.'
  if (preavviso && !/^\d{1,3}$/.test(preavviso)) errori.giorni_preavviso = 'Scrivi un numero di giorni, da 0 a 999.'
  if (modulo.file_url.trim() && !/^https?:\/\//i.test(modulo.file_url.trim()))
    errori.file_url = 'Incolla il collegamento completo, che comincia con https://'
  const mostra = (c: keyof typeof errori) => (provato ? errori[c] : undefined)

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setProvato(true)
    if (Object.keys(errori).length > 0) return setEsito({ tipo: 'errore', testo: 'Controlla i campi segnati in rosso.' })
    const dati = {
      personale_id: modulo.personale_id || null,
      tipo: modulo.tipo,
      descrizione: modulo.descrizione.trim() || null,
      data_conseguimento: modulo.data_conseguimento || null,
      data_scadenza: modulo.data_scadenza || null,
      giorni_preavviso: preavviso ? Number(preavviso) : null,
      ente: modulo.ente.trim() || null,
      file_url: modulo.file_url.trim() || null,
      note: modulo.note.trim() || null,
    }
    setInCorso(true)
    setEsito(null)
    if (nuovo) {
      const { data, error } = await supabase.from('personale_documenti').insert(dati).select('id').single()
      setInCorso(false)
      if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
      setIniziale(modulo)
      naviga(`/personale/documenti/${data.id}`, { replace: true, state: { esito: 'Salvato.' } })
      return
    }
    const { error } = await supabase.from('personale_documenti').update(dati).eq('id', id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
    setProvato(false)
    setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    setLetture((n) => n + 1)
  }

  async function elimina() {
    if (!id) return
    setInCorso(true)
    const { error } = await supabase.from('personale_documenti').delete().eq('id', id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    setIniziale(modulo)
    const persona = lettura.stato === 'pronto' ? lettura.documento?.personale_id : null
    naviga(persona ? `/personale/${persona}` : '/personale/corsi', { replace: true })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Corso o documento" guida="uso/05-personale" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/personale/corsi">Torna a corsi e visite</Link>
        </p>
      </>
    )
  }

  const documento = lettura.documento
  const preavvisoEffettivo = documento ? preavvisoDocumento(documento, tipoScelto, preavvisoPredefinito) : preavvisoPredefinito
  const piuRecente = lettura.storico[0]
  const superato = documento && piuRecente && piuRecente.id !== documento.id
  const nomeTipo = tipoScelto?.nome ?? modulo.tipo
  const titolo = nuovo ? 'Nuovo corso o documento' : `${nomeTipo}${documento?.descrizione ? ` (${documento.descrizione})` : ''}`
  const parametriRinnovo = documento
    ? new URLSearchParams({
        ...(documento.personale_id ? { persona: documento.personale_id } : {}),
        tipo: documento.tipo,
        ...(documento.descrizione ? { descrizione: documento.descrizione } : {}),
        ...(documento.ente ? { ente: documento.ente } : {}),
      })
    : null

  return (
    <>
      <p className="briciole">
        <Link to="/personale">Personale</Link> · <Link to="/personale/corsi">Corsi e visite</Link>
        {documento?.persona && (
          <>
            {' '}
            · <Link to={`/personale/${documento.persona.id}`}>{personaDocumento(documento)}</Link>
          </>
        )}
      </p>
      <IntestazionePagina titolo={titolo} guida="uso/05-personale" />

      {documento && (
        <p>
          <EtichettaDocumento documento={documento} preavviso={preavvisoEffettivo} />{' '}
          {personaDocumento(documento)}
          {documento.data_scadenza && (
            <>
              , scade il {formattaData(documento.data_scadenza)} ({quandoScade({ fatta: false, fatta_il: null, data_scadenza: documento.data_scadenza })})
            </>
          )}
        </p>
      )}
      {superato && (
        <p className="messaggio messaggio--avviso">
          Rinnovato: vale il più recente, del{' '}
          <Link to={`/personale/documenti/${piuRecente.id}`}>
            {piuRecente.data_conseguimento ? formattaData(piuRecente.data_conseguimento) : 'documento senza data'}
          </Link>
          . Questo resta nello storico.
        </p>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Il corso o documento">
          <label className="campo">
            <span>Persona</span>
            <select value={modulo.personale_id} onChange={(e) => cambia('personale_id', e.target.value)}>
              <option value="">Da assegnare</option>
              {persone
                .filter((p) => p.attivo || p.id === modulo.personale_id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {nomeCompleto(p)}
                  </option>
                ))}
            </select>
            {!modulo.personale_id && <small className="campo__aiuto">Resta tra quelli da assegnare finché non scegli la persona.</small>}
          </label>
          <label className="campo">
            <span>
              Tipo <span className="obbligatorio">(obbligatorio)</span>
            </span>
            <select value={modulo.tipo} onChange={(e) => ricalcola(modulo.data_conseguimento, e.target.value)} aria-invalid={mostra('tipo') ? true : undefined}>
              <option value="">Scegli</option>
              {tipiPerAmbito(
                tipiPersonale.filter((t) => t.attivo || t.codice === modulo.tipo),
                ['personale'],
              ).map((g) =>
                g.tipi.map((t) => (
                  <option key={t.codice} value={t.codice}>
                    {t.nome}
                  </option>
                )),
              )}
            </select>
            {mostra('tipo') && <small className="campo__errore">{mostra('tipo')}</small>}
            <small className="campo__aiuto">
              {tipoScelto ? `Validità: ${etichettaValidita(tipoScelto.ricorrenza_mesi).toLowerCase()}. ` : ''}
              Manca un tipo? Aggiungilo in <Link to="/scadenze/tipi">Scadenze, Tipi</Link>, tra quelli del Personale.
            </small>
          </label>
          <Campo
            etichetta="Precisazione"
            valore={modulo.descrizione}
            onChange={(v) => cambia('descrizione', v)}
            segnaposto="Per esempio: mantenimento, categoria I, aggiornamento"
          />
          <Campo
            etichetta="Fatto il"
            tipo="date"
            valore={modulo.data_conseguimento}
            onChange={(v) => ricalcola(v, modulo.tipo)}
            aiuto="Il giorno del corso, della visita o del rilascio. Si può lasciare vuoto se non si sa."
          />
          <Campo
            etichetta="Scade il"
            tipo="date"
            valore={modulo.data_scadenza}
            onChange={(v) => cambia('data_scadenza', v)}
            aiuto={
              tipoScelto?.ricorrenza_mesi
                ? 'Proposta dalla data e dalla validità del tipo: cambiala se sull\'attestato è diversa.'
                : 'Vuota se non scade. Per le visite la scrive il medico sul giudizio.'
            }
            errore={mostra('data_scadenza')}
          />
          <Campo
            etichetta="Giorni di preavviso"
            inputMode="numeric"
            valore={modulo.giorni_preavviso}
            onChange={(v) => cambia('giorni_preavviso', v)}
            segnaposto={String(tipoScelto?.giorni_preavviso ?? preavvisoPredefinito)}
            aiuto="Vuoto: quello del tipo o delle Impostazioni."
            errore={mostra('giorni_preavviso')}
          />
          <label className="campo">
            <span>Ente</span>
            <input value={modulo.ente} list="enti-documenti" placeholder="Chi ha fatto il corso o rilasciato il documento" onChange={(e) => cambia('ente', e.target.value)} />
            <datalist id="enti-documenti">
              {enti.map((e) => (
                <option key={e} value={e} />
              ))}
            </datalist>
          </label>
          <Campo
            etichetta="Attestato su Drive"
            tipo="url"
            largo
            valore={modulo.file_url}
            onChange={(v) => cambia('file_url', v)}
            segnaposto="https://drive.google.com/..."
            aiuto="Il collegamento al file dell'attestato o del giudizio. Per le visite nessun dato sanitario: solo le date."
            errore={mostra('file_url')}
          />
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea rows={3} value={modulo.note} onChange={(e) => cambia('note', e.target.value)} />
          </label>
        </Gruppo>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva' : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => naviga(-1)}>
              Annulla
            </button>
          )}
          {documento && !superato && parametriRinnovo && (
            <Link to={`/personale/documenti/nuovo?${parametriRinnovo.toString()}`} className="pulsante pulsante--secondario">
              Registra il rinnovo
            </Link>
          )}
        </div>
        {documento && (
          <p className="testo-tenue">
            Inserito il {formattaDataOra(documento.creato_il)}, ultima modifica il {formattaDataOra(documento.aggiornato_il)}.
            {!superato && ' Quando la persona rifà il corso o la visita, usa Registra il rinnovo: questo resta nello storico.'}
          </p>
        )}
      </form>

      {documento && lettura.storico.length > 1 && (
        <section className="scheda">
          <h2>Storico</h2>
          <ul className="elenco-semplice">
            {lettura.storico.map((d) => (
              <li key={d.id}>
                {d.id === documento.id ? (
                  <strong>Questo</strong>
                ) : (
                  <Link to={`/personale/documenti/${d.id}`}>{d.data_conseguimento ? `Del ${formattaData(d.data_conseguimento)}` : 'Senza data'}</Link>
                )}
                <span className="testo-tenue">
                  {d.data_conseguimento && d.id === documento.id && `, del ${formattaData(d.data_conseguimento)}`}
                  {d.data_scadenza ? `, scadenza ${formattaData(d.data_scadenza)}` : ', non scade'}
                  {d.ente && `, ${d.ente}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {documento && (
        <section className="scheda modulo-cliente">
          <h2>Elimina</h2>
          {!confermaElimina ? (
            <>
              <p className="testo-tenue">Per un documento inserito per sbaglio. Un corso rinnovato non si elimina: resta nello storico.</p>
              <div className="modulo-cliente__azioni">
                <button type="button" className="pulsante pulsante--secondario" onClick={() => setConfermaElimina(true)} disabled={inCorso}>
                  Elimina
                </button>
              </div>
            </>
          ) : (
            <div className="messaggio messaggio--avviso">
              <p>Il documento sparisce e non si può recuperare: confermi?</p>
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

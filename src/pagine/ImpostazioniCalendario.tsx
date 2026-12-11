import { useEffect, useState, type FormEvent } from 'react'
import { formattaDataOra } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Calendario {
  calendario_attivo: boolean
  calendario_id: string | null
  calendario_ultima_sincronizzazione: string | null
  calendario_ultimo_esito: string | null
}

const CAMPI = 'calendario_attivo, calendario_id, calendario_ultima_sincronizzazione, calendario_ultimo_esito'

/** Messaggio leggibile da un errore di supabase.functions.invoke, che mette la risposta in error.context. */
async function messaggioErrore(error: Error): Promise<string> {
  const risposta = (error as { context?: unknown }).context
  if (risposta instanceof Response) {
    try {
      const corpo = (await risposta.json()) as { errore?: string }
      if (corpo.errore) return corpo.errore
    } catch {
      // risposta senza JSON
    }
  }
  return error.message
}

/** Sezione delle Impostazioni per le scadenze nel calendario Google (Edge Function calendario-scadenze). */
export function ImpostazioniCalendario() {
  const [salvato, setSalvato] = useState<Calendario | null>(null)
  const [attivo, setAttivo] = useState(true)
  const [idCalendario, setIdCalendario] = useState('')
  const [errore, setErrore] = useState<string | null>(null)
  const [inCorso, setInCorso] = useState<'salva' | 'sincronizza' | null>(null)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)

  function mostra(dati: Calendario) {
    setSalvato(dati)
    setAttivo(dati.calendario_attivo)
    setIdCalendario(dati.calendario_id ?? '')
  }

  async function carica() {
    const { data, error } = await supabase.from('impostazioni').select(CAMPI).single()
    if (error) return setErrore(error.message)
    mostra(data)
  }

  useEffect(() => {
    void carica()
  }, [])

  const modificato = salvato !== null && (attivo !== salvato.calendario_attivo || idCalendario.trim() !== (salvato.calendario_id ?? ''))
  useAvvisoUscita(modificato)

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const id = idCalendario.trim()
    if (attivo && !id) return setEsito({ tipo: 'errore', testo: "Scrivi l'ID del calendario, oppure spegni il calendario." })
    if (id && !id.includes('@')) {
      return setEsito({ tipo: 'errore', testo: "L'ID del calendario finisce con @group.calendar.google.com: copialo dalle impostazioni del calendario." })
    }
    setInCorso('salva')
    setEsito(null)
    const { data, error } = await supabase
      .from('impostazioni')
      .update({ calendario_attivo: attivo, calendario_id: id || null })
      .eq('id', true)
      .select(CAMPI)
      .single()
    setInCorso(null)
    if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
    mostra(data)
    setEsito({ tipo: 'ok', testo: 'Calendario salvato.' })
  }

  async function sincronizza() {
    setInCorso('sincronizza')
    setEsito(null)
    const { data, error } = await supabase.functions.invoke<{ fatto?: boolean; esito?: string; errore?: string }>(
      'calendario-scadenze',
      { body: {} },
    )
    setInCorso(null)
    if (error) setEsito({ tipo: 'errore', testo: await messaggioErrore(error) })
    else setEsito({ tipo: 'ok', testo: data?.esito ?? 'Calendario sincronizzato.' })
    await carica()
  }

  return (
    <section className="scheda scheda--stretta">
      <h2>Scadenze nel calendario Google</h2>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere il calendario: {errore}
        </p>
      )}
      {!salvato && !errore && <p className="testo-tenue">Caricamento in corso</p>}
      {salvato && (
        <form className="modulo" onSubmit={(e) => void salva(e)} noValidate>
          <p>
            Ogni scadenza aperta è un evento di tutto il giorno, alla data di scadenza, nel calendario Google "Scadenze Idroservice". Il gestionale lo aggiorna da solo ogni 15 minuti: le scadenze fatte o rinnovate spariscono, quelle nuove o cambiate si aggiornano.
          </p>
          <label className="spunta">
            <input
              type="checkbox"
              checked={attivo}
              onChange={(e) => {
                setAttivo(e.target.checked)
                setEsito(null)
              }}
            />
            <span>Aggiorna il calendario da solo</span>
          </label>
          <label className="campo">
            <span>ID del calendario</span>
            <input
              type="text"
              autoComplete="off"
              value={idCalendario}
              onChange={(e) => {
                setIdCalendario(e.target.value)
                setEsito(null)
              }}
            />
            <small className="campo__aiuto">
              In Google Calendar, impostazioni del calendario, Integra calendario. Il calendario va condiviso con l'account di servizio del gestionale con il permesso Apportare modifiche agli eventi.
            </small>
          </label>
          {esito && (
            <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
              {esito.testo}
            </p>
          )}
          <div className="azioni">
            <button type="submit" className="pulsante pulsante--primario" disabled={!modificato || inCorso !== null}>
              {inCorso === 'salva' ? 'Salvataggio in corso' : 'Salva il calendario'}
            </button>
            <button
              type="button"
              className="pulsante pulsante--secondario"
              disabled={modificato || inCorso !== null}
              title={modificato ? 'Salva prima le modifiche' : undefined}
              onClick={() => void sincronizza()}
            >
              {inCorso === 'sincronizza' ? 'Sincronizzazione in corso' : 'Sincronizza adesso'}
            </button>
          </div>
          <p className="testo-tenue">
            {salvato.calendario_ultima_sincronizzazione
              ? `Ultima sincronizzazione riuscita il ${formattaDataOra(salvato.calendario_ultima_sincronizzazione)}.`
              : 'Nessuna sincronizzazione ancora riuscita.'}
          </p>
          {salvato.calendario_ultimo_esito && <p className="testo-tenue">Ultimo esito: {salvato.calendario_ultimo_esito}</p>}
        </form>
      )}
    </section>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { emailValida, normalizzaEmail } from '../lib/clienti'
import { formattaDataOra } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Avvisi {
  avvisi_attivi: boolean
  avvisi_destinatari: string
  avvisi_ogni_giorni: number
  avvisi_ora: number
  avvisi_mittente: string | null
  avvisi_ultimo_invio: string | null
  avvisi_ultimo_esito: string | null
}

interface Modulo {
  attivi: boolean
  destinatari: string
  ogniGiorni: string
  ora: string
  mittente: string
}

const CAMPI = 'avvisi_attivi, avvisi_destinatari, avvisi_ogni_giorni, avvisi_ora, avvisi_mittente, avvisi_ultimo_invio, avvisi_ultimo_esito'

function daAvvisi(a: Avvisi): Modulo {
  return {
    attivi: a.avvisi_attivi,
    destinatari: a.avvisi_destinatari,
    ogniGiorni: String(a.avvisi_ogni_giorni),
    ora: String(a.avvisi_ora),
    mittente: a.avvisi_mittente ?? '',
  }
}

function frequenza(giorni: number): string {
  if (giorni === 1) return 'ogni giorno'
  if (giorni === 7) return 'una volta a settimana'
  if (giorni === 14) return 'ogni due settimane'
  return `ogni ${giorni} giorni`
}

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

/** Sezione delle Impostazioni per la mail automatica delle scadenze (Edge Function avvisi-scadenze, Resend). */
export function ImpostazioniAvvisi() {
  const [salvati, setSalvati] = useState<Avvisi | null>(null)
  const [modulo, setModulo] = useState<Modulo | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [inCorso, setInCorso] = useState<'salva' | 'prova' | null>(null)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)

  async function carica() {
    const { data, error } = await supabase.from('impostazioni').select(CAMPI).single()
    if (error) return setErrore(error.message)
    setSalvati(data)
    setModulo(daAvvisi(data))
  }

  useEffect(() => {
    void carica()
  }, [])

  const iniziale = salvati ? daAvvisi(salvati) : null
  const modificato =
    modulo !== null && iniziale !== null && (Object.keys(modulo) as (keyof Modulo)[]).some((k) => modulo[k] !== iniziale[k])
  useAvvisoUscita(modificato)

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => (m ? { ...m, [campo]: valore } : m))
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!modulo) return
    const destinatari = modulo.destinatari
      .split(/[,;\s]+/)
      .map(normalizzaEmail)
      .filter((d): d is string => Boolean(d))
    if (!destinatari.length) return setEsito({ tipo: 'errore', testo: 'Scrivi almeno un indirizzo a cui mandare la mail.' })
    const sbagliato = destinatari.find((d) => !emailValida(d))
    if (sbagliato) return setEsito({ tipo: 'errore', testo: `L'indirizzo ${sbagliato} non è valido: controlla che sia scritto come nome@dominio.it.` })
    const ogniGiorni = Number(modulo.ogniGiorni.trim())
    if (!Number.isInteger(ogniGiorni) || ogniGiorni < 1 || ogniGiorni > 31) {
      return setEsito({ tipo: 'errore', testo: 'Ogni quanti giorni: un numero intero da 1 (ogni giorno) a 31.' })
    }
    const mittente = modulo.mittente.trim()
    if (mittente && !/@/.test(mittente)) {
      return setEsito({ tipo: 'errore', testo: 'Il mittente deve contenere un indirizzo, per esempio Gestionale <avvisi@idroserviceubertini.it>.' })
    }
    setInCorso('salva')
    setEsito(null)
    const { data, error } = await supabase
      .from('impostazioni')
      .update({
        avvisi_attivi: modulo.attivi,
        avvisi_destinatari: destinatari.join(', '),
        avvisi_ogni_giorni: ogniGiorni,
        avvisi_ora: Number(modulo.ora),
        avvisi_mittente: mittente || null,
      })
      .eq('id', true)
      .select(CAMPI)
      .single()
    setInCorso(null)
    if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
    setSalvati(data)
    setModulo(daAvvisi(data))
    setEsito({ tipo: 'ok', testo: 'Avvisi salvati.' })
  }

  async function prova() {
    setInCorso('prova')
    setEsito(null)
    const { data, error } = await supabase.functions.invoke<{ inviata?: boolean; esito?: string; errore?: string }>(
      'avvisi-scadenze',
      { body: { prova: true } },
    )
    setInCorso(null)
    if (error) setEsito({ tipo: 'errore', testo: await messaggioErrore(error) })
    else setEsito({ tipo: 'ok', testo: data?.esito ?? 'Prova mandata.' })
    await carica()
  }

  return (
    <section className="scheda scheda--stretta">
      <h2>Avvisi delle scadenze via email</h2>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere gli avvisi: {errore}
        </p>
      )}
      {!modulo && !errore && <p className="testo-tenue">Caricamento in corso</p>}
      {modulo && salvati && (
        <form className="modulo" onSubmit={(e) => void salva(e)} noValidate>
          <p>
            Una mail con le <Link to="/scadenze?vista=da-guardare">scadenze da guardare</Link>: quelle scadute e quelle entrate nel preavviso, di azienda, mezzi, personale, clienti e attrezzature. Parte solo se c'è qualcosa.
          </p>
          <label className="spunta">
            <input type="checkbox" checked={modulo.attivi} onChange={(e) => cambia('attivi', e.target.checked)} />
            <span>Avvisi automatici attivi</span>
          </label>
          <p className="campo__aiuto">
            Spuntata: l'app manda la mail da sola, con la frequenza e dall'ora scritte qui sotto. Non spuntata: non parte niente in automatico, solo la prova con il pulsante in fondo.
          </p>
          <div className="gruppo__campi">
            <label className="campo">
              <span>Ogni quanti giorni</span>
              <input inputMode="numeric" value={modulo.ogniGiorni} onChange={(e) => cambia('ogniGiorni', e.target.value)} />
              <small className="campo__aiuto">1 ogni giorno, 7 una volta a settimana.</small>
            </label>
            <label className="campo">
              <span>Dalle ore</span>
              <select value={modulo.ora} onChange={(e) => cambia('ora', e.target.value)}>
                {Array.from({ length: 24 }, (_, ora) => (
                  <option key={ora} value={String(ora)}>
                    {String(ora).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
              <small className="campo__aiuto">Il controllo si fa ogni ora: la mail arriva entro l'ora dopo.</small>
            </label>
          </div>
          <label className="campo">
            <span>A chi</span>
            <input
              type="text"
              inputMode="email"
              autoComplete="off"
              value={modulo.destinatari}
              onChange={(e) => cambia('destinatari', e.target.value)}
            />
            <small className="campo__aiuto">
              Più indirizzi separati da virgola. Finché il dominio non è verificato in Resend, la mail arriva solo all'indirizzo con cui è aperto l'account Resend (idroservicesrlubertini@gmail.com).
            </small>
          </label>
          <label className="campo">
            <span>Mittente</span>
            <input
              type="text"
              autoComplete="off"
              placeholder="Vuoto: indirizzo di prova di Resend"
              value={modulo.mittente}
              onChange={(e) => cambia('mittente', e.target.value)}
            />
            <small className="campo__aiuto">
              Per esempio Gestionale Idroservice &lt;avvisi@idroserviceubertini.it&gt;: si usa solo dopo aver verificato il dominio in Resend.
            </small>
          </label>
          {esito && (
            <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
              {esito.testo}
            </p>
          )}
          <div className="azioni">
            <button type="submit" className="pulsante pulsante--primario" disabled={!modificato || inCorso !== null}>
              {inCorso === 'salva' ? 'Salvataggio in corso' : 'Salva gli avvisi'}
            </button>
            <button
              type="button"
              className="pulsante pulsante--secondario"
              disabled={modificato || inCorso !== null}
              title={modificato ? 'Salva prima le modifiche' : undefined}
              onClick={() => void prova()}
            >
              {inCorso === 'prova' ? 'Invio in corso' : 'Manda una prova adesso'}
            </button>
          </div>
          <p className="testo-tenue">
            {salvati.avvisi_attivi
              ? `Attivi: ${frequenza(salvati.avvisi_ogni_giorni)}, dalle ${String(salvati.avvisi_ora).padStart(2, '0')}:00.`
              : 'Spenti: la mail parte solo con la prova.'}{' '}
            {salvati.avvisi_ultimo_invio
              ? `Ultima mail programmata il ${formattaDataOra(salvati.avvisi_ultimo_invio)}.`
              : 'Nessuna mail programmata ancora mandata.'}
          </p>
          {salvati.avvisi_ultimo_esito && <p className="testo-tenue">Ultimo esito: {salvati.avvisi_ultimo_esito}</p>}
        </form>
      )}
    </section>
  )
}

import { useState, type FormEvent } from 'react'
import type { AuthError } from '@supabase/supabase-js'
import { SchermataSemplice } from '../componenti/SchermataSemplice'
import { supabase } from '../lib/supabase'

/** Traduce gli errori di Supabase Auth in messaggi comprensibili. */
export function messaggioErroreAccesso(errore: AuthError): string {
  switch (errore.code) {
    case 'invalid_credentials':
      return 'Email o password non corrette.'
    case 'email_not_confirmed':
      return "L'indirizzo email non è ancora confermato: chiedi all'amministratore di confermarlo."
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Troppi tentativi ravvicinati: riprova tra qualche minuto.'
    case 'weak_password':
      return 'La password è troppo debole: scegline una più lunga e meno prevedibile.'
    case 'same_password':
      return 'La nuova password deve essere diversa da quella attuale.'
  }
  if (errore.name === 'AuthRetryableFetchError' || errore.status === 0) {
    return 'Collegamento non riuscito: controlla la connessione e riprova.'
  }
  return `Operazione non riuscita: ${errore.message}`
}

// Un link di recupero scaduto torna all'app con l'errore nell'indirizzo:
// main.tsx lo conserva qui prima che il router cambi pagina.
function leggiErroreDalLink(): string | null {
  const messaggio = sessionStorage.getItem('erroreAccesso')
  if (!messaggio) return null
  sessionStorage.removeItem('erroreAccesso')
  return 'Il link ricevuto per email non è più valido. Chiedine uno nuovo con "Password dimenticata?".'
}

export function Accesso() {
  const [modo, setModo] = useState<'entra' | 'recupero'>('entra')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(leggiErroreDalLink)
  const [avviso, setAvviso] = useState<string | null>(null)

  async function entra(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setInCorso(true)
    setErrore(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setInCorso(false)
    if (error) setErrore(messaggioErroreAccesso(error))
    // Se l'accesso riesce, l'app cambia schermata da sola.
  }

  async function chiediLink(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setInCorso(true)
    setErrore(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reimposta-password`,
    })
    setInCorso(false)
    if (error) {
      setErrore(messaggioErroreAccesso(error))
      return
    }
    setAvviso(
      "Se l'indirizzo corrisponde a un accesso dell'app, tra poco arriva un'email con il link per scegliere una nuova password. Controlla anche lo spam.",
    )
  }

  function cambiaModo(nuovo: 'entra' | 'recupero') {
    setModo(nuovo)
    setErrore(null)
    setAvviso(null)
  }

  return (
    <SchermataSemplice>
      {modo === 'entra' ? (
        <form className="modulo" onSubmit={entra}>
          <h1>Accedi</h1>
          <label className="campo">
            <span>Email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="campo">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {errore && (
            <p className="messaggio messaggio--errore" role="alert">
              {errore}
            </p>
          )}
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
            {inCorso ? 'Accesso in corso' : 'Entra'}
          </button>
          <button type="button" className="collegamento" onClick={() => cambiaModo('recupero')}>
            Password dimenticata?
          </button>
        </form>
      ) : (
        <form className="modulo" onSubmit={chiediLink}>
          <h1>Nuova password</h1>
          <p className="testo-tenue">Scrivi l'email dell'accesso: ti mandiamo un link per sceglierne una nuova.</p>
          <label className="campo">
            <span>Email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {errore && (
            <p className="messaggio messaggio--errore" role="alert">
              {errore}
            </p>
          )}
          {avviso && (
            <p className="messaggio messaggio--ok" role="status">
              {avviso}
            </p>
          )}
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || avviso !== null}>
            {inCorso ? 'Invio in corso' : 'Mandami il link'}
          </button>
          <button type="button" className="collegamento" onClick={() => cambiaModo('entra')}>
            Torna all'accesso
          </button>
        </form>
      )}
    </SchermataSemplice>
  )
}

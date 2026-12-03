import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { SchermataSemplice } from '../componenti/SchermataSemplice'
import { LUNGHEZZA_MINIMA_PASSWORD } from '../config'
import { useAccesso } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { messaggioErroreAccesso } from './Accesso'

/**
 * Scelta di una nuova password. Ci si arriva dal link di recupero ricevuto per email
 * oppure da Impostazioni, per cambiarla quando si è già dentro.
 */
export function ReimpostaPassword() {
  const { fineRecupero } = useAccesso()
  const naviga = useNavigate()
  const [password, setPassword] = useState('')
  const [conferma, setConferma] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const [fatto, setFatto] = useState(false)

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setErrore(null)
    if (password.length < LUNGHEZZA_MINIMA_PASSWORD) {
      setErrore(`La password deve avere almeno ${LUNGHEZZA_MINIMA_PASSWORD} caratteri.`)
      return
    }
    if (password !== conferma) {
      setErrore('Le due password non coincidono.')
      return
    }
    setInCorso(true)
    const { error } = await supabase.auth.updateUser({ password })
    setInCorso(false)
    if (error) {
      setErrore(messaggioErroreAccesso(error))
      return
    }
    setFatto(true)
  }

  function continua() {
    fineRecupero()
    naviga('/', { replace: true })
  }

  return (
    <SchermataSemplice>
      {fatto ? (
        <div className="modulo">
          <h1>Password aggiornata</h1>
          <p className="messaggio messaggio--ok" role="status">
            La nuova password è salvata. Ricordati di aggiornarla anche su Dashlane.
          </p>
          <button type="button" className="pulsante pulsante--primario" onClick={continua}>
            Vai alla home
          </button>
        </div>
      ) : (
        <form className="modulo" onSubmit={salva}>
          <h1>Scegli una nuova password</h1>
          <p className="testo-tenue">Almeno {LUNGHEZZA_MINIMA_PASSWORD} caratteri.</p>
          <label className="campo">
            <span>Nuova password</span>
            <input
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label className="campo">
            <span>Ripeti la nuova password</span>
            <input
              type="password"
              autoComplete="new-password"
              required
              value={conferma}
              onChange={(e) => setConferma(e.target.value)}
            />
          </label>
          {errore && (
            <p className="messaggio messaggio--errore" role="alert">
              {errore}
            </p>
          )}
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
            {inCorso ? 'Salvataggio in corso' : 'Salva la nuova password'}
          </button>
          <button type="button" className="collegamento" onClick={continua}>
            Annulla
          </button>
        </form>
      )}
    </SchermataSemplice>
  )
}

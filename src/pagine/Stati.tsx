import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchermataSemplice } from '../componenti/SchermataSemplice'
import { useAccesso } from '../lib/auth'

/** Login valido ma nessun profilo nel database: l'utente non è ancora abilitato. */
export function NonAbilitato() {
  const { accesso, esci } = useAccesso()
  const email = accesso.stato === 'collegato' ? accesso.sessione.user.email : undefined
  const erroreProfilo = accesso.stato === 'collegato' ? accesso.erroreProfilo : null

  return (
    <SchermataSemplice>
      <div className="modulo">
        {erroreProfilo ? (
          <>
            <h1>Profilo non raggiungibile</h1>
            <p>Non riesco a leggere il tuo profilo dal database. Controlla la connessione e riprova.</p>
            <button type="button" className="pulsante pulsante--primario" onClick={() => window.location.reload()}>
              Riprova
            </button>
          </>
        ) : (
          <>
            <h1>Accesso non ancora abilitato</h1>
            <p>
              Il login {email ? `con ${email} ` : ''}è corretto, ma questo accesso non ha ancora un ruolo
              nell'app. Chiedi all'amministratore di abilitarlo.
            </p>
          </>
        )}
        <button type="button" className="pulsante pulsante--secondario" onClick={() => void esci()}>
          Esci
        </button>
      </div>
    </SchermataSemplice>
  )
}

/** Schermata per l'accesso del terminale Zebra TC22: arriva nella fase 3. */
export function MagazzinoTerminale() {
  const { esci } = useAccesso()
  return (
    <SchermataSemplice>
      <div className="modulo">
        <h1>Terminale magazzino</h1>
        <p>
          Da qui i tecnici registreranno uscite e rientri di materiale per cantiere leggendo le etichette. La
          schermata arriva nella fase 3.
        </p>
        <button type="button" className="pulsante pulsante--secondario" onClick={() => void esci()}>
          Esci
        </button>
      </div>
    </SchermataSemplice>
  )
}

export function NonTrovata() {
  return (
    <>
      <IntestazionePagina titolo="Pagina non trovata" />
      <section className="scheda">
        <p>Questo indirizzo non corrisponde a nessuna schermata.</p>
        <Link to="/" className="pulsante pulsante--primario">
          Torna alla home
        </Link>
      </section>
    </>
  )
}

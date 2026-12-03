import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { VERSIONE_APP } from '../config'
import { useAccesso } from '../lib/auth'
import { Icona, type NomeIcona } from './Icona'
import { Marchio } from './Marchio'

interface Voce {
  a: string
  etichetta: string
  icona: NomeIcona
}

// Stesse voci e stesso ordine del prototipo approvato da Simone e Francesco.
const VOCI: Voce[] = [
  { a: '/', etichetta: 'Home', icona: 'home' },
  { a: '/clienti', etichetta: 'Clienti', icona: 'clienti' },
  { a: '/lavori', etichetta: 'Cantieri e interventi', icona: 'cantieri' },
  { a: '/rapportini', etichetta: 'Rapportini', icona: 'rapportini' },
  { a: '/da-fatturare', etichetta: 'Da fatturare', icona: 'fatturare' },
  { a: '/certificazioni', etichetta: 'Certificazioni', icona: 'certificazioni' },
  { a: '/scadenze', etichetta: 'Scadenze', icona: 'scadenze' },
  { a: '/personale', etichetta: 'Ore e personale', icona: 'ore' },
  { a: '/magazzino', etichetta: 'Magazzino', icona: 'magazzino' },
]

const VOCI_SERVIZIO: Voce[] = [
  { a: '/impostazioni', etichetta: 'Impostazioni', icona: 'impostazioni' },
  { a: '/guida', etichetta: 'Guida', icona: 'guida' },
]

function classeVoce({ isActive }: { isActive: boolean }) {
  return isActive ? 'voce voce--attiva' : 'voce'
}

/** Struttura delle schermate dell'ufficio: menu laterale e contenuto. */
export function Layout() {
  const { accesso, esci } = useAccesso()
  const [menuAperto, setMenuAperto] = useState(false)
  const posizione = useLocation()

  // Su telefono il menu si chiude da solo quando si cambia schermata.
  useEffect(() => setMenuAperto(false), [posizione.pathname])

  const nome = accesso.stato === 'collegato' ? accesso.profilo?.nome : undefined

  return (
    <div className="struttura">
      <a className="salta-al-contenuto" href="#contenuto">
        Vai al contenuto
      </a>
      <aside className={menuAperto ? 'menu menu--aperto' : 'menu'}>
        <div className="menu__testa">
          <Link to="/" className="menu__marchio" aria-label="Home">
            <Marchio />
          </Link>
          <button
            type="button"
            className="menu__interruttore"
            aria-expanded={menuAperto}
            aria-controls="navigazione"
            onClick={() => setMenuAperto((aperto) => !aperto)}
          >
            <Icona nome="menu" />
            Menu
          </button>
        </div>
        <nav id="navigazione" className="menu__navigazione" aria-label="Menu principale">
          <div className="menu__gruppo">
            {VOCI.map((voce) => (
              <NavLink key={voce.a} to={voce.a} end={voce.a === '/'} className={classeVoce}>
                <Icona nome={voce.icona} />
                {voce.etichetta}
              </NavLink>
            ))}
          </div>
          <div className="menu__gruppo menu__gruppo--servizio">
            {VOCI_SERVIZIO.map((voce) => (
              <NavLink key={voce.a} to={voce.a} className={classeVoce}>
                <Icona nome={voce.icona} />
                {voce.etichetta}
              </NavLink>
            ))}
            <button type="button" className="voce voce--pulsante" onClick={() => void esci()}>
              <Icona nome="esci" />
              Esci
            </button>
          </div>
          <p className="menu__piede">
            {nome && (
              <>
                Collegato come {nome}
                <br />
              </>
            )}
            Versione {VERSIONE_APP}
          </p>
        </nav>
      </aside>
      <main className="contenuto" id="contenuto" tabIndex={-1}>
        <div className="contenuto__interno">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

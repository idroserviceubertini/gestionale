import type { ReactNode } from 'react'
import { Marchio } from './Marchio'

/** Schermata centrata senza menu: accesso, caricamento, messaggi di stato. */
export function SchermataSemplice({ children }: { children: ReactNode }) {
  return (
    <div className="schermata-semplice">
      <div className="schermata-semplice__scheda">
        <Marchio chiaro={false} />
        {children}
      </div>
    </div>
  )
}

export function Caricamento() {
  return (
    <div className="caricamento" role="status">
      <span className="caricamento__punto" aria-hidden="true" />
      Caricamento in corso
    </div>
  )
}

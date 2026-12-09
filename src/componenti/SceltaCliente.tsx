import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { etichettaCategoria, type Cliente } from '../lib/clienti'

interface Props {
  etichetta: string
  /** Tutti i clienti, già caricati; null mentre si caricano. */
  clienti: Cliente[] | null
  valore: string | null
  onChange: (id: string | null) => void
  aiuto?: string
  obbligatorio?: string
}

const MASSIMO_RISULTATI = 8

/** Scelta di un cliente con la ricerca per nome, comune, partita IVA o codice Levante. */
export function SceltaCliente({ etichetta, clienti, valore, onChange, aiuto, obbligatorio }: Props) {
  const [ricerca, setRicerca] = useState('')
  const [cambia, setCambia] = useState(false)
  const idCampo = useId()
  const scelto = valore ? (clienti?.find((c) => c.id === valore) ?? null) : null

  const risultati = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    if (!clienti || parole.length === 0) return []
    return clienti
      .filter((c) => !c.archiviato)
      .filter((c) => {
        const testo = [c.denominazione, c.comune, c.indirizzo, c.partita_iva, c.codice_fiscale, c.codice_esterno, c.referente]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return parole.every((p) => testo.includes(p))
      })
      .slice(0, MASSIMO_RISULTATI)
  }, [clienti, ricerca])

  function scegli(id: string | null) {
    onChange(id)
    setRicerca('')
    setCambia(false)
  }

  const intestazione = (
    <span id={`${idCampo}-etichetta`}>
      {etichetta}
      {obbligatorio && <span className="obbligatorio"> ({obbligatorio})</span>}
    </span>
  )

  if (valore && !cambia) {
    return (
      <div className="campo campo--largo">
        {intestazione}
        <div className="scelta-cliente__scelto">
          {scelto ? (
            <span>
              <Link to={`/clienti/${scelto.id}`} target="_blank" rel="noopener" className="forte">
                {scelto.denominazione}
              </Link>
              <span className="sotto">
                {etichettaCategoria(scelto.categoria)}
                {scelto.comune && `, ${scelto.comune}`}
                {scelto.archiviato && ', archiviato'}
              </span>
            </span>
          ) : (
            <span className="testo-tenue">{clienti ? 'Cliente non trovato' : 'Caricamento in corso'}</span>
          )}
          <span className="scelta-cliente__azioni">
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setCambia(true)}>
              Cambia
            </button>
            {!obbligatorio && (
              <button type="button" className="pulsante pulsante--secondario" onClick={() => scegli(null)}>
                Togli
              </button>
            )}
          </span>
        </div>
        {aiuto && <small className="campo__aiuto">{aiuto}</small>}
      </div>
    )
  }

  return (
    <div className="campo campo--largo scelta-cliente">
      <label htmlFor={idCampo}>{intestazione}</label>
      <input
        id={idCampo}
        type="search"
        autoComplete="off"
        placeholder={clienti ? 'Cerca per nome, comune, P.IVA o codice Levante' : 'Caricamento dei clienti in corso'}
        disabled={!clienti}
        value={ricerca}
        onChange={(e) => setRicerca(e.target.value)}
        aria-describedby={`${idCampo}-risultati`}
      />
      <div id={`${idCampo}-risultati`} aria-live="polite">
        {ricerca.trim() && risultati.length === 0 && (
          <p className="scelta-cliente__vuoto">
            Nessun cliente trovato.{' '}
            <Link to="/clienti/nuovo" target="_blank" rel="noopener">
              Crea il cliente
            </Link>{' '}
            in un'altra scheda: quando torni qui lo trovi.
          </p>
        )}
        {risultati.length > 0 && (
          <ul className="scelta-cliente__risultati">
            {risultati.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => scegli(c.id)}>
                  <span className="forte">{c.denominazione}</span>
                  <span className="sotto">
                    {etichettaCategoria(c.categoria)}
                    {c.indirizzo && `, ${c.indirizzo}`}
                    {c.comune && `, ${c.comune}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {cambia && (
        <button type="button" className="collegamento scelta-cliente__annulla" onClick={() => setCambia(false)}>
          Lascia il cliente scelto
        </button>
      )}
      {aiuto && <small className="campo__aiuto">{aiuto}</small>}
    </div>
  )
}

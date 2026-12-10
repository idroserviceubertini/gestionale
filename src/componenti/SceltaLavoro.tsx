import { useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { etichettaStato, etichettaTipo, type LavoroElenco } from '../lib/lavori'
import { cercaLavori, type LavoroProposto } from '../lib/rapportini'
import { Caricamento } from './SchermataSemplice'

interface Props {
  etichetta: string
  /** Tutti i lavori, già caricati; null mentre si caricano. */
  lavori: LavoroElenco[] | null
  valore: string | null
  onChange: (lavoro: LavoroElenco | null) => void
  /** Lavori che somigliano a quello che ha scritto il tecnico, dal più probabile. */
  proposte?: LavoroProposto[]
  /** Con il lavoro scelto compare anche "Togli", per tornare senza lavoro. */
  togli?: string
  aiuto?: string
  /** Rilegge i lavori, per trovare quello appena creato in un'altra scheda. */
  onRileggi?: () => void
}

/** Riga di un lavoro nei risultati: numero, titolo, cliente, luogo, tipo e stato. */
function DescrizioneLavoro({ l }: { l: LavoroElenco }) {
  return (
    <>
      <span className="forte">
        {l.codice} {l.titolo}
      </span>
      <span className="sotto">
        {l.cliente?.denominazione ?? 'Senza cliente'}
        {(l.indirizzo || l.comune) && `, ${[l.indirizzo, l.comune].filter(Boolean).join(', ')}`}. {etichettaTipo(l.tipo)},{' '}
        {etichettaStato(l.stato).toLowerCase()}
      </span>
    </>
  )
}

/** Scelta di un lavoro, anche chiuso o fatturato: proposte dal nome scritto dal tecnico e ricerca libera. */
export function SceltaLavoro({ etichetta, lavori, valore, onChange, proposte = [], togli, aiuto, onRileggi }: Props) {
  const [ricerca, setRicerca] = useState('')
  const [cambia, setCambia] = useState(false)
  const idCampo = useId()
  const scelto = valore ? (lavori?.find((l) => l.id === valore) ?? null) : null
  const trovati = useMemo(() => (lavori ? cercaLavori(lavori, ricerca) : []), [lavori, ricerca])

  function scegli(l: LavoroElenco | null) {
    onChange(l)
    setRicerca('')
    setCambia(false)
  }

  if (valore && !cambia) {
    return (
      <div className="campo campo--largo">
        <span>{etichetta}</span>
        <div className="scelta-cliente__scelto">
          {scelto ? (
            <span>
              <Link to={`/lavori/${scelto.id}`} target="_blank" rel="noopener" className="forte">
                {scelto.codice} {scelto.titolo}
              </Link>
              <span className="sotto">
                {scelto.cliente?.denominazione ?? 'Senza cliente'}
                {(scelto.indirizzo || scelto.comune) && `, ${[scelto.indirizzo, scelto.comune].filter(Boolean).join(', ')}`}.{' '}
                {etichettaTipo(scelto.tipo)}, {etichettaStato(scelto.stato).toLowerCase()}
              </span>
            </span>
          ) : (
            <span className="testo-tenue">{lavori ? 'Lavoro non trovato' : 'Caricamento in corso'}</span>
          )}
          <span className="scelta-cliente__azioni">
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setCambia(true)}>
              Cambia
            </button>
            {togli && (
              <button type="button" className="pulsante pulsante--secondario" onClick={() => scegli(null)}>
                {togli}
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
      <span>{etichetta}</span>
      {lavori === null && <Caricamento />}
      {proposte.length > 0 && (
        <>
          <span className="testo-tenue">Proposti dal nome scritto dal tecnico</span>
          <ul className="scelta-cliente__risultati">
            {proposte.map(({ lavoro: l }) => (
              <li key={l.id}>
                <button type="button" onClick={() => scegli(l)}>
                  <DescrizioneLavoro l={l} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <label htmlFor={idCampo} className="nascosto">
        Cerca un lavoro
      </label>
      <input
        id={idCampo}
        type="search"
        autoComplete="off"
        placeholder={lavori ? 'Cerca per numero, titolo, cliente, via o comune' : 'Caricamento dei lavori in corso'}
        disabled={!lavori}
        value={ricerca}
        onChange={(e) => setRicerca(e.target.value)}
        aria-describedby={`${idCampo}-risultati`}
      />
      <div id={`${idCampo}-risultati`} aria-live="polite">
        {ricerca.trim() && trovati.length === 0 && (
          <p className="scelta-cliente__vuoto">
            Nessun lavoro trovato.{' '}
            <Link to="/lavori/nuovo" target="_blank" rel="noopener">
              Crea il lavoro
            </Link>{' '}
            in un'altra scheda
            {onRileggi ? (
              <>
                , poi{' '}
                <button type="button" className="collegamento" onClick={onRileggi}>
                  rileggi i lavori
                </button>
                .
              </>
            ) : (
              '.'
            )}
          </p>
        )}
        {trovati.length > 0 && (
          <ul className="scelta-cliente__risultati">
            {trovati.map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => scegli(l)}>
                  <DescrizioneLavoro l={l} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {cambia && (
        <button type="button" className="collegamento scelta-cliente__annulla" onClick={() => setCambia(false)}>
          Lascia il lavoro scelto
        </button>
      )}
      {aiuto && <small className="campo__aiuto">{aiuto}</small>}
    </div>
  )
}

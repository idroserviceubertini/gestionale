import { useId, useMemo, useState } from 'react'
import { bolleCorrispondenti, cercaBolle, SENZA_NUMERO, testoBolla, type BollaBreve } from '../lib/bolleCantiere'
import { formattaData } from '../lib/formato'
import { Caricamento } from './SchermataSemplice'

interface Props {
  /** Bolle dell'ultimo anno; null mentre si caricano. */
  bolle: BollaBreve[] | null
  /** Lavoro del rapportino: le bolle consegnate lì vengono prima. */
  lavoroId: string | null
  /** Numero della bolla scritto sul foglio. */
  scritta: string
  /** Fornitore indicato sul foglio con la freccia. */
  fornitore: string
  attuale: BollaBreve | null
  onScegli: (bolla: BollaBreve | null) => void
  onScritta: (testo: string) => void
  onChiudi: () => void
}

const MASSIMO = 12

/** Scelta della bolla da cui viene un materiale del rapportino: proposte dal numero scritto e ricerca libera. */
export function SceltaBolla({ bolle, lavoroId, scritta, fornitore, attuale, onScegli, onScritta, onChiudi }: Props) {
  const [ricerca, setRicerca] = useState('')
  const idScritta = useId()
  const idRicerca = useId()

  const proposte = useMemo(() => {
    if (!bolle) return []
    if (ricerca.trim()) return cercaBolle(ricerca, bolle).slice(0, MASSIMO)
    const elenco: BollaBreve[] = []
    const aggiungi = (b: BollaBreve) => !elenco.some((x) => x.id === b.id) && elenco.push(b)
    if (scritta && scritta !== SENZA_NUMERO) bolleCorrispondenti(scritta, bolle, lavoroId).forEach(aggiungi)
    const f = fornitore.trim().toLowerCase()
    if (f) bolle.filter((b) => b.fornitore.toLowerCase().includes(f) && (!lavoroId || b.lavoroId === lavoroId)).forEach(aggiungi)
    if (lavoroId) bolle.filter((b) => b.lavoroId === lavoroId).forEach(aggiungi)
    return elenco.slice(0, MASSIMO)
  }, [bolle, ricerca, scritta, fornitore, lavoroId])

  return (
    <div className="scelta-bolla">
      <div className="scelta-bolla__campi">
        <label className="campo" htmlFor={idScritta}>
          <span>Numero scritto sul rapportino</span>
          <input
            id={idScritta}
            value={scritta === SENZA_NUMERO ? '' : scritta}
            placeholder={scritta === SENZA_NUMERO ? 'Senza numero' : ''}
            maxLength={60}
            onChange={(e) => onScritta(e.target.value)}
          />
        </label>
        <label className="campo" htmlFor={idRicerca}>
          <span>Cerca la bolla</span>
          <input
            id={idRicerca}
            type="search"
            value={ricerca}
            placeholder="Numero o fornitore"
            autoFocus
            onChange={(e) => setRicerca(e.target.value)}
          />
        </label>
      </div>
      {bolle === null && <Caricamento />}
      {bolle !== null && proposte.length === 0 && (
        <p className="testo-tenue">
          {ricerca.trim()
            ? 'Nessuna bolla dell\'ultimo anno corrisponde.'
            : 'Nessuna bolla proposta: cerca per numero o fornitore.'}{' '}
          Se la bolla non è ancora caricata, caricala da Magazzino, Carica bolle e fatture: il numero scritto resta e la
          colleghi dopo.
        </p>
      )}
      {proposte.length > 0 && (
        <ul className="scelta-cliente__risultati">
          {proposte.map((b) => {
            const scelta = attuale?.id === b.id
            return (
              <li key={b.id}>
                <button type="button" className={scelta ? 'scelto' : undefined} aria-pressed={scelta} onClick={() => onScegli(b)}>
                  <span className="forte">Bolla {testoBolla(b)}</span>
                  <span className="sotto">
                    Del {formattaData(b.data)}.{' '}
                    {b.lavoroId === null
                      ? 'Consegnata in magazzino.'
                      : !lavoroId
                        ? 'Consegnata in cantiere.'
                        : b.lavoroId === lavoroId
                          ? 'Consegnata in questo cantiere.'
                          : 'Consegnata in un altro cantiere.'}
                    {scelta && ' Collegata.'}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="scelta-cliente__azioni">
        {attuale && (
          <button type="button" className="pulsante pulsante--secondario" onClick={() => onScegli(null)}>
            Togli la bolla
          </button>
        )}
        <button type="button" className="pulsante pulsante--secondario" onClick={onChiudi}>
          Chiudi
        </button>
      </div>
    </div>
  )
}

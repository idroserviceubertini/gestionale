import { etichettaRicorrenza, etichettaValidita, RICORRENZE, RICORRENZE_SETTIMANE } from '../lib/scadenze'

interface Props {
  /** Codice della ripetizione: "m12", "s2" o "" (vedi codiceRipetizione). */
  valore: string
  onChange: (valore: string) => void
  /** Testo della scelta vuota, per esempio "Una volta". */
  vuota: string
  /** Validità del personale: solo mesi e anni, con le etichette "1 anno", "5 anni". */
  validita?: boolean
}

/** Tendina della ripetizione di una scadenza o della validità di un documento: settimane, mesi e anni fino a 20. */
export function SceltaRipetizione({ valore, onChange, vuota, validita = false }: Props) {
  const mesi = RICORRENZE.filter((m) => m < 12 || m === 18)
  const anni = RICORRENZE.filter((m) => m >= 12 && m !== 18)
  const etichetta = (m: number) => (validita ? etichettaValidita(m) : etichettaRicorrenza(m))
  const conosciuto =
    !valore ||
    (valore.startsWith('m') && RICORRENZE.some((m) => `m${m}` === valore)) ||
    (!validita && valore.startsWith('s') && RICORRENZE_SETTIMANE.some((s) => `s${s}` === valore))
  const altro = valore.startsWith('s')
    ? etichettaRicorrenza(null, Number(valore.slice(1)))
    : validita
      ? etichettaValidita(Number(valore.slice(1)))
      : etichettaRicorrenza(Number(valore.slice(1)))

  return (
    <select value={valore} onChange={(e) => onChange(e.target.value)}>
      <option value="">{vuota}</option>
      {!validita && (
        <optgroup label="Settimane">
          {RICORRENZE_SETTIMANE.map((s) => (
            <option key={`s${s}`} value={`s${s}`}>
              {etichettaRicorrenza(null, s)}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Mesi">
        {mesi.map((m) => (
          <option key={`m${m}`} value={`m${m}`}>
            {etichetta(m)}
          </option>
        ))}
      </optgroup>
      <optgroup label="Anni">
        {anni.map((m) => (
          <option key={`m${m}`} value={`m${m}`}>
            {etichetta(m)}
          </option>
        ))}
      </optgroup>
      {!conosciuto && <option value={valore}>{altro}</option>}
    </select>
  )
}

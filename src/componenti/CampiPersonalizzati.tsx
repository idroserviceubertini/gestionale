import { Link } from 'react-router'
import type { CampoPersonalizzato, ValoriTesto } from '../lib/campiPersonalizzati'
import { Gruppo } from './Modulo'

interface Props {
  /** Solo i campi attivi della scheda. */
  campi: CampoPersonalizzato[]
  valori: ValoriTesto
  onChange: (chiave: string, valore: string) => void
}

/** Campi aggiunti dall'ufficio da Impostazioni, compilati nella scheda di un cliente o di un lavoro. */
export function CampiPersonalizzati({ campi, valori, onChange }: Props) {
  if (campi.length === 0) return null
  return (
    <Gruppo titolo="Campi personalizzati">
      {campi.map((campo) => {
        const valore = valori[campo.chiave] ?? ''
        const cambia = (v: string) => onChange(campo.chiave, v)
        let controllo
        if (campo.tipo === 'si_no') {
          controllo = (
            <select value={valore} onChange={(e) => cambia(e.target.value)}>
              <option value="">Non indicato</option>
              <option value="si">Sì</option>
              <option value="no">No</option>
            </select>
          )
        } else if (campo.tipo === 'scelta') {
          const opzioni = campo.opzioni ?? []
          controllo = (
            <select value={valore} onChange={(e) => cambia(e.target.value)}>
              <option value="">Non indicato</option>
              {opzioni.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
              {valore && !opzioni.includes(valore) && <option value={valore}>{valore} (non più nell'elenco)</option>}
            </select>
          )
        } else {
          controllo = (
            <input
              type={campo.tipo === 'data' ? 'date' : 'text'}
              inputMode={campo.tipo === 'numero' ? 'decimal' : undefined}
              value={valore}
              onChange={(e) => cambia(e.target.value)}
            />
          )
        }
        return (
          <label key={campo.id} className="campo">
            <span>{campo.etichetta}</span>
            {controllo}
          </label>
        )
      })}
      <p className="campo--largo campo__aiuto">
        I campi personalizzati si aggiungono e si modificano da <Link to="/impostazioni#campi">Impostazioni</Link>.
      </p>
    </Gruppo>
  )
}

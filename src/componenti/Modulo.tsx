import type { ReactNode } from 'react'

/** Gruppo di campi con il suo titolo, nelle schede lunghe (cliente, lavoro). */
export function Gruppo({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <fieldset className="gruppo">
      <legend>{titolo}</legend>
      <div className="gruppo__campi">{children}</div>
    </fieldset>
  )
}

interface PropsCampo {
  etichetta: string
  valore: string
  onChange: (valore: string) => void
  aiuto?: string
  tipo?: 'text' | 'email' | 'tel' | 'url' | 'date'
  inputMode?: 'numeric' | 'decimal'
  /** Testo tra parentesi accanto all'etichetta, per esempio "obbligatoria". */
  obbligatorio?: string
  largo?: boolean
  segnaposto?: string
  /** Cosa non va nel campo: bordo rosso e il testo subito sotto. */
  errore?: string
}

/** Campo di testo con etichetta e aiuto, alto 44 pixel come tutti i campi dell'app. */
export function Campo({ etichetta, valore, onChange, aiuto, tipo = 'text', inputMode, obbligatorio, largo, segnaposto, errore }: PropsCampo) {
  return (
    <label className={largo ? 'campo campo--largo' : 'campo'}>
      <span>
        {etichetta}
        {obbligatorio && <span className="obbligatorio"> ({obbligatorio})</span>}
      </span>
      <input
        type={tipo}
        value={valore}
        inputMode={inputMode}
        required={Boolean(obbligatorio)}
        placeholder={segnaposto}
        aria-invalid={errore ? true : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {errore && <small className="campo__errore">{errore}</small>}
      {aiuto && <small className="campo__aiuto">{aiuto}</small>}
    </label>
  )
}

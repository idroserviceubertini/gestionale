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
}

/** Campo di testo con etichetta e aiuto, alto 44 pixel come tutti i campi dell'app. */
export function Campo({ etichetta, valore, onChange, aiuto, tipo = 'text', inputMode, obbligatorio, largo, segnaposto }: PropsCampo) {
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
        onChange={(e) => onChange(e.target.value)}
      />
      {aiuto && <small className="campo__aiuto">{aiuto}</small>}
    </label>
  )
}

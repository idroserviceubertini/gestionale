import { useState } from 'react'

/** Le foto accanto al modulo (rapportino o bolla), da ingrandire o aprire a tutto schermo. `di` completa le etichette. */
export function PannelloFoto({ indirizzi, di }: { indirizzi: string[]; di: string }) {
  const [zoom, setZoom] = useState(1)
  return (
    <aside className="pannello-foto" aria-label={`Foto ${di}`}>
      <div className="pannello-foto__barra">
        <span className="forte">{indirizzi.length === 1 ? 'Foto' : `${indirizzi.length} foto`}</span>
        {indirizzi.length === 1 && (
          <a href={indirizzi[0]} target="_blank" rel="noopener noreferrer">
            Apri in una nuova scheda
          </a>
        )}
        <span>
          <button type="button" className="collegamento" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>
            Riduci
          </button>{' '}
          <button type="button" className="collegamento" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.5))}>
            Ingrandisci
          </button>
        </span>
      </div>
      <div className="pannello-foto__immagini">
        {indirizzi.map((u, i) => (
          <figure key={u}>
            <img src={u} alt={`Foto ${i + 1} ${di}`} style={{ width: `${zoom * 100}%` }} />
            <figcaption>
              <a href={u} target="_blank" rel="noopener noreferrer">
                Foto {i + 1}: apri in una nuova scheda
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
    </aside>
  )
}

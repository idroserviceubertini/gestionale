import { useMemo, useState } from 'react'
import type { Articolo } from '../lib/articoli'

export interface ArticoloScelto {
  id: string
  codice: string
}

interface Props {
  /** Tutti gli articoli, già caricati; null mentre si caricano. */
  articoli: Articolo[] | null
  descrizione: string
  articolo: ArticoloScelto | null
  onDescrizione: (testo: string) => void
  onScegli: (articolo: Articolo | null) => void
  etichetta: string
  segnaposto?: string
}

const MASSIMO_RISULTATI = 6

/**
 * Descrizione di una riga di materiali o extra, con la ricerca tra gli articoli del magazzino per codice, descrizione o
 * marca. Scegliendo un articolo la riga prende descrizione, unità e prezzo di vendita; senza articolo resta una voce libera.
 */
export function CampoArticolo({ articoli, descrizione, articolo, onDescrizione, onScegli, etichetta, segnaposto }: Props) {
  const [aperto, setAperto] = useState(false)

  const risultati = useMemo(() => {
    const parole = descrizione.toLowerCase().split(/\s+/).filter(Boolean)
    if (!articoli || articolo || parole.join('').length < 2) return []
    return articoli
      .filter((a) => a.attivo)
      .filter((a) => {
        const testo = `${a.codice} ${a.descrizione} ${a.marca ?? ''}`.toLowerCase()
        return parole.every((p) => testo.includes(p))
      })
      .slice(0, MASSIMO_RISULTATI)
  }, [articoli, articolo, descrizione])

  return (
    <div className="campo-articolo">
      <input
        aria-label={etichetta}
        value={descrizione}
        placeholder={segnaposto}
        autoComplete="off"
        onChange={(e) => {
          onDescrizione(e.target.value)
          setAperto(true)
        }}
        onFocus={() => setAperto(true)}
        onBlur={() => setTimeout(() => setAperto(false), 150)}
      />
      {articolo ? (
        <span className="sotto">
          Articolo {articolo.codice}{' '}
          <button type="button" className="collegamento" onClick={() => onScegli(null)}>
            togli
          </button>
        </span>
      ) : (
        descrizione.trim() !== '' && !aperto && <span className="sotto">Voce libera</span>
      )}
      {aperto && risultati.length > 0 && (
        <ul className="scelta-cliente__risultati campo-articolo__risultati">
          {risultati.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onScegli(a)
                  setAperto(false)
                }}
              >
                <span className="forte">{a.descrizione}</span>
                <span className="sotto">
                  {a.codice}
                  {a.marca && `, ${a.marca}`}, {a.unita_misura}
                  {a.prezzo_vendita !== null && `, ${a.prezzo_vendita.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

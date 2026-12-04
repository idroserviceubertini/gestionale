import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { barreCode128 } from '../lib/codice128'

export interface DatiEtichetta {
  codice: string
  descrizione: string
}

/** Rotolo Dymo 99012, 89 x 36 mm, stampato in orizzontale dalla LabelWriter 550. */
const FORMATO_PAGINA = '@page { size: 89mm 36mm; margin: 0; }'

/** Un modulo (la barra più sottile) di mezzo millimetro, finché il codice ci sta nella larghezza dell'etichetta. */
const MODULO_MM = 0.5

function Etichetta({ codice, descrizione }: DatiEtichetta) {
  const barre = barreCode128(codice)
  return (
    <div className="adesivo">
      <div className="adesivo__codice">{codice}</div>
      {barre && (
        <svg
          className="adesivo__barre"
          viewBox={`0 0 ${barre.moduli} 10`}
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
          style={{ width: `min(${(barre.moduli * MODULO_MM).toFixed(1)}mm, 100%)` }}
          aria-hidden="true"
        >
          {barre.barre.map(([x, larghezza]) => (
            <rect key={x} x={x} y={0} width={larghezza} height={10} />
          ))}
        </svg>
      )}
      <div className="adesivo__descrizione">{descrizione}</div>
    </div>
  )
}

/**
 * Stampa di etichette con codice a barre: `stampa(etichette)` apre la stampa del browser con un'etichetta per pagina,
 * nel formato del rotolo. `elemento` va messo nella pagina: fuori dalla stampa non si vede.
 */
export function useStampaEtichette(): { stampa: (etichette: DatiEtichetta[]) => void; elemento: ReactNode } {
  const [etichette, setEtichette] = useState<DatiEtichetta[] | null>(null)

  useEffect(() => {
    if (!etichette) return
    document.body.classList.add('stampa-etichette')
    const fine = () => setEtichette(null)
    window.addEventListener('afterprint', fine)
    // Un attimo perché il browser disegni le etichette prima di aprire la stampa.
    const attesa = window.setTimeout(() => window.print(), 100)
    return () => {
      window.clearTimeout(attesa)
      window.removeEventListener('afterprint', fine)
      document.body.classList.remove('stampa-etichette')
    }
  }, [etichette])

  const stampa = useCallback((nuove: DatiEtichetta[]) => {
    if (nuove.length > 0) setEtichette(nuove)
  }, [])

  const elemento =
    etichette &&
    createPortal(
      <div className="etichette-stampa">
        <style>{FORMATO_PAGINA}</style>
        {etichette.map((e, i) => (
          <Etichetta key={`${e.codice}-${i}`} {...e} />
        ))}
      </div>,
      document.body,
    )

  return { stampa, elemento }
}

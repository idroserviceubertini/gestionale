import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/**
 * Controlli di un elenco (filtri, conteggio, azioni sui selezionati). Quando si scorre un elenco lungo restano fissi in cima
 * in versione compatta. Lo spazio perso dalla versione compatta resta come margine, così le righe sotto non saltano.
 */
export function ControlliElenco({ children }: { children: ReactNode }) {
  const sentinella = useRef<HTMLDivElement>(null)
  const controlli = useRef<HTMLDivElement>(null)
  const altezzaNormale = useRef(0)
  const [fisso, setFisso] = useState(false)

  useEffect(() => {
    const segno = sentinella.current
    const blocco = controlli.current
    if (!segno || !blocco || typeof IntersectionObserver === 'undefined') return
    let osservatore: IntersectionObserver | undefined

    // La sentinella sta subito sopra i controlli: quando esce dalla cima della pagina, i controlli sono fissi.
    function osserva() {
      osservatore?.disconnect()
      if (!segno || !blocco) return
      if (getComputedStyle(blocco).position !== 'sticky') {
        setFisso(false)
        return
      }
      const cima = parseFloat(getComputedStyle(blocco).top) || 0
      osservatore = new IntersectionObserver(
        ([voce]) => {
          const esce = !voce.isIntersecting && voce.boundingClientRect.top < cima + 1
          if (esce && blocco) altezzaNormale.current = blocco.offsetHeight
          setFisso(esce)
        },
        { rootMargin: `${-(cima + 1)}px 0px 0px 0px` },
      )
      osservatore.observe(segno)
    }

    osserva()
    window.addEventListener('resize', osserva)
    return () => {
      osservatore?.disconnect()
      window.removeEventListener('resize', osserva)
    }
  }, [])

  useLayoutEffect(() => {
    const blocco = controlli.current
    if (!blocco) return
    if (fisso) {
      const differenza = altezzaNormale.current - blocco.offsetHeight
      blocco.style.marginBottom = differenza > 0 ? `${differenza}px` : ''
    } else {
      blocco.style.marginBottom = ''
    }
  }, [fisso])

  return (
    <>
      <div ref={sentinella} className="controlli-elenco__sentinella" aria-hidden="true" />
      <div ref={controlli} className={fisso ? 'controlli-elenco controlli-elenco--fisso' : 'controlli-elenco'}>
        {children}
      </div>
    </>
  )
}

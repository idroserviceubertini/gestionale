import { useEffect, useState } from 'react'
import { Icona } from './Icona'

// Pulsante in basso a destra per tornare in cima: compare solo dopo aver scorso un po' la pagina.
export function TornaSu() {
  const [visibile, setVisibile] = useState(false)

  useEffect(() => {
    const controlla = () => setVisibile(window.scrollY > 500)
    controlla()
    window.addEventListener('scroll', controlla, { passive: true })
    return () => window.removeEventListener('scroll', controlla)
  }, [])

  if (!visibile) return null
  const fluido = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <button
      type="button"
      className="torna-su"
      onClick={() => window.scrollTo({ top: 0, behavior: fluido ? 'smooth' : 'auto' })}
      aria-label="Torna in cima"
      title="Torna in cima"
    >
      <Icona nome="su" />
    </button>
  )
}

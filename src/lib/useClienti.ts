import { useEffect, useState } from 'react'
import { caricaClienti, type Cliente } from './clienti'

/** Tra due ricariche passano almeno 5 secondi: tornando sulla scheda del browser arrivano due eventi insieme. */
const INTERVALLO_MINIMO_MS = 5000

/**
 * Tutti i clienti, per la scelta del cliente in un modulo; null mentre si caricano. Si ricaricano quando si torna su
 * questa scheda del browser: così un cliente appena creato in un'altra scheda (link "Crea il cliente") si trova subito,
 * senza ricaricare la pagina e perdere i dati già inseriti.
 */
export function useClienti(): Cliente[] | null {
  const [clienti, setClienti] = useState<Cliente[] | null>(null)

  useEffect(() => {
    let attivo = true
    let ultima = 0
    function carica() {
      if (Date.now() - ultima < INTERVALLO_MINIMO_MS) return
      ultima = Date.now()
      caricaClienti().then(
        (c) => attivo && setClienti(c),
        () => attivo && setClienti((attuali) => attuali ?? []),
      )
    }
    function alRitorno() {
      if (document.visibilityState === 'visible') carica()
    }
    carica()
    document.addEventListener('visibilitychange', alRitorno)
    window.addEventListener('focus', alRitorno)
    return () => {
      attivo = false
      document.removeEventListener('visibilitychange', alRitorno)
      window.removeEventListener('focus', alRitorno)
    }
  }, [])

  return clienti
}

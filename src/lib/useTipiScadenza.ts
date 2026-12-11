import { useEffect, useState } from 'react'
import { caricaTipi, type TipoScadenza } from './scadenze'

// I tipi cambiano di rado: si leggono una volta e si tengono finché qualcuno li modifica (dimenticaTipi).
let inMemoria: Promise<TipoScadenza[]> | null = null

export function dimenticaTipi() {
  inMemoria = null
}

/** I tipi di scadenza, null mentre si leggono. In caso di errore un elenco vuoto: le schede mostrano il codice. */
export function useTipiScadenza(): TipoScadenza[] | null {
  const [tipi, setTipi] = useState<TipoScadenza[] | null>(null)
  useEffect(() => {
    let attivo = true
    inMemoria ??= caricaTipi().catch((e) => {
      inMemoria = null
      throw e
    })
    inMemoria.then(
      (t) => attivo && setTipi(t),
      () => attivo && setTipi([]),
    )
    return () => {
      attivo = false
    }
  }, [])
  return tipi
}

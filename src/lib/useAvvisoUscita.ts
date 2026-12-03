import { useEffect } from 'react'

/** Se ci sono modifiche non salvate, il browser chiede conferma prima di chiudere o ricaricare la pagina. */
export function useAvvisoUscita(attivo: boolean): void {
  useEffect(() => {
    if (!attivo) return
    const avvisa = (evento: BeforeUnloadEvent) => {
      evento.preventDefault()
    }
    window.addEventListener('beforeunload', avvisa)
    return () => window.removeEventListener('beforeunload', avvisa)
  }, [attivo])
}

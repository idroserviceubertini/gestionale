import { useEffect } from 'react'

const DOMANDA = 'Ci sono modifiche non salvate. Vuoi uscire senza salvarle?'

/**
 * Se ci sono modifiche non salvate chiede conferma prima di lasciare la pagina: il browser lo fa chiudendo o ricaricando
 * la scheda, l'app quando si preme un collegamento interno (menu, schede, collegamento sopra il titolo).
 * Il tasto Indietro del browser non passa da qui.
 */
export function useAvvisoUscita(attivo: boolean): void {
  useEffect(() => {
    if (!attivo) return
    const avvisa = (evento: BeforeUnloadEvent) => {
      evento.preventDefault()
    }
    // In fase di cattura sul documento: arriva prima del Link di React, che così non parte se si risponde di no.
    const clic = (evento: MouseEvent) => {
      if (evento.defaultPrevented || evento.button !== 0) return
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return
      const collegamento = evento.target instanceof Element ? evento.target.closest('a[href]') : null
      if (!(collegamento instanceof HTMLAnchorElement)) return
      if (collegamento.target && collegamento.target !== '_self') return
      if (collegamento.hasAttribute('download')) return
      const verso = new URL(collegamento.href, window.location.href)
      if (verso.origin !== window.location.origin) return
      if (verso.pathname === window.location.pathname && verso.search === window.location.search) return
      if (!window.confirm(DOMANDA)) {
        evento.preventDefault()
        evento.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', avvisa)
    document.addEventListener('click', clic, true)
    return () => {
      window.removeEventListener('beforeunload', avvisa)
      document.removeEventListener('click', clic, true)
    }
  }, [attivo])
}

import { useEffect, useState } from 'react'
import { supabase, type Riga } from './supabase'

export type Impostazioni = Riga<'impostazioni'>

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; impostazioni: Impostazioni }
  | { stato: 'errore'; messaggio: string }

/** Legge la riga unica della tabella impostazioni (tariffa oraria, ricarico, avvisi). */
export function useImpostazioni(): Stato {
  const [stato, setStato] = useState<Stato>({ stato: 'caricamento' })

  useEffect(() => {
    let attivo = true
    supabase
      .from('impostazioni')
      .select('*')
      .single()
      .then(({ data, error }) => {
        if (!attivo) return
        setStato(error ? { stato: 'errore', messaggio: error.message } : { stato: 'pronto', impostazioni: data })
      })
    return () => {
      attivo = false
    }
  }, [])

  return stato
}

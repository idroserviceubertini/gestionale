import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, type Riga } from './supabase'

export type Profilo = Pick<Riga<'profili'>, 'id' | 'nome' | 'ruolo'>

/**
 * Stato dell'accesso:
 * - caricamento: si sta leggendo la sessione salvata o il profilo;
 * - anonimo: nessun login;
 * - collegato: login valido. Il profilo può mancare (utente non ancora abilitato)
 *   o non essere leggibile (erroreProfilo, per esempio senza connessione).
 */
export type StatoAccesso =
  | { stato: 'caricamento' }
  | { stato: 'anonimo' }
  | {
      stato: 'collegato'
      sessione: Session
      profilo: Profilo | null
      erroreProfilo: string | null
      recuperoPassword: boolean
    }

interface ContestoAccesso {
  accesso: StatoAccesso
  esci: () => Promise<void>
  /** Da chiamare quando la nuova password è stata salvata. */
  fineRecupero: () => void
}

const Contesto = createContext<ContestoAccesso | null>(null)

// perUtente evita di mostrare per un attimo il profilo di chi è uscito a chi entra dopo
type LetturaProfilo =
  | { stato: 'attesa' }
  | { stato: 'letto'; perUtente: string; profilo: Profilo | null }
  | { stato: 'errore'; perUtente: string; messaggio: string }

export function FornitoreAccesso({ children }: { children: ReactNode }) {
  // undefined = non ancora letta, null = nessuna sessione
  const [sessione, setSessione] = useState<Session | null | undefined>(undefined)
  const [lettura, setLettura] = useState<LetturaProfilo>({ stato: 'attesa' })
  const [recupero, setRecupero] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessione(data.session))
    const { data } = supabase.auth.onAuthStateChange((evento, nuovaSessione) => {
      if (evento === 'PASSWORD_RECOVERY') setRecupero(true)
      setSessione(nuovaSessione)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const idUtente = sessione?.user.id
  useEffect(() => {
    if (!idUtente) return
    let attivo = true
    setLettura({ stato: 'attesa' })
    supabase
      .from('profili')
      .select('id, nome, ruolo')
      .eq('id', idUtente)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!attivo) return
        setLettura(
          error
            ? { stato: 'errore', perUtente: idUtente, messaggio: error.message }
            : { stato: 'letto', perUtente: idUtente, profilo: data },
        )
      })
    return () => {
      attivo = false
    }
  }, [idUtente])

  let accesso: StatoAccesso
  if (sessione === undefined) accesso = { stato: 'caricamento' }
  else if (sessione === null) accesso = { stato: 'anonimo' }
  else if (lettura.stato === 'attesa' || lettura.perUtente !== sessione.user.id) accesso = { stato: 'caricamento' }
  else
    accesso = {
      stato: 'collegato',
      sessione,
      profilo: lettura.stato === 'letto' ? lettura.profilo : null,
      erroreProfilo: lettura.stato === 'errore' ? lettura.messaggio : null,
      recuperoPassword: recupero,
    }

  const valore: ContestoAccesso = {
    accesso,
    esci: async () => {
      await supabase.auth.signOut()
    },
    fineRecupero: () => setRecupero(false),
  }

  return <Contesto.Provider value={valore}>{children}</Contesto.Provider>
}

export function useAccesso(): ContestoAccesso {
  const contesto = useContext(Contesto)
  if (!contesto) throw new Error('useAccesso va usato dentro FornitoreAccesso')
  return contesto
}

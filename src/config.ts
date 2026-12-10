// Configurazione pubblica dell'app.
//
// La chiave "publishable" di Supabase è fatta per stare nell'interfaccia: da sola non dà
// accesso a nessun dato, perché servono un login valido e le regole RLS del database.
// Le chiavi segrete non vanno mai qui né altrove nel repository.
//
// Le variabili VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY permettono di puntare
// a un altro progetto Supabase (per esempio di prova) senza modificare il codice.

export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL ?? 'https://sdclptqtaxwvmwtcmutn.supabase.co'

export const SUPABASE_PUBLISHABLE_KEY: string =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_Bl3gZwqzzcOpHRLqk8mMFg_f9mwJuGU'

export const NOME_APP = 'Idroservice Gestionale'
export const VERSIONE_APP = '0.15.0'

// Lunghezza minima della password scelta da chi usa l'app.
export const LUNGHEZZA_MINIMA_PASSWORD = 12

import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config'

// Unico client Supabase dell'app. La sessione resta salvata nel browser e si rinnova da sola;
// detectSessionInUrl gestisce i link di recupero password arrivati per email.
export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

type Tabelle = Database['public']['Tables']

/** Una riga della tabella indicata, con i tipi generati dal database. */
export type Riga<T extends keyof Tabelle> = Tabelle[T]['Row']

type Viste = Database['public']['Views']

/** Una riga della vista indicata. Nelle viste tutte le colonne possono essere vuote. */
export type RigaVista<T extends keyof Viste> = Viste[T]['Row']

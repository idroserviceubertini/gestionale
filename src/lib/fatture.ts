import { supabase, type Riga, type RigaVista } from './supabase'

// Registro delle fatture emesse e degli incassi. Le fatture si emettono con il programma di fatturazione:
// qui si registra solo numero, data, importi, lavori coperti e incasso.

export const TIPI_FATTURA = [
  { valore: 'acconto', etichetta: 'Acconto' },
  { valore: 'saldo', etichetta: 'Saldo' },
] as const

export type TipoFattura = (typeof TIPI_FATTURA)[number]['valore']

export const etichettaTipoFattura = (v: string) => TIPI_FATTURA.find((t) => t.valore === v)?.etichetta ?? v

export type Fattura = Riga<'fatture'>

export interface LavoroInFattura {
  lavoro_id: string
  imponibile: number
  lavoro: { id: string; codice: string | null; titolo: string; stato: string } | null
}

export type FatturaElenco = Fattura & {
  cliente: { id: string; denominazione: string } | null
  fatture_lavori: LavoroInFattura[]
}

const CAMPI = '*, cliente:clienti(id, denominazione), fatture_lavori(lavoro_id, imponibile, lavoro:lavori(id, codice, titolo, stato))'
const PAGINA = 1000

/** Le fatture di un anno (o tutte con anno 0), dalla più recente, con cliente e lavori coperti. */
export async function caricaFatture(anno: number): Promise<FatturaElenco[]> {
  const tutte: FatturaElenco[] = []
  for (let da = 0; ; da += PAGINA) {
    let richiesta = supabase.from('fatture').select(CAMPI)
    if (anno) richiesta = richiesta.gte('data', `${anno}-01-01`).lte('data', `${anno}-12-31`)
    const { data, error } = await richiesta
      .order('data', { ascending: false })
      .order('numero', { ascending: false })
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutte.push(...(data as unknown as FatturaElenco[]))
    if (data.length < PAGINA) return tutte
  }
}

/** Una fattura con cliente e lavori; null se non c'è. */
export async function caricaFattura(id: string): Promise<FatturaElenco | null> {
  const { data, error } = await supabase.from('fatture').select(CAMPI).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data as unknown as FatturaElenco | null
}

/** Le fatture che coprono un lavoro, dalla più recente. */
export async function fattureDelLavoro(lavoroId: string): Promise<(Fattura & { parte: number })[]> {
  const { data, error } = await supabase
    .from('fatture_lavori')
    .select('imponibile, fattura:fatture(*)')
    .eq('lavoro_id', lavoroId)
  if (error) throw new Error(error.message)
  return (data as unknown as { imponibile: number; fattura: Fattura | null }[])
    .filter((r) => r.fattura)
    .map((r) => ({ ...(r.fattura as Fattura), parte: r.imponibile }))
    .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0))
}

/** "Incassata il 03/12/2026", "Incassata", "Da incassare". */
export function testoIncasso(f: Pick<Fattura, 'incassata' | 'data_incasso'>, formattaData: (d: string) => string): string {
  if (!f.incassata) return 'Da incassare'
  return f.data_incasso ? `Incassata il ${formattaData(f.data_incasso)}` : 'Incassata'
}

/** Giorni interi tra due date "AAAA-MM-GG". */
export function giorniTra(dal: string, al: string): number {
  const a = Date.UTC(Number(dal.slice(0, 4)), Number(dal.slice(5, 7)) - 1, Number(dal.slice(8, 10)))
  const b = Date.UTC(Number(al.slice(0, 4)), Number(al.slice(5, 7)) - 1, Number(al.slice(8, 10)))
  return Math.round((b - a) / 86_400_000)
}

/** "oggi", "da 1 giorno", "da 12 giorni". */
export function testoAttesa(giorni: number): string {
  if (giorni <= 0) return 'oggi'
  return giorni === 1 ? 'da 1 giorno' : `da ${giorni} giorni`
}

/** Arrotonda ai centesimi, per confrontare somme di importi. */
export const centesimi = (v: number) => Math.round(v * 100) / 100

// ---------------------------------------------------------------------------
// Lavori da fatturare
// ---------------------------------------------------------------------------

export type LavoroDaFatturare = RigaVista<'v_lavori_da_fatturare'>

/** Lavori accettati con qualcosa ancora da fatturare, o con rapportini da verificare. */
export async function caricaDaFatturare(): Promise<LavoroDaFatturare[]> {
  const tutti: LavoroDaFatturare[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('v_lavori_da_fatturare')
      .select('*')
      .order('codice')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutti.push(...data)
    if (data.length < PAGINA) return tutti
  }
}

/**
 * Quanto conviene fatturarlo subito: prima i lavori chiusi (si può fare il saldo), poi gli altri;
 * a parità, quelli con il rapportino non fatturato più vecchio.
 */
export function confrontaUrgenza(a: LavoroDaFatturare, b: LavoroDaFatturare): number {
  const chiusoA = a.stato === 'chiuso' ? 0 : 1
  const chiusoB = b.stato === 'chiuso' ? 0 : 1
  if (chiusoA !== chiusoB) return chiusoA - chiusoB
  const da = a.primo_non_fatturato ?? '9999-12-31'
  const db = b.primo_non_fatturato ?? '9999-12-31'
  if (da !== db) return da < db ? -1 : 1
  return (b.residuo_da_fatturare ?? 0) - (a.residuo_da_fatturare ?? 0)
}

/** Indirizzo della nuova fattura con cliente e lavori già scelti. */
export function linkNuovaFattura(clienteId: string | null, lavori: string[] = []): string {
  const parametri = new URLSearchParams()
  if (clienteId) parametri.set('cliente', clienteId)
  if (lavori.length > 0) parametri.set('lavori', lavori.join(','))
  const q = parametri.toString()
  return `/da-fatturare/fatture/nuova${q ? `?${q}` : ''}`
}

import { supabase, type Riga } from './supabase'

export type Fornitore = Riga<'fornitori'>

/** Fornitore con quanti articoli lo hanno come fornitore abituale. */
export type FornitoreElenco = Fornitore & { articoli: number }

const confronto = new Intl.Collator('it', { sensitivity: 'base', numeric: true })

/** Tutti i fornitori, attivi e no. Sono poche decine: si leggono in una volta. */
export async function caricaFornitori(): Promise<FornitoreElenco[]> {
  const { data, error } = await supabase.from('fornitori').select('*, articoli!articoli_fornitore_id_fkey(count)')
  if (error) throw new Error(error.message)
  return data
    .map(({ articoli, ...f }) => ({ ...f, articoli: articoli[0]?.count ?? 0 }))
    .sort((a, b) => confronto.compare(a.denominazione, b.denominazione))
}

/** Chiave per confrontare i nomi: "Cambielli S.p.A." e "CAMBIELLI spa" sono lo stesso fornitore. */
export function chiaveFornitore(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\b(s\.?\s?p\.?\s?a|s\.?\s?r\.?\s?l|s\.?\s?n\.?\s?c|s\.?\s?a\.?\s?s)\.?$/g, '')
    .replace(/[^a-z0-9]/g, '')
}

/** Il fornitore dell'elenco con lo stesso nome, senza badare a maiuscole, punti e forma societaria. */
export function trovaFornitore<T extends Pick<Fornitore, 'denominazione'>>(fornitori: T[], nome: string): T | undefined {
  const chiave = chiaveFornitore(nome)
  return chiave ? fornitori.find((f) => chiaveFornitore(f.denominazione) === chiave) : undefined
}

export interface EsitoUnione {
  articoli: number
  codici: number
  codici_doppi: number
  bolle: number
  righe: number
}

/**
 * Unisce due fornitori: tutto quello di `togli` (articoli, codici fornitore, bolle, righe da abbinare) passa a `tieni`, che
 * prende il nome scelto, e `togli` viene eliminato. Il database si rifiuta se le partite IVA sono diverse o se c'è la
 * stessa bolla in tutti e due.
 */
export async function unisciFornitori(tieni: string, togli: string, nome: string): Promise<EsitoUnione> {
  const { data, error } = await supabase.rpc('unisci_fornitori', { p_tieni: tieni, p_togli: togli, p_nome: nome })
  if (error)
    throw new Error(
      /function .*unisci_fornitori|schema cache/i.test(error.message)
        ? 'nel database manca ancora la funzione per unire i fornitori: va lanciato lo script nello SQL Editor di Supabase.'
        : error.message,
    )
  return data as unknown as EsitoUnione
}

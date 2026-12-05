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

import { supabase, type Riga } from './supabase'

export type CodiceFornitore = Riga<'articoli_codici_fornitore'>

/** Come il database confronta i codici: senza spazi e in maiuscolo. "his 123 45" e "HIS12345" sono lo stesso codice. */
export function chiaveCodice(codice: string): string {
  return codice.replace(/\s/g, '').toUpperCase()
}

/** Più codici nella stessa cella: separati da " / ", punto e virgola o a capo. Una "/" senza spazi resta nel codice. */
export function separaCodici(testo: string): string[] {
  const visti = new Set<string>()
  return testo
    .split(/\s+\/\s+|;|\n/)
    .map((c) => c.trim().replace(/\s+/g, ' '))
    .filter((c) => {
      const chiave = chiaveCodice(c)
      if (!chiave || visti.has(chiave)) return false
      visti.add(chiave)
      return true
    })
}

export function unisciCodici(codici: string[]): string {
  return codici.join(' / ')
}

const PAGINA = 1000

/** Tutti i codici fornitore, a pagine di 1000. */
export async function caricaCodiciFornitore(): Promise<CodiceFornitore[]> {
  const tutti: CodiceFornitore[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('articoli_codici_fornitore')
      .select('*')
      .order('id')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutti.push(...data)
    if (data.length < PAGINA) return tutti
  }
}

export async function caricaCodiciArticolo(articoloId: string): Promise<CodiceFornitore[]> {
  const { data, error } = await supabase
    .from('articoli_codici_fornitore')
    .select('*')
    .eq('articolo_id', articoloId)
    .order('creato_il')
  if (error) throw new Error(error.message)
  return data
}

/** articolo → i suoi codici */
export function codiciPerArticolo(codici: CodiceFornitore[]): Map<string, CodiceFornitore[]> {
  const mappa = new Map<string, CodiceFornitore[]>()
  for (const c of codici) {
    const elenco = mappa.get(c.articolo_id)
    if (elenco) elenco.push(c)
    else mappa.set(c.articolo_id, [c])
  }
  return mappa
}

/** "fornitore|CHIAVE" → codice: per sapere subito a quale articolo porta un codice di un fornitore. */
export function indiceCodici(codici: CodiceFornitore[]): Map<string, CodiceFornitore> {
  return new Map(codici.map((c) => [`${c.fornitore_id}|${c.chiave ?? chiaveCodice(c.codice)}`, c]))
}

/** Aggiunge un codice fornitore. Se il fornitore lo usa già per un altro articolo, l'errore dice quale. */
export async function aggiungiCodiceFornitore(articoloId: string, fornitoreId: string, codice: string): Promise<CodiceFornitore> {
  const pulito = codice.trim().replace(/\s+/g, ' ')
  if (!pulito) throw new Error('Scrivi il codice.')
  const { data, error } = await supabase
    .from('articoli_codici_fornitore')
    .insert({ articolo_id: articoloId, fornitore_id: fornitoreId, codice: pulito })
    .select('*')
    .single()
  if (!error) return data
  if (error.code !== '23505') throw new Error(error.message)
  const { data: gia } = await supabase
    .from('articoli_codici_fornitore')
    .select('articolo:articoli(id, codice, descrizione)')
    .eq('fornitore_id', fornitoreId)
    .eq('chiave', chiaveCodice(pulito))
    .maybeSingle()
  const articolo = gia?.articolo
  if (articolo && articolo.id === articoloId) throw new Error(`Il codice ${pulito} è già tra i codici di questo articolo.`)
  throw new Error(
    articolo
      ? `Questo fornitore usa già il codice ${pulito} per l'articolo ${articolo.codice} (${articolo.descrizione}).`
      : `Questo fornitore usa già il codice ${pulito} per un altro articolo.`,
  )
}

/**
 * Confezione del codice: il fornitore vende in `unita` (sf, conf) e in una ci sono `fattore` unità dell'articolo. Con
 * tutti e due null il codice torna nell'unità dell'articolo. Caricando bolle e fatture l'app converte quantità e costi.
 */
export async function salvaConfezione(id: string, unita: string | null, fattore: number | null): Promise<CodiceFornitore> {
  const { data, error } = await supabase
    .from('articoli_codici_fornitore')
    .update({ unita_misura: unita && fattore ? unita : null, fattore: unita && fattore ? fattore : null })
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function eliminaCodiceFornitore(id: string): Promise<void> {
  const { error } = await supabase.from('articoli_codici_fornitore').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

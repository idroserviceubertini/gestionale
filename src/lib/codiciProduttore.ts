import { chiaveCodice } from './codiciFornitore'
import { supabase, type Riga } from './supabase'

// Codici produttore: marca + codice (per esempio GEWISS GW44206), uguali da qualsiasi fornitore. Decisione del 4 dicembre
// 2026: fanno da ponte tra fornitori, per riconoscere un articolo anche nella prima bolla o fattura di un fornitore nuovo.
// Per i fornitori con codici_con_marca (EDIF) il database li ricava da solo dai codici fornitore (sigla + resto).

export type CodiceProduttore = Riga<'articoli_codici_produttore'>

/** La marca come la confronta il database: solo lettere e cifre, in maiuscolo. "G.E.W." e "gew" sono la stessa marca. */
export function chiaveMarca(marca: string): string {
  return marca
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toUpperCase()
}

const PAGINA = 1000

/** Tutti i codici produttore, a pagine di 1000. */
export async function caricaCodiciProduttore(): Promise<CodiceProduttore[]> {
  const tutti: CodiceProduttore[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('articoli_codici_produttore')
      .select('*')
      .order('id')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutti.push(...data)
    if (data.length < PAGINA) return tutti
  }
}

export async function caricaCodiciProduttoreArticolo(articoloId: string): Promise<CodiceProduttore[]> {
  const { data, error } = await supabase
    .from('articoli_codici_produttore')
    .select('*')
    .eq('articolo_id', articoloId)
    .order('marca')
    .order('codice')
  if (error) throw new Error(error.message)
  return data
}

/** Aggiunge marca e codice. Se la coppia è già di un altro articolo, l'errore dice quale. */
export async function aggiungiCodiceProduttore(articoloId: string, marca: string, codice: string): Promise<CodiceProduttore> {
  const m = marca.trim().replace(/\s+/g, ' ')
  const c = codice.trim().replace(/\s+/g, ' ')
  if (!chiaveMarca(m)) throw new Error('Scrivi la marca, per esempio GEWISS.')
  if (!c) throw new Error('Scrivi il codice del produttore.')
  const { data, error } = await supabase
    .from('articoli_codici_produttore')
    .insert({ articolo_id: articoloId, marca: m.toUpperCase(), codice: c })
    .select('*')
    .single()
  if (!error) return data
  if (error.code !== '23505') throw new Error(error.message)
  const { data: gia } = await supabase
    .from('articoli_codici_produttore')
    .select('articolo:articoli(id, codice, descrizione)')
    .eq('chiave_marca', chiaveMarca(m))
    .eq('chiave', chiaveCodice(c))
    .maybeSingle()
  const articolo = gia?.articolo
  if (articolo && articolo.id === articoloId) throw new Error(`${m.toUpperCase()} ${c} è già tra i codici produttore di questo articolo.`)
  throw new Error(
    articolo
      ? `${m.toUpperCase()} ${c} è già il codice produttore dell'articolo ${articolo.codice} (${articolo.descrizione}).`
      : `${m.toUpperCase()} ${c} è già il codice produttore di un altro articolo.`,
  )
}

export async function eliminaCodiceProduttore(id: string): Promise<void> {
  const { error } = await supabase.from('articoli_codici_produttore').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** Le marche già scritte, per proporle quando se ne aggiunge una. */
export function marcheNote(codici: CodiceProduttore[]): string[] {
  const viste = new Map<string, string>()
  for (const c of codici) if (!viste.has(c.chiave_marca ?? chiaveMarca(c.marca))) viste.set(c.chiave_marca ?? chiaveMarca(c.marca), c.marca)
  return [...viste.values()].sort((a, b) => a.localeCompare(b, 'it'))
}

// ---------------------------------------------------------------------------
// Riconoscimento nelle righe di bolle e fatture
// ---------------------------------------------------------------------------

/** chiave del codice → codici produttore con quella chiave (di marche diverse). */
export type IndiceProduttore = Map<string, CodiceProduttore[]>

export function indiceProduttore(codici: CodiceProduttore[]): IndiceProduttore {
  const indice: IndiceProduttore = new Map()
  for (const c of codici) {
    const chiave = c.chiave ?? chiaveCodice(c.codice)
    indice.set(chiave, [...(indice.get(chiave) ?? []), c])
  }
  return indice
}

/** Un codice abbastanza lungo e con almeno una cifra: "01" o "KIT" non bastano a riconoscere un articolo. */
function codiceUtile(chiave: string): boolean {
  return chiave.length >= 5 && /\d/.test(chiave)
}

export interface ProduttoreTrovato {
  codice: CodiceProduttore
  /** Il codice è nel campo del codice fornitore (intero o dopo la sigla della marca), non solo nella descrizione. */
  nelCodice: boolean
  /** La marca compare nella riga (per intero o come sigla). */
  conMarca: boolean
}

/**
 * Codici produttore noti che compaiono nella riga: come codice del fornitore (intero o senza la prima parola, la sigla
 * della marca alla EDIF) o come parole della descrizione (da una a tre di fila). Per ogni articolo il risultato migliore.
 */
export function cercaProduttore(indice: IndiceProduttore, codiceFornitore: string | null, descrizione: string): ProduttoreTrovato[] {
  if (indice.size === 0) return []
  const nelCodice = new Set<string>()
  if (codiceFornitore) {
    nelCodice.add(chiaveCodice(codiceFornitore))
    const parti = codiceFornitore.trim().split(/\s+/)
    if (parti.length > 1) nelCodice.add(chiaveCodice(parti.slice(1).join('')))
  }
  const nellaDescrizione = new Set<string>()
  const parole = descrizione.trim().split(/\s+/).filter(Boolean)
  for (let i = 0; i < parole.length; i++)
    for (let n = 1; n <= 3 && i + n <= parole.length; n++) nellaDescrizione.add(chiaveCodice(parole.slice(i, i + n).join('')))

  // Marche: parole di codice e descrizione solo con lettere e cifre. Vale anche la sigla (GEW per GEWISS) e viceversa.
  const marche = [...`${codiceFornitore ?? ''} ${descrizione}`.split(/\s+/)].map(chiaveMarca).filter((p) => p.length >= 3)
  const haMarca = (c: CodiceProduttore) => {
    const m = c.chiave_marca ?? chiaveMarca(c.marca)
    return m.length >= 2 && marche.some((p) => p === m || (m.length >= 3 && (p.startsWith(m) || m.startsWith(p))))
  }

  const perArticolo = new Map<string, ProduttoreTrovato>()
  const valuta = (chiave: string, daCodice: boolean) => {
    if (!codiceUtile(chiave)) return
    for (const c of indice.get(chiave) ?? []) {
      const trovato = { codice: c, nelCodice: daCodice, conMarca: haMarca(c) }
      const gia = perArticolo.get(c.articolo_id)
      const punti = (t: ProduttoreTrovato) => (t.nelCodice ? 2 : 0) + (t.conMarca ? 1 : 0)
      if (!gia || punti(trovato) > punti(gia)) perArticolo.set(c.articolo_id, trovato)
    }
  }
  for (const k of nelCodice) valuta(k, true)
  for (const k of nellaDescrizione) if (!nelCodice.has(k)) valuta(k, false)
  return [...perArticolo.values()]
}

/**
 * L'articolo si riconosce da solo dal codice produttore solo se è uno e uno solo, il codice è nel campo del codice
 * fornitore e la marca compare nella riga. Un codice trovato solo nella descrizione resta una proposta: "PLENUM X DAIKIN
 * FBA50A9" cita il codice dell'unità, ma è un altro articolo.
 */
export function riconosciDaProduttore(trovati: ProduttoreTrovato[]): ProduttoreTrovato | null {
  const sicuri = trovati.filter((t) => t.nelCodice && t.conMarca)
  return sicuri.length === 1 && trovati.filter((t) => t.nelCodice).length === 1 ? sicuri[0] : null
}

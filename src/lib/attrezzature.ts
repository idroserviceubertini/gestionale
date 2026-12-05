import { supabase, type Riga } from './supabase'

export type Attrezzatura = Riga<'attrezzature'>
export type Prestito = Riga<'prestiti_attrezzature'>

export const TIPI_ATTREZZATURA = [
  { valore: 'singola', etichetta: 'Attrezzo singolo' },
  { valore: 'gruppo', etichetta: 'Gruppo di attrezzi' },
] as const

export function etichettaTipoAttrezzatura(valore: string): string {
  return TIPI_ATTREZZATURA.find((t) => t.valore === valore)?.etichetta ?? valore
}

/** Prestito ancora aperto o già chiuso, con chi l'ha preso e per quale lavoro. */
export type PrestitoCompleto = Prestito & {
  persona: { nome: string; cognome: string | null } | null
  lavoro: { id: string; codice: string | null; titolo: string } | null
}

/** Attrezzatura dell'elenco con quanti pezzi contiene il gruppo e l'eventuale prestito aperto. */
export type AttrezzaturaElenco = Attrezzatura & {
  pezzi: number
  fuori: PrestitoCompleto | null
}

const CAMPI_PRESTITO = '*, persona:personale(nome, cognome), lavoro:lavori(id, codice, titolo)'

const confronto = new Intl.Collator('it', { sensitivity: 'base', numeric: true })

/** Tutte le attrezzature, con il contenuto dei gruppi e chi le ha prese adesso. Sono poche: si leggono in una volta. */
export async function caricaAttrezzature(): Promise<AttrezzaturaElenco[]> {
  const [attrezzature, aperti] = await Promise.all([
    supabase.from('attrezzature').select('*, attrezzature_contenuto(count)'),
    supabase.from('prestiti_attrezzature').select(CAMPI_PRESTITO).is('riportato_il', null),
  ])
  if (attrezzature.error) throw new Error(attrezzature.error.message)
  if (aperti.error) throw new Error(aperti.error.message)
  const perAttrezzatura = new Map(aperti.data.map((p) => [p.attrezzatura_id, p as PrestitoCompleto]))
  return attrezzature.data
    .map(({ attrezzature_contenuto, ...a }) => ({
      ...a,
      pezzi: attrezzature_contenuto[0]?.count ?? 0,
      fuori: perAttrezzatura.get(a.id) ?? null,
    }))
    .sort((a, b) => confronto.compare(a.descrizione, b.descrizione))
}

/** Uscite e rientri di un'attrezzatura, dal più recente. */
export async function caricaPrestiti(attrezzaturaId: string): Promise<PrestitoCompleto[]> {
  const { data, error } = await supabase
    .from('prestiti_attrezzature')
    .select(CAMPI_PRESTITO)
    .eq('attrezzatura_id', attrezzaturaId)
    .order('preso_il', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  return data as PrestitoCompleto[]
}

// ---------------------------------------------------------------------------
// Contenuto dei gruppi
// ---------------------------------------------------------------------------

export interface Pezzo {
  descrizione: string
  quantita: number
}

/**
 * Una riga per attrezzo. Per più pezzi uguali si scrive la quantità con "x" o "pz" davanti:
 * "2 x chiave a pappagallo" o "3 pz punte 6 mm". "Punta 18 mm" resta un pezzo solo.
 */
export function leggiContenuto(testo: string): Pezzo[] {
  const pezzi: Pezzo[] = []
  for (const riga of testo.split('\n')) {
    const t = riga.replace(/\s+/g, ' ').trim()
    if (!t) continue
    const conQuantita = /^(\d+(?:[.,]\d+)?)\s*(?:x|×|pz\.?)\s+(.+)$/i.exec(t)
    if (conQuantita) pezzi.push({ quantita: Number(conQuantita[1].replace(',', '.')) || 1, descrizione: conQuantita[2] })
    else pezzi.push({ quantita: 1, descrizione: t })
  }
  return pezzi
}

export function contenutoInTesto(pezzi: Pezzo[]): string {
  return pezzi
    .map((p) => (p.quantita === 1 ? p.descrizione : `${String(p.quantita).replace('.', ',')} x ${p.descrizione}`))
    .join('\n')
}

export async function caricaContenuto(attrezzaturaId: string): Promise<Pezzo[]> {
  const { data, error } = await supabase
    .from('attrezzature_contenuto')
    .select('descrizione, quantita')
    .eq('attrezzatura_id', attrezzaturaId)
    .order('ordine')
  if (error) throw new Error(error.message)
  return data
}

/** Riscrive il contenuto del gruppo nell'ordine della scheda. */
export async function salvaContenuto(attrezzaturaId: string, pezzi: Pezzo[]): Promise<void> {
  const { error } = await supabase.from('attrezzature_contenuto').delete().eq('attrezzatura_id', attrezzaturaId)
  if (error) throw new Error(error.message)
  if (pezzi.length === 0) return
  const { error: errore } = await supabase
    .from('attrezzature_contenuto')
    .insert(pezzi.map((p, ordine) => ({ attrezzatura_id: attrezzaturaId, descrizione: p.descrizione, quantita: p.quantita, ordine })))
  if (errore) throw new Error(errore.message)
}

/** Totale dei pezzi di un gruppo, per esempio "12 pezzi". */
export function totalePezzi(pezzi: Pezzo[]): number {
  return pezzi.reduce((totale, p) => totale + p.quantita, 0)
}

/** Lavori a cui si può assegnare un'uscita: quelli ancora aperti, dal più recente. */
export async function lavoriPerUscita(): Promise<{ id: string; codice: string | null; titolo: string }[]> {
  const { data, error } = await supabase
    .from('lavori')
    .select('id, codice, titolo')
    .in('stato', ['sopralluogo', 'preventivo', 'accettato', 'in_corso', 'sospeso'])
    .order('anno', { ascending: false })
    .order('progressivo', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

/** "Presa da Stefano Gobbi per 2026/001 Tesori dal 03/12/2026" senza la data, che la scheda formatta a parte. */
export function chiELHa(p: PrestitoCompleto): string {
  const chi = p.persona ? [p.persona.nome, p.persona.cognome].filter(Boolean).join(' ') : 'persona non trovata'
  const dove = p.lavoro ? ` per ${[p.lavoro.codice, p.lavoro.titolo].filter(Boolean).join(' ')}` : ''
  return `${chi}${dove}`
}

import { aBlocchi } from './clienti'
import type { Database } from './database.types'
import { supabase, type Riga, type RigaVista } from './supabase'

type AggiornamentoArticolo = Database['public']['Tables']['articoli']['Update']

// ---------------------------------------------------------------------------
// Tipi e unità di misura
// ---------------------------------------------------------------------------

export const TIPI_ARTICOLO = [
  { valore: 'materiale', etichetta: 'Materiale' },
  { valore: 'lavorazione', etichetta: 'Lavorazione' },
] as const

export type TipoArticolo = (typeof TIPI_ARTICOLO)[number]['valore']

export function etichettaTipoArticolo(valore: string): string {
  return TIPI_ARTICOLO.find((t) => t.valore === valore)?.etichetta ?? valore
}

/** "Lavorazione", "lav", "LAVORAZIONI" diventano "lavorazione"; il resto è materiale. */
export function riconosciTipoArticolo(testo: string | null | undefined): TipoArticolo | null {
  const t = (testo ?? '').trim().toLowerCase()
  if (!t) return null
  if (t.startsWith('lav') || t.startsWith('serv')) return 'lavorazione'
  if (t.startsWith('mat')) return 'materiale'
  return null
}

/** Unità di misura proposte nella scheda. Se ne può scrivere anche un'altra. */
export const UNITA_MISURA = [
  { valore: 'pz', etichetta: 'pz (pezzi)' },
  { valore: 'm', etichetta: 'm (metri)' },
  { valore: 'conf', etichetta: 'conf (confezioni)' },
  { valore: 'coppia', etichetta: 'coppia' },
  { valore: 'kg', etichetta: 'kg' },
  { valore: 'l', etichetta: 'l (litri)' },
  { valore: 'mq', etichetta: 'mq' },
  { valore: 'h', etichetta: 'h (ore)' },
] as const

// Sinonimi, confrontati in minuscolo e senza punti: NR e PZ di Levante sono entrambi pezzi.
const SINONIMI_UNITA: Record<string, string> = {
  pz: 'pz',
  nr: 'pz',
  n: 'pz',
  num: 'pz',
  un: 'pz',
  pc: 'pz',
  pcs: 'pz',
  pezzi: 'pz',
  pezzo: 'pz',
  m: 'm',
  mt: 'm',
  ml: 'm',
  metri: 'm',
  metro: 'm',
  cf: 'conf',
  conf: 'conf',
  confezione: 'conf',
  confezioni: 'conf',
  cp: 'coppia',
  coppia: 'coppia',
  coppie: 'coppia',
  kg: 'kg',
  l: 'l',
  lt: 'l',
  litri: 'l',
  mq: 'mq',
  m2: 'mq',
  h: 'h',
  ore: 'h',
}

/** "NR" diventa "pz", "MT" diventa "m". Vuoto se non c'è niente. */
export function normalizzaUnita(testo: string | null | undefined): string | null {
  const t = (testo ?? '').trim().toLowerCase().replace(/\./g, '')
  if (!t) return null
  return SINONIMI_UNITA[t] ?? t
}

// ---------------------------------------------------------------------------
// Numeri e prezzi
// ---------------------------------------------------------------------------

/**
 * Legge un numero scritto all'italiana ("1.250,50", "3,37") o con il punto decimale ("3.37").
 * Con `migliaiaColPunto` un testo come "1.250" vale milleduecentocinquanta: serve per i CSV salvati da Excel in italiano.
 * Restituisce NaN se il testo non è un numero, null se è vuoto.
 */
export function leggiNumero(testo: string | null | undefined, migliaiaColPunto = true): number | null {
  const t = (testo ?? '').trim().replace(/\s|€|%/g, '')
  if (!t) return null
  let normalizzato = t
  if (t.includes(',')) normalizzato = t.replace(/\./g, '').replace(',', '.')
  else if (migliaiaColPunto && /^-?\d{1,3}(\.\d{3})+$/.test(t)) normalizzato = t.replace(/\./g, '')
  return /^-?\d+(\.\d+)?$/.test(normalizzato) ? Number(normalizzato) : NaN
}

/** 3.37 diventa "3,37"; 50 diventa "50" se `minimi` è 0. Mai più di `massimi` decimali. */
export function numeroInTesto(valore: number | null | undefined, minimi = 2, massimi = 4): string {
  if (valore === null || valore === undefined || !Number.isFinite(valore)) return ''
  return valore.toLocaleString('it-IT', { minimumFractionDigits: minimi, maximumFractionDigits: massimi, useGrouping: false })
}

const formatoEuro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 4 })

/** Costo o prezzo in euro: 2 decimali, fino a 4 se ci sono (costi da listino come 0,1625). */
export function euro(valore: number | null | undefined): string {
  return valore === null || valore === undefined ? '' : formatoEuro.format(valore)
}

/** Percentuale di ricarico da mostrare: "50 %", "78,0415 %". */
export function percentuale(valore: number | null | undefined): string {
  return valore === null || valore === undefined ? '' : `${numeroInTesto(valore, 0, 4)} %`
}

/** Valore in decimillesimi, come intero: il costo e il ricarico hanno al massimo 4 decimali nel database. */
function decimillesimi(valore: number): bigint {
  return BigInt(Math.round(valore * 10000))
}

/**
 * Prezzo di vendita = costo × (1 + ricarico / 100), arrotondato al centesimo come fa il database (vista v_articoli).
 * Il calcolo è fatto su interi, così non ci sono differenze di un centesimo dovute ai numeri decimali del browser.
 */
export function prezzoDaRicarico(costo: number | null, ricarico: number | null): number | null {
  if (costo === null || ricarico === null || !Number.isFinite(costo) || !Number.isFinite(ricarico)) return null
  const prodotto = decimillesimi(costo) * (1000000n + decimillesimi(ricarico)) // scala 10^10
  const segno = prodotto < 0n ? -1n : 1n
  const assoluto = prodotto * segno
  const centesimi = (assoluto + 50000000n) / 100000000n // arrotonda a metà verso l'alto, scala 10^2
  return Number(centesimi * segno) / 100
}

/**
 * Ricarico che dà esattamente quel prezzo di vendita con quel costo, con 4 decimali.
 * Null se manca il costo o è zero.
 */
export function ricaricoDaPrezzo(costo: number | null, prezzo: number | null): number | null {
  if (costo === null || prezzo === null || !Number.isFinite(costo) || !Number.isFinite(prezzo) || costo <= 0) return null
  const base = Math.round(((prezzo / costo - 1) * 100) * 10000) / 10000
  const obiettivo = Math.round(prezzo * 100)
  // Il ricarico arrotondato a 4 decimali di solito ridà il prezzo; se no, si cerca il più vicino che lo ridà.
  for (let passo = 0; passo <= 50; passo += 1) {
    for (const r of passo === 0 ? [base] : [base + passo / 10000, base - passo / 10000]) {
      const ricarico = Math.round(r * 10000) / 10000
      const ottenuto = prezzoDaRicarico(costo, ricarico)
      if (ottenuto !== null && Math.round(ottenuto * 100) === obiettivo) return ricarico
    }
  }
  return base
}

/** Variazione percentuale tra due valori, null se il primo manca o è zero. */
export function variazione(prima: number | null, dopo: number | null): number | null {
  if (prima === null || dopo === null || prima === 0) return null
  return ((dopo - prima) / prima) * 100
}

// ---------------------------------------------------------------------------
// Lettura
// ---------------------------------------------------------------------------

/** Articolo come lo restituisce la vista v_articoli, con i campi sempre presenti non vuoti. */
export type Articolo = Omit<RigaVista<'v_articoli'>, 'id' | 'codice' | 'descrizione' | 'tipo' | 'unita_misura' | 'attivo'> & {
  id: string
  codice: string
  descrizione: string
  tipo: TipoArticolo
  unita_misura: string
  attivo: boolean
}

export type RigaArticolo = Riga<'articoli'>

function daVista(r: RigaVista<'v_articoli'>): Articolo {
  return {
    ...r,
    id: r.id ?? '',
    codice: r.codice ?? '',
    descrizione: r.descrizione ?? '',
    tipo: r.tipo === 'lavorazione' ? 'lavorazione' : 'materiale',
    unita_misura: r.unita_misura ?? 'pz',
    attivo: r.attivo ?? true,
  }
}

const PAGINA = 1000

/** Tutti gli articoli dalla vista, a pagine di 1000 (il limite di Supabase per richiesta). */
export async function caricaArticoli(): Promise<Articolo[]> {
  const tutti: Articolo[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('v_articoli')
      .select('*')
      .order('codice')
      .order('id')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutti.push(...data.map(daVista))
    if (data.length < PAGINA) return tutti
  }
}

export async function caricaArticolo(id: string): Promise<Articolo | null> {
  const { data, error } = await supabase.from('v_articoli').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? daVista(data) : null
}

/** Cambia ricarico, fornitore o stato di più articoli insieme. */
export async function aggiornaArticoli(ids: string[], modifiche: AggiornamentoArticolo): Promise<void> {
  for (const blocco of aBlocchi(ids, 100)) {
    const { error } = await supabase.from('articoli').update(modifiche).in('id', blocco)
    if (error) throw new Error(error.message)
  }
}

/**
 * Il codice è già usato da un altro articolo, da un'attrezzatura o da un articolo unito a un altro (le sue etichette
 * valgono ancora)? Il codice di un doppione unito a questo stesso articolo si può riprendere come codice principale.
 */
export async function codiceOccupato(codice: string, escludiId?: string): Promise<string | null> {
  const perLike = codice.replace(/[\\%_]/g, '\\$&')
  const [articoli, attrezzature, uniti] = await Promise.all([
    supabase.from('articoli').select('id, descrizione').ilike('codice', perLike),
    supabase.from('attrezzature').select('id, descrizione').ilike('codice', perLike),
    supabase.from('articoli_codici_uniti').select('articolo_id, articolo:articoli(codice, descrizione)').ilike('codice', perLike),
  ])
  if (articoli.error) throw new Error(articoli.error.message)
  if (attrezzature.error) throw new Error(attrezzature.error.message)
  if (uniti.error) throw new Error(uniti.error.message)
  const articolo = articoli.data.find((a) => a.id !== escludiId)
  if (articolo) return `l'articolo "${articolo.descrizione}"`
  const attrezzatura = attrezzature.data.find((a) => a.id !== escludiId)
  if (attrezzatura) return `l'attrezzatura "${attrezzatura.descrizione}"`
  const unito = uniti.data.find((u) => u.articolo_id !== escludiId)
  if (unito) return `un articolo unito a ${unito.articolo ? `"${unito.articolo.descrizione}" (${unito.articolo.codice})` : 'un altro'}, e le sue etichette valgono ancora`
  return null
}

// ---------------------------------------------------------------------------
// Articoli doppi
// ---------------------------------------------------------------------------

export type CodiceUnito = Riga<'articoli_codici_uniti'>

/** I codici dei doppioni uniti a questo articolo: le loro etichette portano qui. */
export async function caricaCodiciUniti(articoloId: string): Promise<CodiceUnito[]> {
  const { data, error } = await supabase
    .from('articoli_codici_uniti')
    .select('*')
    .eq('articolo_id', articoloId)
    .order('unito_il', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

/** Tutti i codici uniti, codice in minuscolo → codice dell'articolo che è rimasto: per l'import degli articoli. */
export async function indiceCodiciUniti(): Promise<Map<string, string>> {
  const { data, error } = await supabase.from('articoli_codici_uniti').select('codice, articolo:articoli(codice)')
  if (error) throw new Error(error.message)
  return new Map(data.map((u) => [u.codice.toLowerCase(), u.articolo?.codice ?? '']))
}

/** Toglie un codice unito: le etichette con quel codice non si leggono più e il codice si può riusare. */
export async function eliminaCodiceUnito(id: string): Promise<void> {
  const { error } = await supabase.from('articoli_codici_uniti').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export interface EsitoUnioneArticoli {
  codice_unito: string
  codici: number
  movimenti: number
  bolle: number
  rapportini: number
  extra: number
  righe: number
  uniti: number
  /** Dalla 0.19.0: codici produttore passati. */
  produttore?: number
  costo_preso: boolean
}

/**
 * Unisce due articoli: tutto quello di `togli` (codici fornitore, movimenti, righe di bolle e rapportini, extra, righe
 * abbinate) passa a `tieni`, che tiene codice e descrizione; `togli` si elimina e il suo codice resta valido per le
 * etichette. Il database si rifiuta per un materiale con una lavorazione e per unità di misura diverse.
 */
export async function unisciArticoli(tieni: string, togli: string): Promise<EsitoUnioneArticoli> {
  const { data, error } = await supabase.rpc('unisci_articoli', { p_tieni: tieni, p_togli: togli })
  if (error)
    throw new Error(
      /function .*unisci_articoli|schema cache/i.test(error.message)
        ? 'nel database manca ancora la funzione per unire gli articoli: va applicata la migrazione.'
        : error.message,
    )
  return data as unknown as EsitoUnioneArticoli
}

// ---------------------------------------------------------------------------
// Controlli: segnalano senza bloccare
// ---------------------------------------------------------------------------

export const CONTROLLI_ARTICOLI = {
  'senza-costo': 'Senza costo',
  'senza-prezzo': 'Senza prezzo di vendita',
  'costo-vecchio': 'Costo fermo da più di un anno',
  'sotto-scorta': 'Sotto la scorta minima',
  'giacenza-negativa': 'Giacenza negativa',
  'senza-fornitore': 'Senza fornitore',
  'con-avvisi': 'Tutti i dati da completare',
} as const

export type ControlloArticolo = keyof typeof CONTROLLI_ARTICOLI

type DatiControllati = Pick<
  Articolo,
  'tipo' | 'costo_acquisto' | 'costo_aggiornato_il' | 'prezzo_vendita' | 'giacenza' | 'scorta_minima' | 'fornitore_id' | 'attivo'
>

function piuVecchioDiUnAnno(data: string | null, oggi: Date): boolean {
  if (!data) return false
  const limite = new Date(oggi)
  limite.setFullYear(limite.getFullYear() - 1)
  return new Date(`${data}T00:00:00`) < limite
}

export function controlliArticolo(a: DatiControllati, oggi = new Date()): { controllo: ControlloArticolo; testo: string }[] {
  const esiti: { controllo: ControlloArticolo; testo: string }[] = []
  if (a.costo_acquisto === null || a.costo_acquisto === 0)
    esiti.push({ controllo: 'senza-costo', testo: 'Manca il costo netto: senza costo non c\'è il prezzo di vendita.' })
  else if (a.prezzo_vendita === null)
    esiti.push({ controllo: 'senza-prezzo', testo: 'Manca il ricarico: scrivilo qui o metti il ricarico predefinito nelle Impostazioni.' })
  if (a.costo_acquisto && piuVecchioDiUnAnno(a.costo_aggiornato_il, oggi))
    esiti.push({ controllo: 'costo-vecchio', testo: 'Il costo non cambia da più di un anno: controlla che sia ancora quello giusto.' })
  if (a.tipo === 'materiale' && a.giacenza !== null && a.giacenza < 0)
    esiti.push({ controllo: 'giacenza-negativa', testo: 'Giacenza negativa: sono uscite più quantità di quelle caricate. Va corretta con l\'inventario.' })
  else if (a.tipo === 'materiale' && a.scorta_minima !== null && a.giacenza !== null && a.giacenza < a.scorta_minima)
    esiti.push({ controllo: 'sotto-scorta', testo: 'Sotto la scorta minima: da riordinare.' })
  if (!a.fornitore_id && a.tipo === 'materiale') esiti.push({ controllo: 'senza-fornitore', testo: 'Manca il fornitore abituale.' })
  return esiti
}

// ---------------------------------------------------------------------------
// Movimenti e giacenza
// ---------------------------------------------------------------------------

export interface Movimento {
  id: string
  quando: string
  tipo: 'uscita' | 'rientro' | 'rettifica' | 'carico'
  quantita: number
  lavoro: { id: string; codice: string | null; titolo: string } | null
  /** Uscita o rientro dal terminale con il nome del cantiere scritto dal tecnico, non ancora assegnato a un lavoro. */
  daAssegnare: string | null
  /** Per uscite e rientri: l'operazione del terminale, da aprire in Magazzino, Uscite e rientri. */
  operazione: string | null
  /** Uscita del materiale preso da una bolla e scritto sul rapportino: il rapportino da aprire. */
  rapportino: string | null
  /** Per i carichi: la bolla da aprire in Magazzino, Bolle caricate, con il numero da mostrare. */
  bolla: { id: string; numero: string } | null
  chi: string | null
  note: string | null
}

export const ETICHETTE_MOVIMENTO: Record<Movimento['tipo'], string> = {
  uscita: 'Uscita',
  rientro: 'Rientro',
  rettifica: 'Inventario',
  carico: 'Carico da bolla',
}

/**
 * Uscite, rientri, rettifiche d'inventario e carichi da bolla di un articolo, dal più recente. Ogni bolla carica il
 * magazzino, anche quella consegnata in cantiere; le uscite dal rapportino portano al rapportino. Il carico ha la data in
 * cui la bolla è stata caricata nell'app (non la data scritta sulla bolla) e porta alla bolla e al lavoro del cantiere.
 */
export async function caricaMovimenti(articoloId: string): Promise<Movimento[]> {
  const [movimenti, carichi] = await Promise.all([
    supabase
      .from('movimenti_magazzino')
      .select(
        'id, avvenuto_il, tipo, quantita, note, da_assegnare, operazione_id, rapportino_materiale_id, riga:rapportini_materiali(rapportino_id), lavoro:lavori(id, codice, titolo), persona:personale(nome, cognome)',
      )
      .eq('articolo_id', articoloId)
      .order('avvenuto_il', { ascending: false })
      .limit(200),
    supabase
      .from('bolle_righe')
      .select('id, quantita, creato_il, bolla:bolle!inner(id, numero, destinazione, fornitore:fornitori(denominazione), lavoro:lavori(id, codice, titolo))')
      .eq('articolo_id', articoloId)
      .order('creato_il', { ascending: false })
      .limit(200),
  ])
  if (movimenti.error) throw new Error(movimenti.error.message)
  if (carichi.error) throw new Error(carichi.error.message)
  const elenco: Movimento[] = [
    ...movimenti.data.map((m) => ({
      id: m.id,
      quando: m.avvenuto_il,
      tipo: m.tipo as Movimento['tipo'],
      quantita: m.quantita,
      lavoro: m.lavoro,
      daAssegnare: m.da_assegnare,
      operazione: (m.tipo === 'uscita' || m.tipo === 'rientro') && !m.rapportino_materiale_id ? (m.operazione_id ?? m.id) : null,
      rapportino: m.riga?.rapportino_id ?? null,
      bolla: null,
      chi: m.persona ? [m.persona.nome, m.persona.cognome].filter(Boolean).join(' ') : null,
      note: m.note,
    })),
    ...carichi.data.map((c) => ({
      id: c.id,
      quando: c.creato_il,
      tipo: 'carico' as const,
      quantita: c.quantita,
      lavoro: c.bolla.destinazione === 'lavoro' ? c.bolla.lavoro : null,
      daAssegnare: null,
      operazione: null,
      rapportino: null,
      bolla: { id: c.bolla.id, numero: c.bolla.numero },
      chi: null,
      note: [c.bolla.fornitore && `di ${c.bolla.fornitore.denominazione}`, c.bolla.destinazione === 'lavoro' && 'consegnata in cantiere']
        .filter(Boolean)
        .join(', '),
    })),
  ]
  return elenco.sort((a, b) => b.quando.localeCompare(a.quando))
}

/** Registra la quantità contata: un movimento di rettifica per la differenza con la giacenza calcolata. */
export async function registraInventario(articoloId: string, giacenza: number, contata: number, note: string | null): Promise<number> {
  const differenza = Math.round((contata - giacenza) * 1000) / 1000
  if (differenza === 0) return 0
  const { error } = await supabase
    .from('movimenti_magazzino')
    .insert({ tipo: 'rettifica', articolo_id: articoloId, quantita: differenza, note: note ?? `Inventario: contati ${numeroInTesto(contata, 0, 3)}` })
  if (error) throw new Error(error.message)
  return differenza
}

/** "2026-12-04" diventa la data di oggi in Italia. */
export function oggiInItalia(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())
}

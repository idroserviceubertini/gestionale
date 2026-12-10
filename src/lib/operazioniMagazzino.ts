// Uscite e rientri del terminale visti dall'ufficio: elenco per operazione con quelle da assegnare, correzione,
// assegnazione a un lavoro, eliminazione e materiali usciti per un lavoro. Vista v_operazioni_magazzino e funzioni
// correggi_operazione, assegna_operazioni ed elimina_operazione (migrazione uscite_rientri_ufficio).

import { leggiNumero, numeroInTesto } from './articoli'
import { supabase, type RigaVista } from './supabase'
import { unitaIntera } from './terminale'

export type OperazioneElenco = RigaVista<'v_operazioni_magazzino'>

export type TipoOperazione = 'uscita' | 'rientro'

export const ETICHETTE_OPERAZIONE: Record<TipoOperazione, string> = { uscita: 'Uscita', rientro: 'Rientro' }

export function etichettaOperazione(tipo: string | null): string {
  return tipo === 'rientro' ? 'Rientro' : 'Uscita'
}

export interface FiltriOperazioni {
  soloDaAssegnare: boolean
  tipo: '' | TipoOperazione
  personaId: string
  ricerca: string
}

export const PAGINA_OPERAZIONI = 100

/**
 * Operazioni dalla più recente, a pagine. La ricerca guarda chi, cliente, lavoro, nome scritto dal tecnico e note: ogni
 * parola deve comparire in almeno uno di questi.
 */
export async function caricaOperazioni(filtri: FiltriOperazioni, da = 0): Promise<OperazioneElenco[]> {
  let q = supabase
    .from('v_operazioni_magazzino')
    .select('*')
    .order('avvenuto_il', { ascending: false })
    .order('id', { ascending: true })
  if (filtri.soloDaAssegnare) q = q.is('lavoro_id', null)
  if (filtri.tipo) q = q.eq('tipo', filtri.tipo)
  if (filtri.personaId) q = q.eq('personale_id', filtri.personaId)
  for (const parola of paroleRicerca(filtri.ricerca)) {
    const p = `*${parola}*`
    q = q.or(
      ['persona', 'cliente', 'lavoro_codice', 'lavoro_titolo', 'da_assegnare', 'note'].map((c) => `${c}.ilike.${p}`).join(','),
    )
  }
  const { data, error } = await q.range(da, da + PAGINA_OPERAZIONI - 1)
  if (error) throw new Error(error.message)
  return data
}

/** Le parole cercate, senza i caratteri che hanno un significato nei filtri del database. */
export function paroleRicerca(testo: string): string[] {
  return testo
    .replace(/[,()*%\\:."']/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
}

/** Quante operazioni hanno ancora il nome da assegnare. */
export async function contaDaAssegnare(): Promise<number> {
  const { count, error } = await supabase
    .from('v_operazioni_magazzino')
    .select('id', { count: 'exact', head: true })
    .is('lavoro_id', null)
  if (error) throw new Error(error.message)
  return count ?? 0
}

export interface RigaOperazione {
  id: string
  articoloId: string
  codice: string
  descrizione: string
  unita: string
  /** Positiva: il segno lo dà il tipo dell'operazione. */
  quantita: number
  prezzo: number | null
}

export interface Operazione {
  testa: OperazioneElenco
  righe: RigaOperazione[]
}

/** Un'operazione con le sue righe, oppure null se non c'è più. */
export async function caricaOperazione(id: string): Promise<Operazione | null> {
  const [testa, righe] = await Promise.all([
    supabase.from('v_operazioni_magazzino').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('movimenti_magazzino')
      .select('id, quantita, prezzo_vendita_unitario, creato_il, articolo:articoli(id, codice, descrizione, unita_misura)')
      .or(`operazione_id.eq.${id},and(operazione_id.is.null,id.eq.${id})`)
      .in('tipo', ['uscita', 'rientro'])
      .order('creato_il')
      .order('id'),
  ])
  if (testa.error) throw new Error(testa.error.message)
  if (righe.error) throw new Error(righe.error.message)
  if (!testa.data) return null
  return {
    testa: testa.data,
    righe: righe.data.map((r) => ({
      id: r.id,
      articoloId: r.articolo.id,
      codice: r.articolo.codice,
      descrizione: r.articolo.descrizione,
      unita: r.articolo.unita_misura,
      quantita: Math.abs(r.quantita),
      prezzo: r.prezzo_vendita_unitario,
    })),
  }
}

/** Prezzo di vendita di oggi degli articoli, per le righe uscite senza prezzo (articolo che allora non aveva costo). */
export async function prezziDiOggi(articoli: string[]): Promise<Map<string, number>> {
  if (articoli.length === 0) return new Map()
  const { data, error } = await supabase.from('v_articoli').select('id, prezzo_vendita').in('id', articoli)
  if (error) throw new Error(error.message)
  return new Map(data.flatMap((a) => (a.id && a.prezzo_vendita !== null ? [[a.id, a.prezzo_vendita] as const] : [])))
}

export interface Correzione {
  operazioneId: string
  tipo: TipoOperazione
  personaId: string
  /** Il lavoro scelto, oppure null con il nome da assegnare. */
  lavoroId: string | null
  daAssegnare: string
  note: string
  ricordaNome: boolean
  righe: { id: string; quantita: number; prezzo: number | null }[]
  togli: string[]
}

export async function correggiOperazione(c: Correzione): Promise<{ righe: number; tolte: number }> {
  const { data, error } = await supabase.rpc('correggi_operazione', {
    p: {
      operazione_id: c.operazioneId,
      tipo: c.tipo,
      personale_id: c.personaId,
      lavoro_id: c.lavoroId,
      da_assegnare: c.lavoroId ? null : c.daAssegnare,
      note: c.note,
      ricorda_nome: c.ricordaNome,
      righe: c.righe,
      togli: c.togli,
    },
  })
  if (error) throw new Error(error.message)
  return data as { righe: number; tolte: number }
}

export async function assegnaOperazioni(operazioni: string[], lavoroId: string, ricordaNomi: boolean): Promise<number> {
  const { data, error } = await supabase.rpc('assegna_operazioni', {
    p_operazioni: operazioni,
    p_lavoro: lavoroId,
    p_ricorda_nomi: ricordaNomi,
  })
  if (error) throw new Error(error.message)
  return data
}

export async function eliminaOperazione(id: string): Promise<number> {
  const { data, error } = await supabase.rpc('elimina_operazione', { p_operazione: id })
  if (error) throw new Error(error.message)
  return data
}

/** Quantità scritta in una riga: un numero maggiore di zero, intero per le unità a pezzi. Null se non va bene. */
export function quantitaValida(testo: string, unita: string): number | null {
  const n = leggiNumero(testo, false)
  if (n === null || !(n > 0) || n > 100000) return null
  const arrotondata = Math.round(n * 1000) / 1000
  if (unitaIntera(unita) && !Number.isInteger(arrotondata)) return null
  return arrotondata
}

/** Prezzo scritto: vuoto = nessun prezzo, altrimenti zero o più. Undefined se non va bene. */
export function prezzoValido(testo: string): number | null | undefined {
  if (!testo.trim()) return null
  const n = leggiNumero(testo, false)
  if (n === null || Number.isNaN(n) || n < 0 || n > 1000000) return undefined
  return Math.round(n * 10000) / 10000
}

export function testoQuantita(quantita: number, unita: string): string {
  return `${numeroInTesto(quantita, 0, 3)} ${unita}`.trim()
}

/** "TESORI SERENA, Bagni (2026/001)" oppure null se l'operazione non ha lavoro. */
export function testoLavoro(o: Pick<OperazioneElenco, 'cliente' | 'lavoro_titolo' | 'lavoro_codice' | 'lavoro_id'>): string | null {
  if (!o.lavoro_id) return null
  return `${[o.cliente, o.lavoro_titolo].filter(Boolean).join(', ')}${o.lavoro_codice ? ` (${o.lavoro_codice})` : ''}`
}

// ---------------------------------------------------------------------------
// Materiali del magazzino nella scheda del lavoro
// ---------------------------------------------------------------------------

export interface MaterialeDelLavoro {
  articoloId: string
  codice: string
  descrizione: string
  unita: string
  uscito: number
  rientrato: number
  /** Uscito meno rientrato. */
  netto: number
  /** Valore delle righe con il prezzo: uscite meno rientri. */
  valore: number
  senzaPrezzo: number
}

export interface MaterialiDelLavoro {
  materiali: MaterialeDelLavoro[]
  operazioni: OperazioneElenco[]
  valore: number
  senzaPrezzo: number
}

/** Uscite e rientri di un lavoro, per articolo, con le operazioni dalla più recente. */
export async function materialiDelLavoro(lavoroId: string): Promise<MaterialiDelLavoro> {
  const [righe, operazioni] = await Promise.all([
    supabase
      .from('movimenti_magazzino')
      .select('id, tipo, quantita, prezzo_vendita_unitario, articolo:articoli(id, codice, descrizione, unita_misura)')
      .eq('lavoro_id', lavoroId)
      .in('tipo', ['uscita', 'rientro'])
      // Le uscite create dal rapportino per il materiale di una bolla non sono del terminale: contano come rapportino.
      .is('rapportino_materiale_id', null)
      .limit(5000),
    supabase.from('v_operazioni_magazzino').select('*').eq('lavoro_id', lavoroId).order('avvenuto_il', { ascending: false }),
  ])
  if (righe.error) throw new Error(righe.error.message)
  if (operazioni.error) throw new Error(operazioni.error.message)
  const perArticolo = new Map<string, MaterialeDelLavoro>()
  for (const r of righe.data) {
    const m = perArticolo.get(r.articolo.id) ?? {
      articoloId: r.articolo.id,
      codice: r.articolo.codice,
      descrizione: r.articolo.descrizione,
      unita: r.articolo.unita_misura,
      uscito: 0,
      rientrato: 0,
      netto: 0,
      valore: 0,
      senzaPrezzo: 0,
    }
    // Nel database l'uscita è negativa: qui il materiale andato al lavoro è positivo.
    const alLavoro = -r.quantita
    if (r.tipo === 'uscita') m.uscito += alLavoro
    else m.rientrato += r.quantita
    m.netto += alLavoro
    if (r.prezzo_vendita_unitario === null) m.senzaPrezzo += 1
    else m.valore += Math.round(alLavoro * r.prezzo_vendita_unitario * 100) / 100
    perArticolo.set(r.articolo.id, m)
  }
  const confronto = new Intl.Collator('it', { numeric: true })
  const materiali = [...perArticolo.values()]
    .map((m) => ({
      ...m,
      uscito: arrotonda(m.uscito),
      rientrato: arrotonda(m.rientrato),
      netto: arrotonda(m.netto),
      valore: Math.round(m.valore * 100) / 100,
    }))
    .sort((a, b) => confronto.compare(a.descrizione, b.descrizione))
  return {
    materiali,
    operazioni: operazioni.data,
    valore: Math.round(materiali.reduce((s, m) => s + m.valore, 0) * 100) / 100,
    senzaPrezzo: materiali.reduce((s, m) => s + m.senzaPrezzo, 0),
  }
}

/**
 * Articoli scritti sui rapportini verificati del lavoro, con le date dei rapportini: servono a segnalare un articolo uscito
 * anche dal terminale, che conterebbe due volte se fosse lo stesso materiale.
 */
export async function articoliDeiRapportini(lavoroId: string): Promise<Map<string, string[]>> {
  const { data, error } = await supabase
    .from('rapportini_materiali')
    .select('articolo_id, rapportino:rapportini!inner(data, lavoro_id, stato)')
    .eq('rapportino.lavoro_id', lavoroId)
    .neq('rapportino.stato', 'da_verificare')
    .not('articolo_id', 'is', null)
    // Il materiale preso da una bolla consegnata in cantiere non passa dal terminale: non è un doppione.
    .is('bolla_id', null)
    .limit(5000)
  if (error) throw new Error(error.message)
  const perArticolo = new Map<string, string[]>()
  for (const r of data) {
    if (!r.articolo_id) continue
    const date = perArticolo.get(r.articolo_id) ?? []
    if (r.rapportino.data && !date.includes(r.rapportino.data)) date.push(r.rapportino.data)
    perArticolo.set(r.articolo_id, date)
  }
  return perArticolo
}

function arrotonda(n: number): number {
  return Math.round(n * 1000) / 1000
}

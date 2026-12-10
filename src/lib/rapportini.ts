import { leggiNumero, numeroInTesto } from './articoli'
import { eliminaFoto } from './letturaRapportino'
import { STATI_APERTI, type LavoroElenco } from './lavori'
import { mostraSoprannome, nomeCognome, type PersonaConSoprannomi } from './personale'
import { supabase, type Riga } from './supabase'

// Stessi valori dei controlli "check" su rapportini.tipo e rapportini.stato_lavoro.

export const TIPI_RAPPORTINO = [
  { valore: 'privato', etichetta: 'Privato' },
  { valore: 'azienda', etichetta: 'Azienda' },
  { valore: 'magazzino', etichetta: 'Magazzino' },
] as const

/** Gli stati del lavoro che il tecnico può sapere, come sul modulo. Accettato, fatturato e incassato li segna l'ufficio. */
export const STATI_DAL_MODULO = [
  { valore: 'sopralluogo', etichetta: 'Sopralluogo' },
  { valore: 'preventivo', etichetta: 'Preventivo da fare' },
  { valore: 'in_corso', etichetta: 'In corso' },
  { valore: 'chiuso', etichetta: 'Chiuso' },
] as const

export const etichettaTipoRapportino = (v: string) => TIPI_RAPPORTINO.find((t) => t.valore === v)?.etichetta ?? v
export const etichettaStatoDalModulo = (v: string) => STATI_DAL_MODULO.find((s) => s.valore === v)?.etichetta ?? v

// ---------------------------------------------------------------------------
// Orari e ore
// ---------------------------------------------------------------------------

/** "08:30" diventa 510 minuti. Null se vuoto o non valido. */
export function minuti(ora: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(ora.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

export interface Orari {
  entrata: string
  inizio_pausa: string
  fine_pausa: string
  uscita: string
}

/**
 * Ore di una riga della squadra, come le calcola il database: dall'entrata all'uscita meno la pausa, arrotondate al
 * centesimo. Restituisce l'errore da mostrare se gli orari non tornano.
 */
export function oreDaOrari(o: Orari): { ore: number | null; errore: string | null } {
  const entrata = minuti(o.entrata)
  const uscita = minuti(o.uscita)
  const inizio = minuti(o.inizio_pausa)
  const fine = minuti(o.fine_pausa)
  if (entrata === null || uscita === null) return { ore: null, errore: 'Servono entrata e uscita.' }
  if (uscita <= entrata) return { ore: null, errore: "L'uscita deve essere dopo l'entrata." }
  if ((inizio === null) !== (fine === null)) return { ore: null, errore: 'La pausa ha bisogno di inizio e fine.' }
  let pausa = 0
  if (inizio !== null && fine !== null) {
    if (inizio < entrata || fine <= inizio || fine > uscita) return { ore: null, errore: "La pausa deve stare tra entrata e uscita." }
    pausa = fine - inizio
  }
  return { ore: Math.round(((uscita - entrata - pausa) / 60) * 100) / 100, errore: null }
}

const formatoOre = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })

/** 8.5 diventa "8,5". */
export function testoOre(ore: number | null | undefined): string {
  return ore === null || ore === undefined ? '' : formatoOre.format(ore)
}

/** "3,5", "3.5" o "3:30" diventano 3.5. NaN se non è un numero di ore, null se vuoto. */
export function leggiOre(testo: string): number | null {
  const t = testo.trim()
  if (!t) return null
  const ora = /^(\d{1,2}):(\d{2})$/.exec(t)
  if (ora) return Number(ora[1]) + Number(ora[2]) / 60
  return leggiNumero(t, false)
}

/** Da numero a testo per i campi: 2.5 diventa "2,5", 3 diventa "3". */
export function numeroCampo(valore: number | null | undefined, massimi = 3): string {
  return numeroInTesto(valore, 0, massimi)
}

// ---------------------------------------------------------------------------
// Lettura
// ---------------------------------------------------------------------------

export type Rapportino = Riga<'rapportini'>
export type OraRapportino = Riga<'ore'>
export type MaterialeRapportino = Riga<'rapportini_materiali'>
export type ExtraRapportino = Riga<'voci_extra'>

/** Il lavoro come serve al rapportino: con il cliente. */
export interface LavoroDelRapportino {
  id: string
  codice: string
  titolo: string
  tipo: string
  stato: string
  modalita: string
  indirizzo: string | null
  comune: string | null
  nomi_rapportini: string[]
  cliente: { id: string; denominazione: string } | null
}

export type RapportinoCompleto = Rapportino & {
  lavoro: LavoroDelRapportino | null
  ore: OraRapportino[]
  materiali: (MaterialeRapportino & {
    articolo: { codice: string } | null
    bolla: { id: string; numero: string; data: string; lavoro_id: string | null; fornitore: { denominazione: string } | null } | null
  })[]
  extra: (ExtraRapportino & { articolo: { codice: string } | null })[]
}

const CAMPI_LAVORO = 'id, codice, titolo, tipo, stato, modalita, indirizzo, comune, nomi_rapportini, cliente:clienti(id, denominazione)'

export async function caricaRapportino(id: string): Promise<RapportinoCompleto | null> {
  const { data, error } = await supabase
    .from('rapportini')
    .select(
      `*, lavoro:lavori!rapportini_lavoro_id_fkey(${CAMPI_LAVORO}), ore(*), ` +
        'materiali:rapportini_materiali(*, articolo:articoli(codice), bolla:bolle(id, numero, data, lavoro_id, fornitore:fornitori(denominazione))), ' +
        'extra:voci_extra(*, articolo:articoli(codice))',
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  const r = data as unknown as RapportinoCompleto
  const perRiga = <T extends { riga: number | null; creato_il: string }>(a: T, b: T) =>
    (a.riga ?? 0) - (b.riga ?? 0) || a.creato_il.localeCompare(b.creato_il)
  return { ...r, ore: [...r.ore].sort(perRiga), materiali: [...r.materiali].sort(perRiga), extra: [...r.extra].sort(perRiga) }
}

/** Rapportino come serve agli elenchi: lavoro, persone e ore, importi di materiali ed extra. */
export type RapportinoElenco = Rapportino & {
  lavoro: { id: string; codice: string; titolo: string; modalita: string; cliente: { denominazione: string } | null } | null
  ore: { personale_id: string; ore: number | null; tariffa_oraria: number | null }[]
  materiali: { importo: number | null; prezzo_unitario: number | null }[]
  extra: { importo: number }[]
}

const CAMPI_ELENCO =
  '*, lavoro:lavori!rapportini_lavoro_id_fkey(id, codice, titolo, modalita, cliente:clienti(denominazione)), ' +
  'ore(personale_id, ore, tariffa_oraria), materiali:rapportini_materiali(importo, prezzo_unitario), extra:voci_extra(importo)'

const PAGINA = 1000

/** Rapportini dal più recente, a pagine di 1000; con `lavoroId` solo quelli di un lavoro. */
export async function caricaRapportini(lavoroId?: string): Promise<RapportinoElenco[]> {
  const tutti: RapportinoElenco[] = []
  for (let da = 0; ; da += PAGINA) {
    let richiesta = supabase.from('rapportini').select(CAMPI_ELENCO)
    if (lavoroId) richiesta = richiesta.eq('lavoro_id', lavoroId)
    const { data, error } = await richiesta
      .order('data', { ascending: false, nullsFirst: true })
      .order('numero', { ascending: false })
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutti.push(...(data as unknown as RapportinoElenco[]))
    if (data.length < PAGINA) return tutti
  }
}

/** Conti di un rapportino dell'elenco: ore, valore delle ore, materiali, extra, righe senza prezzo. */
export function contiRapportino(r: Pick<RapportinoElenco, 'ore' | 'materiali' | 'extra'>) {
  const ore = r.ore.reduce((s, o) => s + (o.ore ?? 0), 0)
  const valoreOre = r.ore.reduce((s, o) => s + Math.round((o.ore ?? 0) * (o.tariffa_oraria ?? 0) * 100) / 100, 0)
  const materiali = r.materiali.reduce((s, m) => s + (m.importo ?? 0), 0)
  const extra = r.extra.reduce((s, e) => s + e.importo, 0)
  const senzaPrezzo = r.materiali.filter((m) => m.prezzo_unitario === null).length
  return { ore, valoreOre, materiali, extra, totale: valoreOre + materiali + extra, senzaPrezzo }
}

/** Squadra da mostrare: soprannomi se ci sono, altrimenti nome e cognome. */
export function nomiSquadra(ore: { personale_id: string }[], persone: Map<string, PersonaConSoprannomi>): string {
  const visti = new Set<string>()
  const nomi: string[] = []
  for (const o of ore) {
    if (visti.has(o.personale_id)) continue
    visti.add(o.personale_id)
    const p = persone.get(o.personale_id)
    nomi.push(p ? (p.soprannomi[0] ? mostraSoprannome(p.soprannomi[0]) : nomeCognome(p)) : 'Persona non trovata')
  }
  return nomi.join(', ')
}

// ---------------------------------------------------------------------------
// Salvataggio, con la funzione salva_rapportino del database (una sola transazione)
// ---------------------------------------------------------------------------

export interface DatiRapportino {
  id: string | null
  data: string
  tipo: string
  lavoro_id: string | null
  cliente_scritto: string
  indirizzo_scritto: string
  comune_scritto: string
  descrizione: string
  extra_scritti: string
  stato_lavoro: string | null
  note: string
  ore: { personale_id: string; entrata: string; inizio_pausa: string | null; fine_pausa: string | null; uscita: string; tariffa_oraria: number | null }[]
  materiali: {
    articolo_id: string | null
    descrizione: string
    quantita: number
    unita_misura: string | null
    prezzo_unitario: number | null
    /** Bolla da cui viene il materiale: la quantità esce dal magazzino verso il lavoro. */
    bolla_id: string | null
    /** Numero della bolla come scritto sul foglio, anche se non è collegata. */
    bolla_scritta: string | null
  }[]
  extra: {
    articolo_id: string | null
    descrizione: string
    quantita: number | null
    unita_misura: string | null
    prezzo_unitario: number | null
    ore: number | null
    operai: number | null
    tariffa_oraria: number | null
  }[]
  ricorda_nome: string | null
  aggiorna_stato_lavoro: boolean
}

export async function salvaRapportino(dati: DatiRapportino): Promise<string> {
  const { data, error } = await supabase.rpc('salva_rapportino', { p: JSON.parse(JSON.stringify(dati)) })
  if (error) throw new Error(error.message)
  return data
}

/** Elimina il rapportino e poi le sue foto dall'archivio. */
export async function eliminaRapportino(id: string): Promise<void> {
  const { data } = await supabase.from('rapportini').select('foto').eq('id', id).maybeSingle()
  const { error } = await supabase.rpc('elimina_rapportino', { p_id: id })
  if (error) throw new Error(error.message)
  await eliminaFoto(data?.foto ?? [])
}

// ---------------------------------------------------------------------------
// Proposta del lavoro dal cliente e dalla via scritti sul foglio, o dalle scritte di una bolla
// ---------------------------------------------------------------------------

function parole(testo: string): string[] {
  return testo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length >= 3 && !['via', 'viale', 'piazza', 'corso', 'srl', 'snc', 'sas', 'spa'].includes(p))
}

/** Due parole si somigliano se sono uguali o una contiene l'altra ("abbadia" e "abadia" no, "tesori" e "tesorini" sì). */
function somiglia(a: string, b: string): boolean {
  return a === b || (a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b))
}

function punti(cercate: string[], testo: string): number {
  if (cercate.length === 0) return 0
  const nel = parole(testo)
  return cercate.filter((c) => nel.some((p) => somiglia(c, p))).length / cercate.length
}

/**
 * Lavori proposti per il rapportino, dal più probabile: cliente scritto contro cliente, titolo e nomi già usati sui
 * rapportini; via e comune contro il luogo dei lavori. I lavori aperti vengono prima.
 */
export function proponiLavori(
  lavori: LavoroElenco[],
  scritto: { cliente: string; via: string; comune: string },
  quanti = 5,
): LavoroElenco[] {
  const cliente = parole(scritto.cliente)
  const via = parole(scritto.via)
  const comune = parole(scritto.comune)
  if (cliente.length + via.length + comune.length === 0) return []
  return lavori
    .map((l) => {
      const nomi = [l.cliente?.denominazione ?? '', l.titolo, ...l.nomi_rapportini].join(' ')
      const p = punti(cliente, nomi) * 3 + punti(via, l.indirizzo ?? '') * 2 + punti(comune, l.comune ?? '')
      return { l, p: p > 0 ? p + (STATI_APERTI.includes(l.stato) ? 0.5 : 0) : 0 }
    })
    .filter((x) => x.p >= 1)
    .sort((a, b) => b.p - a.p)
    .slice(0, quanti)
    .map((x) => x.l)
}

/** Parole che sulle bolle accompagnano il cantiere ma non lo distinguono. */
const PAROLE_VUOTE_BOLLA = new Set([
  'cantiere', 'cant', 'rif', 'riferimento', 'ordine', 'consegna', 'consegnare', 'presso', 'destinazione', 'destinatario',
  'merce', 'sig', 'sigg', 'sigra', 'signor', 'signora', 'per', 'del', 'della', 'dello', 'dei', 'delle', 'con', 'dal', 'alla',
  'alle', 'vostro', 'vostra', 'nostro', 'nostra', 'cliente', 'lavoro', 'lavori', 'commessa', 'ditta', 'idroservice', 'spett',
  'att', 'attn',
])

export interface LavoroProposto {
  lavoro: LavoroElenco
  /** Le scritte della bolla che lo fanno proporre. */
  scritte: string[]
}

/**
 * Lavori che somigliano alle scritte di una bolla ("x Rossi", "cantiere via Zara Osimo", "2026/007"), dal più probabile.
 * Il codice del lavoro scritto pesa più di tutto; poi cliente, titolo e nomi dei rapportini, la via, e meno il comune. Una
 * parola conta di più se la hanno pochi lavori: "Ancona" o "condominio" da sole non propongono niente. Gli aperti prima.
 */
export function lavoriDaScritte(lavori: LavoroElenco[], scritte: string[], quanti = 5): LavoroProposto[] {
  const n = lavori.length
  if (n === 0 || scritte.length === 0) return []
  const schede = lavori.map((l) => ({
    l,
    nomi: parole([l.cliente?.denominazione ?? '', l.titolo, ...l.nomi_rapportini].join(' ')),
    via: parole(l.indirizzo ?? ''),
    comune: parole(l.comune ?? ''),
    codice: (l.codice ?? '').toLowerCase().replace(/\s+/g, ''),
  }))
  const trovati = new Map<string, { punti: number; scritte: Set<string> }>()
  const aggiungi = (id: string, punti: number, scritta: string) => {
    const t = trovati.get(id) ?? { punti: 0, scritte: new Set<string>() }
    t.punti += punti
    t.scritte.add(scritta)
    trovati.set(id, t)
  }
  const peso = (lavoriConLaParola: number) => Math.log(1 + n / lavoriConLaParola) / Math.log(1 + n)
  for (const scritta of scritte) {
    const compatta = scritta.toLowerCase().replace(/\s+/g, '')
    for (const s of schede) if (s.codice.length >= 4 && compatta.includes(s.codice)) aggiungi(s.l.id, 3, scritta)
    const cercate = [...new Set(parole(scritta).filter((p) => !/^\d+$/.test(p) && !PAROLE_VUOTE_BOLLA.has(p)))]
    for (const c of cercate) {
      const conLaParola = schede
        .map((s) => ({
          s,
          campo: s.nomi.some((p) => somiglia(c, p)) || s.via.some((p) => somiglia(c, p)) ? 1 : s.comune.some((p) => somiglia(c, p)) ? 0.5 : 0,
        }))
        .filter((x) => x.campo > 0)
      if (conLaParola.length === 0) continue
      const p = peso(conLaParola.length)
      for (const x of conLaParola) aggiungi(x.s.l.id, x.campo * p, scritta)
    }
  }
  return schede
    .flatMap((s) => {
      const t = trovati.get(s.l.id)
      if (!t || t.punti < 0.5) return []
      return [{ s, t, p: t.punti + (STATI_APERTI.includes(s.l.stato) ? 0.3 : 0) }]
    })
    .sort((a, b) => b.p - a.p)
    .slice(0, quanti)
    .map(({ s, t }) => ({ lavoro: s.l, scritte: [...t.scritte] }))
}

/** Ricerca libera tra i lavori: codice, titolo, cliente, luogo, nomi dei rapportini. */
export function cercaLavori(lavori: LavoroElenco[], testo: string, quanti = 8): LavoroElenco[] {
  const cercate = testo.toLowerCase().split(/\s+/).filter(Boolean)
  if (cercate.length === 0) return []
  return lavori
    .filter((l) => {
      const t = [l.codice, l.titolo, l.cliente?.denominazione, l.indirizzo, l.comune, ...l.nomi_rapportini]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return cercate.every((c) => t.includes(c))
    })
    .sort((a, b) => Number(STATI_APERTI.includes(b.stato)) - Number(STATI_APERTI.includes(a.stato)))
    .slice(0, quanti)
}

/** Il nome scritto sul foglio è già noto per il lavoro? (cliente o uno dei nomi dei rapportini, senza maiuscole) */
export function nomeGiaNoto(scritto: string, lavoro: Pick<LavoroDelRapportino, 'nomi_rapportini' | 'cliente'>): boolean {
  const s = scritto.replace(/\s+/g, ' ').trim().toLowerCase()
  if (!s) return true
  return [lavoro.cliente?.denominazione ?? '', ...lavoro.nomi_rapportini].some((n) => n.trim().toLowerCase() === s)
}

import { supabase, type Riga } from './supabase'

export type Lavoro = Riga<'lavori'>

// Stessi valori dei controlli "check" sulle colonne di lavori, certificazioni e documenti_lavoro.

export const TIPI = [
  { valore: 'cantiere', etichetta: 'Cantiere' },
  { valore: 'intervento', etichetta: 'Intervento' },
] as const

export const STATI = [
  { valore: 'sopralluogo', etichetta: 'Sopralluogo' },
  { valore: 'preventivo', etichetta: 'Preventivo' },
  { valore: 'accettato', etichetta: 'Accettato' },
  { valore: 'in_corso', etichetta: 'In corso' },
  { valore: 'sospeso', etichetta: 'Sospeso' },
  { valore: 'chiuso', etichetta: 'Chiuso' },
  { valore: 'fatturato', etichetta: 'Fatturato' },
  { valore: 'incassato', etichetta: 'Incassato' },
] as const

/** Stati in cui il lavoro è ancora da fare o da finire. */
export const STATI_APERTI = ['sopralluogo', 'preventivo', 'accettato', 'in_corso', 'sospeso']

export const MODALITA = [
  {
    valore: 'ore_materiali',
    etichetta: 'A consuntivo',
    spiegazione: 'Si fatturano ore e materiali voce per voce.',
  },
  {
    valore: 'a_corpo',
    etichetta: 'A preventivo',
    spiegazione: "Si fattura l'importo del preventivo, più gli eventuali extra.",
  },
] as const

export const CERTIFICAZIONI = [
  { valore: 'dichiarazione_conformita', etichetta: 'Dichiarazione di conformità' },
  { valore: 'libretto_impianto', etichetta: 'Libretto di impianto' },
  { valore: 'curmit', etichetta: 'Iscrizione al CURMIT' },
  { valore: 'f_gas', etichetta: 'F-gas' },
] as const

export const STATI_CERTIFICAZIONE = [
  { valore: 'da_fare', etichetta: 'Da fare' },
  { valore: 'fatta', etichetta: 'Fatta' },
  { valore: 'consegnata', etichetta: 'Consegnata' },
] as const

export const TIPI_DOCUMENTO = [
  { valore: 'preventivo', etichetta: 'Preventivo' },
  { valore: 'foto', etichetta: 'Foto' },
  { valore: 'schema', etichetta: 'Schema' },
  { valore: 'libretto_impianto', etichetta: 'Libretto di impianto' },
  { valore: 'dichiarazione_conformita', etichetta: 'Dichiarazione di conformità' },
  { valore: 'sicurezza', etichetta: 'Sicurezza' },
  { valore: 'altro', etichetta: 'Altro' },
] as const

function etichetta(elenco: readonly { valore: string; etichetta: string }[], valore: string): string {
  return elenco.find((e) => e.valore === valore)?.etichetta ?? valore
}

export const etichettaTipo = (v: string) => etichetta(TIPI, v)
export const etichettaStato = (v: string) => etichetta(STATI, v)
export const etichettaModalita = (v: string) => etichetta(MODALITA, v)
export const etichettaCertificazione = (v: string) => etichetta(CERTIFICAZIONI, v)
export const etichettaStatoCertificazione = (v: string) => etichetta(STATI_CERTIFICAZIONE, v)
export const etichettaDocumento = (v: string) => etichetta(TIPI_DOCUMENTO, v)

/** Posizione dello stato nel ciclo del lavoro, per ordinare l'elenco. */
export function ordineStato(valore: string): number {
  const i = STATI.findIndex((s) => s.valore === valore)
  return i === -1 ? STATI.length : i
}

/** Colore dell'etichetta di stato: aperto, sospeso, chiuso e oltre. */
export function classeStato(valore: string): string {
  if (valore === 'sospeso') return 'etichetta etichetta--attesa'
  if (valore === 'in_corso' || valore === 'accettato') return 'etichetta etichetta--blu'
  if (valore === 'incassato') return 'etichetta etichetta--ok'
  return 'etichetta'
}

/**
 * Stato con cui nasce un lavoro.
 * Dal caricamento di un rapportino: il cantiere nuovo è già in corso, l'intervento è già chiuso.
 * Creato a mano dall'ufficio: il cantiere parte dal sopralluogo, l'intervento è in corso.
 */
export function statoIniziale(tipo: string, origine: 'manuale' | 'rapportino' = 'manuale'): string {
  if (origine === 'rapportino') return tipo === 'intervento' ? 'chiuso' : 'in_corso'
  return tipo === 'intervento' ? 'in_corso' : 'sopralluogo'
}

// ---------------------------------------------------------------------------
// Controlli: segnalano, non bloccano. Un dato mancante o che non torna resta visibile finché non si corregge.
// ---------------------------------------------------------------------------

export const CONTROLLI = {
  'senza-indirizzo': 'Senza indirizzo dei lavori',
  'senza-comune': 'Senza comune dei lavori',
  'preventivo-senza-importo': 'A preventivo senza importo',
  'date-incoerenti': 'Date da controllare',
  'committente-archiviato': 'Committente archiviato',
  'certificazioni-da-fare': 'Certificazioni da fare',
} as const

export type Controllo = keyof typeof CONTROLLI

interface DatiControllati {
  indirizzo: string | null
  comune: string | null
  modalita: string
  stato: string
  importo_preventivo: number | null
  data_inizio: string | null
  data_fine: string | null
}

/** Controlli che dipendono solo dai dati del lavoro, con il testo da mostrare. */
export function controlliLavoro(l: DatiControllati): { controllo: Controllo; testo: string }[] {
  const esiti: { controllo: Controllo; testo: string }[] = []
  if (!l.indirizzo) esiti.push({ controllo: 'senza-indirizzo', testo: 'Manca la via dei lavori.' })
  if (!l.comune) esiti.push({ controllo: 'senza-comune', testo: 'Manca il comune dei lavori.' })
  if (l.modalita === 'a_corpo' && l.importo_preventivo === null && !['sopralluogo', 'preventivo'].includes(l.stato)) {
    esiti.push({ controllo: 'preventivo-senza-importo', testo: "Lavoro a preventivo senza l'importo del preventivo." })
  }
  if (l.data_inizio && l.data_fine && l.data_fine < l.data_inizio) {
    esiti.push({ controllo: 'date-incoerenti', testo: 'La data di fine è prima della data di inizio.' })
  } else if (['chiuso', 'fatturato', 'incassato'].includes(l.stato) && !l.data_fine) {
    esiti.push({ controllo: 'date-incoerenti', testo: 'Lavoro chiuso senza data di fine.' })
  }
  return esiti
}

// ---------------------------------------------------------------------------
// Numero del lavoro
// ---------------------------------------------------------------------------

/** Codice come lo mostra il database: 2026/7 diventa 2026/007. */
export function formattaCodice(anno: number, progressivo: number): string {
  return `${anno}/${String(progressivo).padStart(3, '0')}`
}

/** Riconosce un numero scritto a mano nella ricerca: "2026/7" o "2026-07" diventano "2026/007". */
export function normalizzaCodiceCercato(testo: string): string | null {
  const m = /^(\d{4})[/-](\d{1,6})$/.exec(testo.trim())
  return m ? formattaCodice(Number(m[1]), Number(m[2])) : null
}

// ---------------------------------------------------------------------------
// Pulizia dei valori
// ---------------------------------------------------------------------------

/** Una riga per nome; righe vuote e ripetute tolte, maiuscole e minuscole non contano. */
export function normalizzaNomi(testo: string): string[] {
  const visti = new Set<string>()
  const nomi: string[] = []
  for (const riga of testo.split('\n')) {
    const nome = riga.replace(/\s+/g, ' ').trim()
    const chiave = nome.toLowerCase()
    if (nome && !visti.has(chiave)) {
      visti.add(chiave)
      nomi.push(nome)
    }
  }
  return nomi
}

/** "1.250,50" o "1250.5" diventano 1250.5. Restituisce NaN se il testo non è un importo. */
export function leggiImporto(testo: string): number {
  const t = testo.trim().replace(/\s|€/g, '')
  if (!t) return NaN
  const normalizzato = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  return /^-?\d+(\.\d+)?$/.test(normalizzato) ? Number(normalizzato) : NaN
}

export function importoInTesto(valore: number | null): string {
  return valore === null ? '' : valore.toFixed(2).replace('.', ',')
}

/** Accetta solo indirizzi web completi, come quelli copiati da Google Drive. */
export function linkValido(testo: string): boolean {
  try {
    const url = new URL(testo.trim())
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Lettura per l'elenco
// ---------------------------------------------------------------------------

export type LavoroElenco = Lavoro & {
  committente: { id: string; denominazione: string; archiviato: boolean } | null
  cliente_finale: { id: string; denominazione: string } | null
  certificazioni: { stato: string }[]
}

const CAMPI_ELENCO =
  '*, committente:clienti!lavori_cliente_id_fkey(id, denominazione, archiviato), cliente_finale:clienti!lavori_cliente_finale_id_fkey(id, denominazione), certificazioni(stato)'

const PAGINA = 1000

/** Tutti i lavori con committente, cliente finale e stato delle certificazioni, a pagine di 1000. */
export async function caricaLavori(): Promise<LavoroElenco[]> {
  const tutti: LavoroElenco[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('lavori')
      .select(CAMPI_ELENCO)
      .order('anno', { ascending: false })
      .order('progressivo', { ascending: false })
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutti.push(...(data as LavoroElenco[]))
    if (data.length < PAGINA) return tutti
  }
}

/** Tutti i controlli di un lavoro dell'elenco, compresi quelli che guardano committente e certificazioni. */
export function controlliElenco(l: LavoroElenco): Controllo[] {
  const esiti = controlliLavoro(l).map((e) => e.controllo)
  if (l.committente?.archiviato) esiti.push('committente-archiviato')
  if (l.certificazioni.some((c) => c.stato === 'da_fare')) esiti.push('certificazioni-da-fare')
  return esiti
}

/** Lavori ancora aperti di un cliente, come committente o come cliente finale. */
export async function lavoriAperti(
  clienteId: string,
  escludiId?: string,
): Promise<Pick<Lavoro, 'id' | 'codice' | 'titolo' | 'tipo' | 'stato' | 'indirizzo' | 'comune'>[]> {
  const { data, error } = await supabase
    .from('lavori')
    .select('id, codice, titolo, tipo, stato, indirizzo, comune')
    .or(`cliente_id.eq.${clienteId},cliente_finale_id.eq.${clienteId}`)
    .in('stato', STATI_APERTI)
    .order('anno', { ascending: false })
    .order('progressivo', { ascending: false })
  if (error) throw new Error(error.message)
  return data.filter((l) => l.id !== escludiId)
}

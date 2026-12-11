import { supabase, type Riga } from './supabase'

export type Scadenza = Riga<'scadenze'>
export type Mezzo = Riga<'mezzi'>

const confronto = new Intl.Collator('it', { sensitivity: 'base', numeric: true })

/** Scadenza con quello a cui è collegata, per elenchi e schede. */
export type ScadenzaCompleta = Scadenza & {
  cliente: { id: string; denominazione: string } | null
  lavoro: { id: string; codice: string | null; titolo: string } | null
  mezzo: { id: string; targa: string; descrizione: string | null } | null
  attrezzatura: { id: string; codice: string; descrizione: string } | null
}

export type TipoScadenza = Riga<'tipi_scadenza'>

/** Ambiti dei tipi di scadenza, nell'ordine in cui si mostrano. */
export const AMBITI = [
  { valore: 'azienda', etichetta: 'Azienda' },
  { valore: 'mezzo', etichetta: 'Mezzi' },
  { valore: 'personale', etichetta: 'Personale' },
  { valore: 'cliente', etichetta: 'Clienti' },
  { valore: 'attrezzatura', etichetta: 'Attrezzature' },
] as const
export type Ambito = (typeof AMBITI)[number]['valore']

export function etichettaAmbito(valore: string): string {
  return AMBITI.find((a) => a.valore === valore)?.etichetta ?? valore
}

const ordineAmbiti = new Map<string, number>(AMBITI.map((a, i) => [a.valore, i]))

/** Tutti i tipi, per ambito e ordine. */
export async function caricaTipi(): Promise<TipoScadenza[]> {
  const { data, error } = await supabase.from('tipi_scadenza').select('*')
  if (error) throw new Error(error.message)
  return data.sort(
    (a, b) =>
      (ordineAmbiti.get(a.ambito) ?? 9) - (ordineAmbiti.get(b.ambito) ?? 9) || a.ordine - b.ordine || confronto.compare(a.nome, b.nome),
  )
}

/** Nome del tipo dal codice; il codice stesso se il tipo non c'è. */
export function nomeTipo(tipi: TipoScadenza[] | null, codice: string): string {
  return tipi?.find((t) => t.codice === codice)?.nome ?? codice
}

/** I tipi divisi per ambito, nell'ordine di AMBITI, per le tendine con i gruppi. */
export function tipiPerAmbito(tipi: TipoScadenza[], ambiti: readonly string[] = AMBITI.map((a) => a.valore)) {
  return AMBITI.filter((a) => ambiti.includes(a.valore))
    .map((a) => ({ ...a, tipi: tipi.filter((t) => t.ambito === a.valore) }))
    .filter((g) => g.tipi.length > 0)
}

/** Ricorrenze proposte in mesi: da 1 a 11 mesi, 18 mesi, poi anni fino a 20. */
export const RICORRENZE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 18, 24, 36, 48, 60, 72, 84, 96, 108, 120, 144, 180, 240] as const

/** Ricorrenze proposte in settimane (non per il personale). */
export const RICORRENZE_SETTIMANE = [1, 2, 3, 4, 6, 8, 10, 12, 16, 26] as const

/**
 * La ripetizione in un solo valore per le tendine: "m12" ogni 12 mesi, "s2" ogni 2 settimane, "" una volta.
 * Nel database sono due colonne, ricorrenza_mesi e ricorrenza_settimane, mai tutte e due.
 */
export function codiceRipetizione(mesi: number | null, settimane?: number | null): string {
  if (settimane) return `s${settimane}`
  if (mesi) return `m${mesi}`
  return ''
}

export function daCodiceRipetizione(codice: string): { ricorrenza_mesi: number | null; ricorrenza_settimane: number | null } {
  const n = Number(codice.slice(1))
  if (codice.startsWith('s') && n > 0) return { ricorrenza_mesi: null, ricorrenza_settimane: n }
  if (codice.startsWith('m') && n > 0) return { ricorrenza_mesi: n, ricorrenza_settimane: null }
  return { ricorrenza_mesi: null, ricorrenza_settimane: null }
}

export function etichettaRicorrenza(mesi: number | null, settimane?: number | null): string {
  if (settimane) return settimane === 1 ? 'Ogni settimana' : `Ogni ${settimane} settimane`
  if (!mesi) return 'Una volta'
  if (mesi === 1) return 'Ogni mese'
  if (mesi === 12) return 'Ogni anno'
  if (mesi % 12 === 0) return `Ogni ${mesi / 12} anni`
  return `Ogni ${mesi} mesi`
}

/** Data della prossima: dalla data di scadenza più la ripetizione. Vuota se non si ripete. */
export function prossimaScadenza(data: string, mesi: number | null, settimane?: number | null): string {
  if (settimane) return aggiungiGiorni(data, settimane * 7)
  if (mesi) return aggiungiMesi(data, mesi)
  return ''
}

/** Validità di un corso o documento: "5 anni", "1 anno", "6 mesi"; "Non scade" se vuota. */
export function etichettaValidita(mesi: number | null): string {
  if (!mesi) return 'Non scade'
  if (mesi === 12) return '1 anno'
  if (mesi % 12 === 0) return `${mesi / 12} anni`
  return mesi === 1 ? '1 mese' : `${mesi} mesi`
}

// ---------------------------------------------------------------------------
// Date: si lavora con "AAAA-MM-GG", giorni locali
// ---------------------------------------------------------------------------

function inData(testo: string): Date {
  return new Date(`${testo}T00:00:00`)
}

export function inTesto(data: Date): string {
  const m = String(data.getMonth() + 1).padStart(2, '0')
  const g = String(data.getDate()).padStart(2, '0')
  return `${data.getFullYear()}-${m}-${g}`
}

export function oggiInTesto(): string {
  return inTesto(new Date())
}

/** Aggiunge giorni a una data "AAAA-MM-GG". */
export function aggiungiGiorni(testo: string, giorni: number): string {
  const d = inData(testo)
  d.setDate(d.getDate() + giorni)
  return inTesto(d)
}

/** Aggiunge mesi: dal 31 gennaio più un mese si va all'ultimo giorno di febbraio, non a marzo. */
export function aggiungiMesi(testo: string, mesi: number): string {
  const d = inData(testo)
  const giorno = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + mesi)
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(giorno, ultimo))
  return inTesto(d)
}

/** Giorni da oggi alla data: negativi se è passata. */
export function giorniDa(oggi: string, testo: string): number {
  return Math.round((inData(testo).getTime() - inData(oggi).getTime()) / 86_400_000)
}

// ---------------------------------------------------------------------------
// Situazione di una scadenza
// ---------------------------------------------------------------------------

export type Situazione = 'scaduta' | 'avviso' | 'prossima' | 'fatta'

export const SITUAZIONI: { valore: Situazione; etichetta: string; classe: string }[] = [
  { valore: 'scaduta', etichetta: 'Scaduta', classe: 'etichetta etichetta--errore' },
  { valore: 'avviso', etichetta: 'In arrivo', classe: 'etichetta etichetta--attesa' },
  { valore: 'prossima', etichetta: 'Più avanti', classe: 'etichetta' },
  { valore: 'fatta', etichetta: 'Fatta', classe: 'etichetta etichetta--ok' },
]

/** Scaduta se la data è passata, in arrivo se è dentro il preavviso, altrimenti più avanti. */
export function situazione(s: Pick<Scadenza, 'fatta' | 'data_scadenza' | 'giorni_preavviso'>, oggi = oggiInTesto()): Situazione {
  if (s.fatta) return 'fatta'
  if (s.data_scadenza < oggi) return 'scaduta'
  if (aggiungiGiorni(s.data_scadenza, -s.giorni_preavviso) <= oggi) return 'avviso'
  return 'prossima'
}

export function infoSituazione(valore: Situazione) {
  return SITUAZIONI.find((s) => s.valore === valore) ?? SITUAZIONI[2]
}

/** "tra 5 giorni", "oggi", "scaduta da 3 giorni". */
export function quandoScade(s: Pick<Scadenza, 'fatta' | 'data_scadenza' | 'fatta_il'>, oggi = oggiInTesto()): string {
  if (s.fatta) return s.fatta_il ? `fatta il ${s.fatta_il.split('-').reverse().join('/')}` : 'fatta'
  const giorni = giorniDa(oggi, s.data_scadenza)
  if (giorni === 0) return 'scade oggi'
  if (giorni === 1) return 'scade domani'
  if (giorni > 0) return `tra ${giorni} giorni`
  if (giorni === -1) return 'scaduta da ieri'
  return `scaduta da ${-giorni} giorni`
}

/** A cosa è collegata, in breve: mezzo, cliente, lavoro, attrezzatura. */
export function collegamentoInTesto(s: ScadenzaCompleta): string {
  return [
    s.mezzo && [s.mezzo.targa, s.mezzo.descrizione].filter(Boolean).join(' '),
    s.cliente?.denominazione,
    s.lavoro && [s.lavoro.codice, s.lavoro.titolo].filter(Boolean).join(' '),
    s.attrezzatura?.descrizione,
  ]
    .filter(Boolean)
    .join(' · ')
}

// ---------------------------------------------------------------------------
// Lettura e scrittura
// ---------------------------------------------------------------------------

const CAMPI =
  '*, cliente:clienti(id, denominazione), lavoro:lavori(id, codice, titolo), mezzo:mezzi(id, targa, descrizione), attrezzatura:attrezzature(id, codice, descrizione)'

export type FiltroCollegamento = { cliente_id?: string; lavoro_id?: string; mezzo_id?: string; attrezzatura_id?: string }

/** Le scadenze, dalla più vicina; con un filtro solo quelle collegate a un cliente, un lavoro, un mezzo o un'attrezzatura. */
export async function caricaScadenze(filtro: FiltroCollegamento = {}): Promise<ScadenzaCompleta[]> {
  let richiesta = supabase.from('scadenze').select(CAMPI)
  for (const [colonna, valore] of Object.entries(filtro)) {
    if (valore) richiesta = richiesta.eq(colonna as keyof FiltroCollegamento, valore)
  }
  const { data, error } = await richiesta.order('data_scadenza').order('titolo').limit(5000)
  if (error) throw new Error(error.message)
  return data as ScadenzaCompleta[]
}

export async function caricaScadenza(id: string): Promise<ScadenzaCompleta | null> {
  const { data, error } = await supabase.from('scadenze').select(CAMPI).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data as ScadenzaCompleta | null
}

/** La successiva creata con Segna fatta, se c'è. */
export async function caricaSuccessiva(id: string): Promise<Pick<Scadenza, 'id' | 'data_scadenza' | 'fatta'> | null> {
  const { data, error } = await supabase
    .from('scadenze')
    .select('id, data_scadenza, fatta')
    .eq('precedente_id', id)
    .order('data_scadenza')
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

/** Quante scadenze aperte sono scadute o dentro il preavviso. */
export function daGuardare(scadenze: ScadenzaCompleta[], oggi = oggiInTesto()): ScadenzaCompleta[] {
  return scadenze.filter((s) => {
    const v = situazione(s, oggi)
    return v === 'scaduta' || v === 'avviso'
  })
}

/** Segna fatta e, con `prossima`, crea la successiva. Restituisce l'id della successiva. */
export async function segnaFatta(id: string, fattaIl: string, prossima: string | null): Promise<string | null> {
  const { data, error } = await supabase.rpc('segna_scadenza_fatta', {
    p_scadenza: id,
    p_fatta_il: fattaIl,
    ...(prossima ? { p_prossima: prossima } : {}),
  })
  if (error) throw new Error(error.message)
  return data ?? null
}

/** Tutti i mezzi, per targa. */
export async function caricaMezzi(): Promise<Mezzo[]> {
  const { data, error } = await supabase.from('mezzi').select('*')
  if (error) throw new Error(error.message)
  return data.sort((a, b) => confronto.compare(a.targa, b.targa))
}

/** Targa in maiuscolo e senza spazi: "ab 123 cd" diventa "AB123CD". */
export function normalizzaTarga(testo: string): string {
  return testo.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

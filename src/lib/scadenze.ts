import { supabase, type Riga } from './supabase'

export type Scadenza = Riga<'scadenze'>
export type Mezzo = Riga<'mezzi'>

/** Scadenza con quello a cui è collegata, per elenchi e schede. */
export type ScadenzaCompleta = Scadenza & {
  cliente: { id: string; denominazione: string } | null
  lavoro: { id: string; codice: string | null; titolo: string } | null
  mezzo: { id: string; targa: string; descrizione: string | null } | null
  attrezzatura: { id: string; codice: string; descrizione: string } | null
}

/** Tipi di scadenza, nell'ordine in cui si propongono. `mezzo` dice che di solito riguardano un furgone. */
export const TIPI_SCADENZA = [
  { valore: 'manutenzione_cliente', etichetta: 'Manutenzione del cliente' },
  { valore: 'contratto_manutenzione', etichetta: 'Contratto di manutenzione' },
  { valore: 'controllo_f_gas', etichetta: 'Controllo F-gas' },
  { valore: 'mezzo_tagliando', etichetta: 'Furgone: tagliando', mezzo: true },
  { valore: 'mezzo_revisione', etichetta: 'Furgone: revisione', mezzo: true },
  { valore: 'mezzo_assicurazione', etichetta: 'Furgone: assicurazione', mezzo: true },
  { valore: 'mezzo_bollo', etichetta: 'Furgone: bollo', mezzo: true },
  { valore: 'mezzo_gomme', etichetta: 'Furgone: gomme', mezzo: true },
  { valore: 'taratura_strumento', etichetta: 'Taratura di uno strumento' },
  { valore: 'garanzia', etichetta: 'Garanzia' },
  { valore: 'altro', etichetta: 'Altro' },
] as const

export function etichettaTipoScadenza(valore: string): string {
  return TIPI_SCADENZA.find((t) => t.valore === valore)?.etichetta ?? valore
}

export function eTipoFurgone(valore: string): boolean {
  return valore.startsWith('mezzo_')
}

/** Ricorrenze proposte, in mesi. */
export const RICORRENZE = [1, 2, 3, 4, 6, 12, 24, 36, 48, 60] as const

export function etichettaRicorrenza(mesi: number | null): string {
  if (!mesi) return 'Una volta'
  if (mesi === 1) return 'Ogni mese'
  if (mesi === 12) return 'Ogni anno'
  if (mesi % 12 === 0) return `Ogni ${mesi / 12} anni`
  return `Ogni ${mesi} mesi`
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

/** A cosa è collegata, in breve: furgone, cliente, lavoro, attrezzatura. */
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

/** Le scadenze, dalla più vicina; con un filtro solo quelle collegate a un cliente, un lavoro, un furgone o un'attrezzatura. */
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

const confronto = new Intl.Collator('it', { sensitivity: 'base', numeric: true })

/** Tutti i furgoni, per targa. */
export async function caricaMezzi(): Promise<Mezzo[]> {
  const { data, error } = await supabase.from('mezzi').select('*')
  if (error) throw new Error(error.message)
  return data.sort((a, b) => confronto.compare(a.targa, b.targa))
}

/** Targa in maiuscolo e senza spazi: "ab 123 cd" diventa "AB123CD". */
export function normalizzaTarga(testo: string): string {
  return testo.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

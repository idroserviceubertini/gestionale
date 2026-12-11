import { nomeCognome, type Persona } from './personale'
import { aggiungiGiorni, aggiungiMesi, oggiInTesto, type Situazione, type TipoScadenza } from './scadenze'
import { supabase, type Riga } from './supabase'

/** Corso, patentino, visita o altro documento del personale. Un rinnovo è un documento nuovo dello stesso tipo. */
export type DocumentoPersonale = Riga<'personale_documenti'>

export type DocumentoCompleto = DocumentoPersonale & {
  persona: Pick<Persona, 'id' | 'nome' | 'cognome' | 'attivo'> | null
}

const CAMPI = '*, persona:personale(id, nome, cognome, attivo)'

/** Tutti i documenti, o quelli di una persona. Sono poche centinaia: si leggono in una volta. */
export async function caricaDocumenti(personaleId?: string): Promise<DocumentoCompleto[]> {
  let richiesta = supabase.from('personale_documenti').select(CAMPI)
  if (personaleId) richiesta = richiesta.eq('personale_id', personaleId)
  const { data, error } = await richiesta.limit(5000)
  if (error) throw new Error(error.message)
  return data as DocumentoCompleto[]
}

export async function caricaDocumento(id: string): Promise<DocumentoCompleto | null> {
  const { data, error } = await supabase.from('personale_documenti').select(CAMPI).eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data as DocumentoCompleto | null
}

/** Il più recente prima: per data di conseguimento, poi per data di inserimento. */
function piuRecentePrima(a: DocumentoPersonale, b: DocumentoPersonale): number {
  if (a.data_conseguimento !== b.data_conseguimento) {
    if (!a.data_conseguimento) return 1
    if (!b.data_conseguimento) return -1
    return a.data_conseguimento < b.data_conseguimento ? 1 : -1
  }
  return a.creato_il < b.creato_il ? 1 : -1
}

/** Chiave persona più tipo. I documenti da assegnare restano ciascuno per conto suo. */
function chiave(d: DocumentoPersonale): string {
  return `${d.personale_id ?? d.id}|${d.tipo}`
}

/** Per ogni persona e tipo l'ultimo documento, che è quello che vale; gli altri sono lo storico dei rinnovi. */
export function ultimiDocumenti<T extends DocumentoPersonale>(documenti: T[]): T[] {
  const ultimi = new Map<string, T>()
  for (const d of [...documenti].sort(piuRecentePrima)) if (!ultimi.has(chiave(d))) ultimi.set(chiave(d), d)
  return [...ultimi.values()]
}

/** I documenti dello stesso tipo e della stessa persona, dal più recente: per lo storico dei rinnovi. */
export function storicoDocumento<T extends DocumentoPersonale>(documenti: T[], d: DocumentoPersonale): T[] {
  if (!d.personale_id) return documenti.filter((x) => x.id === d.id)
  return documenti.filter((x) => x.personale_id === d.personale_id && x.tipo === d.tipo).sort(piuRecentePrima)
}

/** Preavviso del documento: il suo, altrimenti quello del tipo, altrimenti quello delle Impostazioni. */
export function preavvisoDocumento(d: DocumentoPersonale, tipo: TipoScadenza | undefined, predefinito: number): number {
  return d.giorni_preavviso ?? tipo?.giorni_preavviso ?? predefinito
}

/** Come una scadenza, più "non scade" per i documenti senza data di scadenza. */
export type SituazioneDocumento = Situazione | 'non_scade'

export function situazioneDocumento(d: DocumentoPersonale, preavviso: number, oggi = oggiInTesto()): SituazioneDocumento {
  if (!d.data_scadenza) return 'non_scade'
  if (d.data_scadenza < oggi) return 'scaduta'
  if (aggiungiGiorni(d.data_scadenza, -preavviso) <= oggi) return 'avviso'
  return 'prossima'
}

/** Scadenza proposta: data di conseguimento più la validità del tipo. Vuota se il tipo non scade. */
export function scadenzaProposta(conseguimento: string, validitaMesi: number | null): string {
  return conseguimento && validitaMesi ? aggiungiMesi(conseguimento, validitaMesi) : ''
}

/** "Stefano Gobbi", o "Da assegnare". */
export function personaDocumento(d: DocumentoCompleto): string {
  return d.persona ? nomeCognome(d.persona) : 'Da assegnare'
}

/** Gli enti già scritti in scadenze e documenti, per i suggerimenti del campo Ente. */
export async function caricaEnti(): Promise<string[]> {
  const [scadenze, documenti] = await Promise.all([
    supabase.from('scadenze').select('ente').not('ente', 'is', null).limit(5000),
    supabase.from('personale_documenti').select('ente').not('ente', 'is', null).limit(5000),
  ])
  const enti = new Set<string>()
  for (const r of [...(scadenze.data ?? []), ...(documenti.data ?? [])]) if (r.ente) enti.add(r.ente)
  return [...enti].sort((a, b) => a.localeCompare(b, 'it'))
}

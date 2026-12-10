import type { FileLetto } from './importClienti'
import { avviaLettura, caricaFoto, eliminaFoto, statoLettura, type StatoLettura } from './letturaRapportino'
import { supabase, type Riga } from './supabase'

// ---------------------------------------------------------------------------
// Bolle dei fornitori lette dalle foto con Claude (Edge Function leggi-bolla)
// I campi seguono lo schema di supabase/functions/leggi-bolla/prompt.ts: se cambia uno, si cambia anche l'altro.
// Dopo la verifica la bolla si carica come una bolla del foglio Carichi (importCarichi.ts): stesse regole, stessa coda
// Da abbinare. La bolla è la sola fonte delle quantità; i costi arrivano dalla fattura.
// ---------------------------------------------------------------------------

export type BollaFoto = Riga<'bolle_foto'>

/** La partita IVA di Idroservice (come in leggi-bolla/prompt.ts): sulle bolle non è mai quella del fornitore. */
export const PARTITA_IVA_IDROSERVICE = '02891490423'

export interface RigaLetta {
  codice: string
  descrizione: string
  unita: string
  quantita: number | null
  quantita_stampata: number | null
}

export interface ScrittaCantiere {
  testo: string
  dove: string
}

/** I campi letti dalle foto, come li restituisce la Edge Function. */
export interface DatiBolla {
  fornitore: string
  fornitore_in_elenco: string
  partita_iva: string
  numero: string
  data: string
  data_scritta: string
  destinazione: string
  riferimento: string
  /** Scritte che possono indicare un cantiere o un intervento, con il punto della bolla dove sono. Null nelle letture di prima. */
  riferimenti_cantiere: ScrittaCantiere[] | null
  righe: RigaLetta[]
  saltate: string[]
  dubbi: { campo: string; testo: string }[]
}

export interface LetturaBolla {
  versione: number
  modello: string
  richiesto: string
  letto_il: string
  secondi: number
  token_ingresso: number
  token_uscita: number
  costo_usd: number
  foto: number
  dati: DatiBolla
}

/** Lettura salvata nella bolla, se c'è e ha la forma attesa. */
export function letturaBollaDi(valore: unknown): LetturaBolla | null {
  if (!valore || typeof valore !== 'object') return null
  const l = valore as Partial<LetturaBolla>
  if (l.versione !== 1 || !l.dati || typeof l.dati !== 'object') return null
  const d = l.dati as Partial<DatiBolla>
  const testo = (v: unknown) => (typeof v === 'string' ? v : '')
  const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const elenco = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
  return {
    ...(l as LetturaBolla),
    dati: {
      fornitore: testo(d.fornitore),
      fornitore_in_elenco: testo(d.fornitore_in_elenco),
      partita_iva: testo(d.partita_iva).replace(/\D/g, '') === PARTITA_IVA_IDROSERVICE ? '' : testo(d.partita_iva),
      numero: testo(d.numero),
      data: testo(d.data),
      data_scritta: testo(d.data_scritta),
      destinazione: testo(d.destinazione),
      riferimento: testo(d.riferimento),
      riferimenti_cantiere: Array.isArray(d.riferimenti_cantiere)
        ? elenco<Partial<ScrittaCantiere>>(d.riferimenti_cantiere)
            .map((x) => ({ testo: testo(x?.testo).trim(), dove: testo(x?.dove).trim() }))
            .filter((x) => x.testo)
        : null,
      righe: elenco<RigaLetta>(d.righe).map((r) => ({
        codice: testo(r?.codice),
        descrizione: testo(r?.descrizione),
        unita: testo(r?.unita),
        quantita: numero(r?.quantita),
        quantita_stampata: numero(r?.quantita_stampata),
      })),
      saltate: elenco<unknown>(d.saltate).filter((x): x is string => typeof x === 'string'),
      dubbi: elenco<DatiBolla['dubbi'][number]>(d.dubbi).filter((x) => x && typeof x.testo === 'string'),
    },
  }
}

/**
 * Le scritte della bolla che possono indicare il cantiere: quelle trovate da Claude, più il luogo di consegna se non c'è già
 * (Claude lo lascia vuoto quando è la sede di Idroservice). Il riferimento d'ordine conta solo nelle letture di prima, che
 * non avevano l'elenco: nelle nuove Claude lo mette nell'elenco solo se nomina un cantiere, non se è un numero d'ordine.
 */
export function scritteCantiere(dati: DatiBolla): ScrittaCantiere[] {
  const scritte = [...(dati.riferimenti_cantiere ?? [])]
  const normale = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim()
  const presente = (t: string) => scritte.some((s) => normale(s.testo).includes(normale(t)) || normale(t).includes(normale(s.testo)))
  if (dati.destinazione.trim() && !presente(dati.destinazione)) scritte.push({ testo: dati.destinazione.trim(), dove: 'luogo di consegna' })
  if (dati.riferimenti_cantiere === null && dati.riferimento.trim() && !presente(dati.riferimento)) {
    scritte.push({ testo: dati.riferimento.trim(), dove: 'riferimento' })
  }
  return scritte
}

export function statoLetturaBolla(b: Pick<BollaFoto, 'lettura_stato' | 'lettura_iniziata_il' | 'lettura_ia'>): StatoLettura {
  return statoLettura(b)
}

export const avviaLetturaBolla = (id: string, modello?: string) => avviaLettura(id, modello, 'leggi-bolla')

/** Crea la bolla da verificare con le foto e avvia la lettura. Se il caricamento non riesce non lascia niente a metà. */
export async function creaBollaDaFoto(foto: Blob[]): Promise<string> {
  const { data, error } = await supabase.from('bolle_foto').insert({}).select('id').single()
  if (error) throw new Error(`Impossibile creare la bolla: ${error.message}`)
  try {
    const percorsi = await caricaFoto(data.id, foto, 1, 'bolle')
    const { error: erroreFoto } = await supabase.from('bolle_foto').update({ foto: percorsi }).eq('id', data.id)
    if (erroreFoto) {
      await eliminaFoto(percorsi, 'bolle')
      throw new Error(erroreFoto.message)
    }
    return data.id
  } catch (e) {
    await supabase.from('bolle_foto').delete().eq('id', data.id)
    throw e
  }
}

/** Le bolle da verificare, dalla prima caricata. */
export async function caricaBolleDaVerificare(): Promise<BollaFoto[]> {
  const { data, error } = await supabase.from('bolle_foto').select('*').eq('stato', 'da_verificare').order('creato_il')
  if (error) throw new Error(error.message)
  return data
}

export async function contaBolleDaVerificare(): Promise<number> {
  const { count, error } = await supabase
    .from('bolle_foto')
    .select('id', { count: 'exact', head: true })
    .eq('stato', 'da_verificare')
  if (error) throw new Error(error.message)
  return count ?? 0
}

export async function caricaBollaFoto(id: string): Promise<BollaFoto | null> {
  const { data, error } = await supabase.from('bolle_foto').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data
}

/** Scarta una bolla da verificare: la toglie con le sue foto. */
export async function scartaBollaFoto(bolla: Pick<BollaFoto, 'id' | 'foto'>): Promise<void> {
  const { error } = await supabase.from('bolle_foto').delete().eq('id', bolla.id).eq('stato', 'da_verificare')
  if (error) throw new Error(error.message)
  await eliminaFoto(bolla.foto, 'bolle')
}

/** La bolla registrata con questo fornitore, numero e data, se c'è già. */
export async function bollaRegistrata(fornitoreId: string, numero: string, data: string): Promise<{ id: string } | null> {
  const { data: trovata, error } = await supabase
    .from('bolle')
    .select('id, numero')
    .eq('fornitore_id', fornitoreId)
    .eq('data', data)
    .eq('numero', numero.trim().replace(/\s+/g, ' '))
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return trovata
}

/** Segna la bolla da foto come caricata, legata alla bolla registrata. */
export async function segnaCaricata(id: string, bollaId: string): Promise<void> {
  const { error } = await supabase
    .from('bolle_foto')
    .update({ stato: 'caricata', bolla_id: bollaId, caricata_il: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

// ---------------------------------------------------------------------------
// Dalla bolla verificata al foglio Carichi
// ---------------------------------------------------------------------------

/** Una riga della bolla come la vede e la corregge l'ufficio. */
export interface RigaBolla {
  chiave: string
  codice: string
  descrizione: string
  unita: string
  quantita: string
  /** Quantità stampata, se Claude l'ha vista corretta a penna. */
  stampata: number | null
  /** Posizione nella lettura (da 1), per i dubbi di Claude su quella riga; null per le righe aggiunte a mano. */
  letta: number | null
}

export interface TestataBolla {
  fornitore: string
  numero: string
  data: string
}

export const INTESTAZIONI_FOGLIO = ['Fornitore', 'Bolla n.', 'Data bolla', 'Codice fornitore', 'Descrizione', 'Unità di misura', 'Quantità']

/**
 * La bolla verificata come un foglio Carichi di una sola bolla, da passare a preparaCarichi: così valgono le stesse regole
 * del caricamento da file (riconoscimento dal codice fornitore, coda Da abbinare, resi e quantità zero saltati).
 * La destinazione la sceglie l'ufficio e si passa a eseguiCarichi.
 */
export function foglioDaBolla(testata: TestataBolla, righe: RigaBolla[]): FileLetto {
  return {
    nome: `Bolla ${testata.numero} da foto`,
    righe: [
      INTESTAZIONI_FOGLIO,
      ...righe.map((r) => [testata.fornitore, testata.numero, testata.data, r.codice, r.descrizione, r.unita, r.quantita]),
    ],
  }
}

/** Righe da mostrare: le righe lette, con la quantità scritta come la scrive l'ufficio. */
export function righeDaLettura(dati: DatiBolla): RigaBolla[] {
  return dati.righe.map((r, i) => ({
    chiave: `l${i + 1}`,
    codice: r.codice.trim(),
    descrizione: r.descrizione.trim(),
    unita: r.unita.trim(),
    quantita: r.quantita === null ? '' : String(r.quantita).replace('.', ','),
    stampata: r.quantita_stampata,
    letta: i + 1,
  }))
}

/** Il numero di riga di un dubbio ("righe.3" diventa 3), o null se il dubbio riguarda un altro campo. */
export function rigaDelDubbio(campo: string): number | null {
  const m = /^righe\.(\d+)/.exec(campo.trim())
  return m ? Number(m[1]) : null
}

export const ETICHETTE_CAMPI_BOLLA: Record<string, string> = {
  fornitore: 'Fornitore',
  numero: 'Numero',
  data: 'Data',
  destinazione: 'Consegnata in',
  riferimento: 'Riferimento',
}

/** Punti da controllare: dubbi di Claude, quantità corrette a penna, righe senza quantità, data o numero mancanti. */
export function puntiDaControllareBolla(lettura: LetturaBolla): number {
  const d = lettura.dati
  let punti = d.dubbi.length
  punti += d.righe.filter((r, i) => r.quantita === null || (r.quantita_stampata !== null && !d.dubbi.some((x) => rigaDelDubbio(x.campo) === i + 1))).length
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) punti++
  if (!d.numero.trim()) punti++
  return punti
}

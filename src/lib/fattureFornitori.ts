import { aBlocchi, normalizzaPartitaIva } from './clienti'
import { chiaveNumeroDdt, type DdtXml, type SoggettoFattura } from './fatturaElettronica'
import { chiaveFornitore, trovaFornitore, type Fornitore } from './fornitori'
import { supabase } from './supabase'

// Quello che la fattura elettronica di un fornitore chiede al database: il fornitore dalla partita IVA, le bolle già
// caricate per i DDT della fattura, le righe già in Da abbinare da un caricamento precedente.

export interface FornitoreDellaFattura<T extends Pick<Fornitore, 'id' | 'denominazione' | 'partita_iva'>> {
  fornitore: T | null
  come: 'partita-iva' | 'nome' | null
  /** Trovato dal nome e senza partita IVA nella scheda: la si salva caricando la fattura. */
  salvaPartitaIva: boolean
  /** Fornitore con lo stesso nome ma un'altra partita IVA nella scheda: non si usa. */
  conflitto: T | null
}

/** Il fornitore dell'elenco con la partita IVA della fattura; se nessuno ce l'ha, quello con lo stesso nome. */
export function fornitoreDellaFattura<T extends Pick<Fornitore, 'id' | 'denominazione' | 'partita_iva'>>(
  fornitori: T[],
  soggetto: SoggettoFattura,
): FornitoreDellaFattura<T> {
  const partitaIva = normalizzaPartitaIva(soggetto.partitaIva)
  if (partitaIva) {
    const perPartitaIva = fornitori.find((f) => normalizzaPartitaIva(f.partita_iva) === partitaIva)
    if (perPartitaIva) return { fornitore: perPartitaIva, come: 'partita-iva', salvaPartitaIva: false, conflitto: null }
  }
  const perNome = soggetto.denominazione ? trovaFornitore(fornitori, soggetto.denominazione) : undefined
  if (perNome && perNome.partita_iva && partitaIva && normalizzaPartitaIva(perNome.partita_iva) !== partitaIva)
    return { fornitore: null, come: null, salvaPartitaIva: false, conflitto: perNome }
  if (perNome) return { fornitore: perNome, come: 'nome', salvaPartitaIva: !perNome.partita_iva && !!partitaIva, conflitto: null }
  return { fornitore: null, come: null, salvaPartitaIva: false, conflitto: null }
}

/**
 * Il fornitore dell'elenco che probabilmente è quello della fattura, da proporre senza collegarlo: un nome che è l'inizio
 * dell'altro ("Pesaresi" e "PESARESI RENATO S.R.L.", "Unicom" e "Un.I.Co.M. S.p.A. a socio unico"). Solo se è uno.
 */
export function fornitoreSimile<T extends Pick<Fornitore, 'denominazione'>>(fornitori: T[], denominazione: string): T | null {
  const chiave = chiaveFornitore(denominazione)
  if (chiave.length < 4) return null
  const simili = fornitori.filter((f) => {
    const altra = chiaveFornitore(f.denominazione)
    return altra.length >= 4 && (chiave.startsWith(altra) || altra.startsWith(chiave))
  })
  return simili.length === 1 ? simili[0] : null
}

/** Aggiunge all'elenco il fornitore della fattura, con il nome e la partita IVA scritti lì. */
export async function aggiungiFornitore(soggetto: SoggettoFattura): Promise<void> {
  const { error } = await supabase
    .from('fornitori')
    .insert({ denominazione: soggetto.denominazione, partita_iva: normalizzaPartitaIva(soggetto.partitaIva) })
  if (error)
    throw new Error(
      error.code === '23505' ? `c'è già un fornitore che si chiama "${soggetto.denominazione}": collegalo a quello.` : error.message,
    )
}

/** Scrive la partita IVA della fattura nella scheda di un fornitore che non ce l'ha. */
export async function salvaPartitaIva(fornitoreId: string, partitaIva: string | null): Promise<boolean> {
  const valore = normalizzaPartitaIva(partitaIva)
  if (!valore) return false
  const { data, error } = await supabase
    .from('fornitori')
    .update({ partita_iva: valore })
    .eq('id', fornitoreId)
    .is('partita_iva', null)
    .select('id')
  if (error) throw new Error(error.message)
  return data.length > 0
}

export interface BollaDelFornitore {
  id: string
  numero: string
  data: string
  destinazione: string
  lavoro: { codice: string | null; titolo: string } | null
}

function spostaGiorni(data: string, giorni: number): string {
  const d = new Date(`${data}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + giorni)
  return d.toISOString().slice(0, 10)
}

/** Le bolle di un fornitore registrate nei giorni dei DDT della fattura (con un margine di due settimane). */
export async function bolleDelFornitore(fornitoreId: string, date: string[]): Promise<BollaDelFornitore[]> {
  if (date.length === 0) return []
  const ordinate = [...date].sort()
  const { data, error } = await supabase
    .from('bolle')
    .select('id, numero, data, destinazione, lavoro:lavori(codice, titolo)')
    .eq('fornitore_id', fornitoreId)
    .gte('data', spostaGiorni(ordinate[0], -15))
    .lte('data', spostaGiorni(ordinate[ordinate.length - 1], 15))
  if (error) throw new Error(error.message)
  return data
}

/** La bolla del DDT: stesso numero, o stesse ultime cifre e stessa data. `dataDiversa` se il numero coincide ma la data no. */
export function bollaDelDdt(ddt: DdtXml, bolle: BollaDelFornitore[]): { bolla: BollaDelFornitore | null; dataDiversa: boolean } {
  const chiave = chiaveNumeroDdt(ddt.numero)
  const stessoNumero = bolle.filter((b) => chiaveNumeroDdt(b.numero).intera === chiave.intera)
  const esatta = stessoNumero.find((b) => !ddt.data || b.data === ddt.data)
  if (esatta) return { bolla: esatta, dataDiversa: false }
  const perCifre = chiave.cifre ? bolle.find((b) => b.data === ddt.data && chiaveNumeroDdt(b.numero).cifre === chiave.cifre) : undefined
  if (perCifre) return { bolla: perCifre, dataDiversa: false }
  if (stessoNumero.length > 0) return { bolla: stessoNumero[0], dataDiversa: true }
  return { bolla: null, dataDiversa: false }
}

/** Documenti (per esempio "EDIF 956010") che hanno già righe in Da abbinare: la fattura è già stata caricata. */
export async function documentiGiaInCoda(documenti: string[]): Promise<Set<string>> {
  const trovati = new Set<string>()
  for (const blocco of aBlocchi([...new Set(documenti)], 100)) {
    const { data, error } = await supabase.from('righe_da_abbinare').select('documento').eq('origine', 'fattura').in('documento', blocco)
    if (error) throw new Error(error.message)
    for (const r of data) trovati.add(r.documento)
  }
  return trovati
}

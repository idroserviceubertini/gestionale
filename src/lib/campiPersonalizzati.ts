import type { Json } from './database.types'
import { supabase, type Riga } from './supabase'

export type CampoPersonalizzato = Riga<'campi_personalizzati'>
export type Entita = 'lavori' | 'clienti'

// Stessi tipi del controllo "check" sulla colonna campi_personalizzati.tipo.
export const TIPI_CAMPO = [
  { valore: 'testo', etichetta: 'Testo' },
  { valore: 'numero', etichetta: 'Numero' },
  { valore: 'data', etichetta: 'Data' },
  { valore: 'si_no', etichetta: 'Sì o no' },
  { valore: 'scelta', etichetta: 'Scelta da un elenco' },
] as const

export function etichettaTipoCampo(valore: string): string {
  return TIPI_CAMPO.find((t) => t.valore === valore)?.etichetta ?? valore
}

/** Campi di una scheda, attivi e non, nell'ordine scelto dall'ufficio. */
export async function caricaCampi(entita?: Entita): Promise<CampoPersonalizzato[]> {
  let richiesta = supabase.from('campi_personalizzati').select('*')
  if (entita) richiesta = richiesta.eq('entita', entita)
  const { data, error } = await richiesta.order('ordine').order('etichetta')
  if (error) throw new Error(error.message)
  return data
}

/** "Codice cantiere Edil 2" diventa "codice_cantiere_edil_2"; se la chiave c'è già aggiunge un numero. */
export function chiaveDaEtichetta(etichetta: string, esistenti: string[]): string {
  const base =
    etichetta
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/^(\d)/, 'campo_$1') || 'campo'
  let chiave = base
  for (let n = 2; esistenti.includes(chiave); n++) chiave = `${base}_${n}`
  return chiave
}

/** Un elenco scritto con le virgole o una voce per riga diventa l'elenco delle scelte. */
export function leggiOpzioni(testo: string): string[] {
  return [...new Set(testo.split(/[\n,;]/).map((o) => o.trim()).filter(Boolean))]
}

/** Valori dei campi come testo, per i moduli: i sì o no diventano "si", "no" o "". */
export type ValoriTesto = Record<string, string>

function oggetto(valori: Json): Record<string, Json | undefined> {
  return valori && typeof valori === 'object' && !Array.isArray(valori) ? valori : {}
}

export function valoriInTesto(campi: CampoPersonalizzato[], valori: Json): ValoriTesto {
  const o = oggetto(valori)
  const testo: ValoriTesto = {}
  for (const campo of campi) {
    const v = o[campo.chiave]
    if (v === undefined || v === null) testo[campo.chiave] = ''
    else if (typeof v === 'boolean') testo[campo.chiave] = v ? 'si' : 'no'
    else if (typeof v === 'number') testo[campo.chiave] = String(v).replace('.', ',')
    else testo[campo.chiave] = String(v)
  }
  return testo
}

/**
 * Dal modulo ai valori da salvare. Le chiavi dei campi non mostrati (disattivati) restano come sono.
 * Restituisce gli errori da mostrare se un numero o una data non si leggono.
 */
export function testoInValori(
  campi: CampoPersonalizzato[],
  testo: ValoriTesto,
  precedenti: Json,
): { valori: Record<string, Json | undefined>; errori: string[] } {
  const valori: Record<string, Json | undefined> = { ...oggetto(precedenti) }
  const errori: string[] = []
  for (const campo of campi) {
    const t = (testo[campo.chiave] ?? '').trim()
    if (!t) {
      delete valori[campo.chiave]
      continue
    }
    if (campo.tipo === 'numero') {
      const n = Number(t.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'))
      if (Number.isFinite(n)) valori[campo.chiave] = n
      else errori.push(`${campo.etichetta}: scrivi solo un numero, per esempio 12,5.`)
    } else if (campo.tipo === 'data') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) valori[campo.chiave] = t
      else errori.push(`${campo.etichetta}: data non valida.`)
    } else if (campo.tipo === 'si_no') {
      valori[campo.chiave] = t === 'si'
    } else {
      valori[campo.chiave] = t
    }
  }
  return { valori, errori }
}

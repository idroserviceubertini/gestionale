// Bolle consegnate in cantiere collegate dal rapportino (fase 3, blocco 3, parte 2). Il tecnico scrive sul rapportino
// "vedi bolla 5092" con le quantità usate; l'ufficio collega la riga alla bolla caricata e salva_rapportino fa uscire
// quelle quantità dal magazzino verso il lavoro. Colonne rapportini_materiali.bolla_id e bolla_scritta (migrazione
// bolle_dal_rapportino).

import { supabase } from './supabase'

/** Bolla come serve per sceglierla: numero, data, fornitore e cantiere di consegna (null = magazzino). */
export interface BollaBreve {
  id: string
  numero: string
  data: string
  fornitore: string
  lavoroId: string | null
}

export interface RigaBolla {
  id: string
  articoloId: string | null
  /** Nome dell'articolo del magazzino, se la riga è abbinata; descrizione è quella del fornitore. */
  articolo: string | null
  descrizione: string
  quantita: number
}

/** Righe di materiale di altri rapportini che citano una bolla: servono per sapere quanto ne resta. */
export interface UsoBolla {
  bollaId: string
  articoloId: string | null
  quantita: number
  rapportinoId: string
  rapportinoNumero: number
  data: string | null
}

const GIORNI_BOLLE = 365

/** Bolle dell'ultimo anno, dalla più recente: poche centinaia di righe brevi, si cercano nella pagina. */
export async function caricaBolleRecenti(): Promise<BollaBreve[]> {
  const dal = new Date(Date.now() - GIORNI_BOLLE * 86_400_000).toISOString().slice(0, 10)
  const { data, error } = await supabase
    .from('bolle')
    .select('id, numero, data, lavoro_id, fornitore:fornitori(denominazione)')
    .gte('data', dal)
    .order('data', { ascending: false })
    .limit(3000)
  if (error) throw new Error(error.message)
  return data.map((b) => ({ id: b.id, numero: b.numero, data: b.data, fornitore: b.fornitore?.denominazione ?? '', lavoroId: b.lavoro_id }))
}

/** Righe delle bolle indicate, per i controlli e per riempire il rapportino. */
export async function caricaRigheBolle(ids: string[]): Promise<Map<string, RigaBolla[]>> {
  const mappa = new Map<string, RigaBolla[]>()
  if (ids.length === 0) return mappa
  const { data, error } = await supabase
    .from('bolle_righe')
    .select('id, bolla_id, articolo_id, descrizione, quantita, articolo:articoli(descrizione)')
    .in('bolla_id', ids)
    .order('creato_il')
    .order('id')
  if (error) throw new Error(error.message)
  for (const r of data) {
    const elenco = mappa.get(r.bolla_id) ?? []
    elenco.push({ id: r.id, articoloId: r.articolo_id, articolo: r.articolo?.descrizione ?? null, descrizione: r.descrizione, quantita: r.quantita })
    mappa.set(r.bolla_id, elenco)
  }
  return mappa
}

/** Quanto delle bolle indicate è già sugli altri rapportini (non quelli ancora da verificare). */
export async function caricaUsoBolle(ids: string[], escludiRapportino: string | null): Promise<UsoBolla[]> {
  if (ids.length === 0) return []
  let q = supabase
    .from('rapportini_materiali')
    .select('bolla_id, articolo_id, quantita, rapportino:rapportini!inner(id, numero, data, stato)')
    .in('bolla_id', ids)
    .neq('rapportino.stato', 'da_verificare')
  if (escludiRapportino) q = q.neq('rapportino_id', escludiRapportino)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data.map((m) => ({
    bollaId: m.bolla_id ?? '',
    articoloId: m.articolo_id,
    quantita: m.quantita,
    rapportinoId: m.rapportino.id,
    rapportinoNumero: m.rapportino.numero,
    data: m.rapportino.data,
  }))
}

/** Bolle consegnate in un cantiere, con le righe dei rapportini che le citano. Per la scheda del lavoro. */
export interface BollaDelLavoro extends BollaBreve {
  righe: RigaBolla[]
  usi: UsoBolla[]
}

export async function caricaBolleDelLavoro(lavoroId: string): Promise<BollaDelLavoro[]> {
  const { data, error } = await supabase
    .from('bolle')
    .select('id, numero, data, lavoro_id, fornitore:fornitori(denominazione)')
    .eq('lavoro_id', lavoroId)
    .order('data', { ascending: false })
  if (error) throw new Error(error.message)
  const ids = data.map((b) => b.id)
  const [righe, usi] = await Promise.all([caricaRigheBolle(ids), caricaUsoBolle(ids, null)])
  return data.map((b) => ({
    id: b.id,
    numero: b.numero,
    data: b.data,
    fornitore: b.fornitore?.denominazione ?? '',
    lavoroId: b.lavoro_id,
    righe: righe.get(b.id) ?? [],
    usi: usi.filter((u) => u.bollaId === b.id),
  }))
}

/** Righe dei rapportini di un lavoro con una bolla scritta ma non ancora collegata. */
export interface BollaDaCollegare {
  rapportinoId: string
  rapportinoNumero: number
  data: string | null
  scritta: string
  righe: number
}

export async function caricaBolleScritteDaCollegare(lavoroId: string): Promise<BollaDaCollegare[]> {
  const { data, error } = await supabase
    .from('rapportini_materiali')
    .select('bolla_scritta, rapportino:rapportini!inner(id, numero, data, stato, lavoro_id)')
    .eq('rapportino.lavoro_id', lavoroId)
    .neq('rapportino.stato', 'da_verificare')
    .is('bolla_id', null)
    .not('bolla_scritta', 'is', null)
  if (error) throw new Error(error.message)
  const gruppi = new Map<string, BollaDaCollegare>()
  for (const m of data) {
    const scritta = m.bolla_scritta ?? ''
    const chiave = `${m.rapportino.id}|${scritta.toLowerCase()}`
    const g = gruppi.get(chiave)
    if (g) g.righe += 1
    else gruppi.set(chiave, { rapportinoId: m.rapportino.id, rapportinoNumero: m.rapportino.numero, data: m.rapportino.data, scritta, righe: 1 })
  }
  return [...gruppi.values()].sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))
}

// ---------------------------------------------------------------------------
// "Vedi bolla" sul rapportino
// ---------------------------------------------------------------------------

/** Scritto al posto del numero quando il tecnico ha scritto "vedi bolla" senza numero. */
export const SENZA_NUMERO = 'senza numero'

const BOLLA_SCRITTA =
  /(?:\b(?:vedi|vd|v|come\s+da|da|con)\b\.?\s*)?\b(?:bolla|bolle|ddt|d\.d\.t\.?)\b\.?\s*(?:n°|nº|#|(?:nr|num|numero|n)\b\.?)?\s*([a-z0-9][a-z0-9./-]*[a-z0-9]|[0-9])?/i

/**
 * Cerca "vedi bolla 5092", "v. bolla n. 5092", "DDT 5092" nella descrizione di un materiale. Restituisce il numero
 * scritto (o SENZA_NUMERO) e il resto della descrizione senza il riferimento; null se la bolla non è citata.
 */
export function bollaNelTesto(testo: string): { numero: string; resto: string } | null {
  const trovata = BOLLA_SCRITTA.exec(testo)
  if (!trovata) return null
  const numero = trovata[1] && /\d/.test(trovata[1]) ? trovata[1] : ''
  const tolto = numero ? trovata[0] : trovata[0].slice(0, trovata[0].length - (trovata[1]?.length ?? 0))
  const resto = (testo.slice(0, trovata.index) + ' ' + testo.slice(trovata.index + tolto.length))
    .replace(/[()[\]]/g, ' ')
    .replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, '')
    .replace(/\s+/g, ' ')
  return { numero: numero || SENZA_NUMERO, resto }
}

/** Le cifre di un numero di bolla, senza zeri davanti: "5.092 MAG.001" diventa "5092001", "BL/VEN/0005812" "5812". */
function cifre(numero: string): string {
  return numero.replace(/\D/g, '').replace(/^0+/, '')
}

/** Pezzi di cifre di un numero di bolla: "5.092 MAG.001" dà 5092 e 1; "01/2.661" dà 1, 2661 e 12661. */
function pezzi(numero: string): string[] {
  const gruppi = numero
    .split(/[^0-9.]+/)
    .map((g) => cifre(g))
    .filter(Boolean)
  return [...new Set([...gruppi, cifre(numero)])]
}

/**
 * Bolle che corrispondono al numero scritto sul rapportino: prima quelle con lo stesso numero, poi quelle che lo
 * contengono. Servono almeno 3 cifre. A parità, prima quelle consegnate nel cantiere del rapportino.
 */
export function bolleCorrispondenti(scritta: string, bolle: BollaBreve[], lavoroId: string | null): BollaBreve[] {
  const c = cifre(scritta)
  if (c.length < 3) return []
  const punteggio = (b: BollaBreve) => {
    const p = pezzi(b.numero)
    const base = p.includes(c) ? 2 : cifre(b.numero).includes(c) ? 1 : 0
    return base === 0 ? 0 : base * 2 + (lavoroId && b.lavoroId === lavoroId ? 1 : 0)
  }
  return bolle
    .map((b) => ({ b, p: punteggio(b) }))
    .filter((x) => x.p > 0)
    .sort((x, y) => y.p - x.p || y.b.data.localeCompare(x.b.data))
    .map((x) => x.b)
}

/** La bolla da collegare da sola: una sola con lo stesso numero, oppure una sola che lo contiene. */
export function bollaSicura(scritta: string, bolle: BollaBreve[], lavoroId: string | null): BollaBreve | null {
  const c = cifre(scritta)
  if (c.length < 3) return null
  const uguali = bolle.filter((b) => pezzi(b.numero).includes(c))
  if (uguali.length === 1) return uguali[0]
  if (uguali.length > 1) {
    const qui = uguali.filter((b) => lavoroId && b.lavoroId === lavoroId)
    return qui.length === 1 ? qui[0] : null
  }
  const simili = bolle.filter((b) => cifre(b.numero).includes(c))
  return simili.length === 1 ? simili[0] : null
}

/** Ricerca libera tra le bolle: numero (anche solo le cifre) o fornitore. */
export function cercaBolle(testo: string, bolle: BollaBreve[]): BollaBreve[] {
  const t = testo.trim().toLowerCase()
  if (!t) return []
  const c = cifre(t)
  return bolle.filter(
    (b) => b.numero.toLowerCase().includes(t) || b.fornitore.toLowerCase().includes(t) || (c.length >= 2 && cifre(b.numero).includes(c)),
  )
}

export function testoBolla(b: Pick<BollaBreve, 'numero' | 'fornitore'>): string {
  return `${b.numero}${b.fornitore ? ` di ${b.fornitore}` : ''}`
}

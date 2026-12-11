// Schermata del terminale di magazzino (Zebra TC22): uscite e rientri di materiale per lavoro o con un nome da assegnare.
// Il ruolo magazzino legge persone, articoli e attrezzature attive; i lavori con il nome del cliente arrivano dalla
// funzione lavori_terminale e la registrazione passa da registra_uscite_rientri (migrazione terminale_uscite_rientri).

import { supabase } from './supabase'

export type TipoOperazione = 'uscita' | 'rientro'

export interface PersonaTerminale {
  id: string
  nome: string
  cognome: string | null
}

export interface LavoroTerminale {
  id: string
  codice: string | null
  tipo: string
  titolo: string
  cliente: string
  indirizzo: string | null
  comune: string | null
  nomi: string[]
}

export interface ArticoloLetto {
  id: string
  codice: string
  descrizione: string
  unita: string
}

export interface RigaLetta extends ArticoloLetto {
  quantita: number
}

/** Dove vanno le letture: un lavoro scelto dall'elenco o il nome scritto dal tecnico, che l'ufficio assegnerà. */
export type Destinazione = { lavoro: LavoroTerminale } | { nome: string }

export interface Bozza {
  operazioneId: string
  persona: PersonaTerminale | null
  tipo: TipoOperazione | null
  destinazione: Destinazione | null
  righe: RigaLetta[]
}

export type EsitoLettura =
  | { tipo: 'articolo'; articolo: ArticoloLetto }
  | { tipo: 'scelta'; articoli: ArticoloLetto[] }
  | { tipo: 'attrezzatura'; codice: string; descrizione: string }
  | { tipo: 'lavorazione'; codice: string; descrizione: string }
  | { tipo: 'sconosciuto'; codice: string }

export const ETICHETTE_TIPO: Record<TipoOperazione, string> = { uscita: 'Uscita', rientro: 'Rientro' }

export function nomePersona(p: PersonaTerminale): string {
  return [p.nome, p.cognome].filter(Boolean).join(' ')
}

/** "TESORI SERENA, Bagni (2026/001)" oppure il nome scritto. */
export function testoDestinazione(d: Destinazione): string {
  if ('nome' in d) return `${d.nome} (da assegnare)`
  const l = d.lavoro
  return `${l.cliente}, ${l.titolo}${l.codice ? ` (${l.codice})` : ''}`
}

const confronto = new Intl.Collator('it', { sensitivity: 'base' })

export async function caricaPersone(): Promise<PersonaTerminale[]> {
  const { data, error } = await supabase.from('personale').select('id, nome, cognome').eq('attivo', true).eq('interno', true)
  if (error) throw new Error(error.message)
  return data.sort((a, b) => confronto.compare(nomePersona(a), nomePersona(b)))
}

export async function caricaLavori(): Promise<LavoroTerminale[]> {
  const { data, error } = await supabase.rpc('lavori_terminale')
  if (error) throw new Error(error.message)
  return data.map((l) => ({
    id: l.id,
    codice: l.codice ?? null,
    tipo: l.tipo,
    titolo: l.titolo,
    cliente: l.cliente,
    indirizzo: l.indirizzo ?? null,
    comune: l.comune ?? null,
    nomi: l.nomi_rapportini ?? [],
  }))
}

/** Minuscolo, senza accenti e spazi doppi: per cercare "perché" scrivendo "perche". */
function semplifica(testo: string): string {
  return testo
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lavori che contengono tutte le parole cercate, in cliente, titolo, comune, indirizzo, codice o nomi dei rapportini. */
export function filtraLavori(lavori: LavoroTerminale[], ricerca: string): LavoroTerminale[] {
  const parole = semplifica(ricerca).split(' ').filter(Boolean)
  if (parole.length === 0) return lavori
  return lavori.filter((l) => {
    const testo = semplifica([l.cliente, l.titolo, l.comune, l.indirizzo, l.codice, ...l.nomi].filter(Boolean).join(' '))
    return parole.every((p) => testo.includes(p))
  })
}

/** Il codice letto dal lettore, senza spazi e caratteri di controllo ai lati. */
export function pulisciCodice(testo: string): string {
  return testo.replace(/[\u0000-\u001f\u007f]/g, '').trim()
}

/** Toglie i caratteri speciali di LIKE, così un codice con % o _ si cerca com'è scritto. */
function perLike(testo: string): string {
  return testo.replace(/[\\%_]/g, (c) => `\\${c}`)
}

const COLONNE_ARTICOLO = 'id, codice, descrizione, unita_misura, tipo'

type ArticoloDb = { id: string; codice: string; descrizione: string; unita_misura: string; tipo: string }

function articoloLetto(a: ArticoloDb): ArticoloLetto {
  return { id: a.id, codice: a.codice, descrizione: a.descrizione, unita: a.unita_misura }
}

/**
 * Cosa corrisponde a un codice letto: prima il codice dell'etichetta di un articolo (senza badare alle maiuscole), poi
 * un'attrezzatura, poi i codici con cui i fornitori chiamano gli articoli (anche il codice a barre del produttore, se è
 * stato salvato così), infine l'etichetta di un doppione unito a un altro articolo. Le lavorazioni non escono dal
 * magazzino.
 */
export async function cercaCodice(testo: string): Promise<EsitoLettura> {
  const codice = pulisciCodice(testo)
  const [articoli, attrezzature] = await Promise.all([
    supabase.from('articoli').select(COLONNE_ARTICOLO).eq('attivo', true).ilike('codice', perLike(codice)).limit(2),
    supabase.from('attrezzature').select('codice, descrizione').eq('attiva', true).ilike('codice', perLike(codice)).limit(1),
  ])
  if (articoli.error) throw new Error(articoli.error.message)
  if (attrezzature.error) throw new Error(attrezzature.error.message)
  const articolo = articoli.data[0]
  if (articolo) {
    if (articolo.tipo !== 'materiale') return { tipo: 'lavorazione', codice: articolo.codice, descrizione: articolo.descrizione }
    return { tipo: 'articolo', articolo: articoloLetto(articolo) }
  }
  const attrezzatura = attrezzature.data[0]
  if (attrezzatura) return { tipo: 'attrezzatura', codice: attrezzatura.codice, descrizione: attrezzatura.descrizione }

  const { data: codiciFornitore, error } = await supabase
    .from('articoli_codici_fornitore')
    .select('articolo:articoli!inner(id, codice, descrizione, unita_misura, tipo, attivo)')
    .ilike('codice', perLike(codice))
    .eq('articolo.attivo', true)
    .eq('articolo.tipo', 'materiale')
    .limit(10)
  if (error) throw new Error(error.message)
  const trovati = new Map<string, ArticoloLetto>()
  for (const c of codiciFornitore) if (c.articolo) trovati.set(c.articolo.id, articoloLetto(c.articolo))
  if (trovati.size === 1) return { tipo: 'articolo', articolo: [...trovati.values()][0] }
  if (trovati.size > 1) return { tipo: 'scelta', articoli: [...trovati.values()] }

  // L'etichetta di un doppione unito a un altro articolo: vale come l'articolo che è rimasto.
  const { data: uniti, error: erroreUniti } = await supabase
    .from('articoli_codici_uniti')
    .select('articolo:articoli!inner(id, codice, descrizione, unita_misura, tipo, attivo)')
    .ilike('codice', perLike(codice))
    .eq('articolo.attivo', true)
    .limit(1)
  if (erroreUniti) throw new Error(erroreUniti.message)
  const unito = uniti[0]?.articolo
  if (unito) {
    if (unito.tipo !== 'materiale') return { tipo: 'lavorazione', codice: unito.codice, descrizione: unito.descrizione }
    return { tipo: 'articolo', articolo: articoloLetto(unito) }
  }
  return { tipo: 'sconosciuto', codice }
}

const MASSIMO_RISULTATI = 30

/** Ricerca per nome quando l'etichetta manca: tutte le parole nella descrizione, o il codice che inizia così. */
export async function cercaArticoli(testo: string): Promise<ArticoloLetto[]> {
  const parole = testo.trim().split(/\s+/).filter(Boolean)
  if (parole.join('').length < 2) return []
  let perDescrizione = supabase
    .from('articoli')
    .select(COLONNE_ARTICOLO)
    .eq('attivo', true)
    .eq('tipo', 'materiale')
  for (const p of parole) perDescrizione = perDescrizione.ilike('descrizione', `%${perLike(p)}%`)
  const [descrizione, codice] = await Promise.all([
    perDescrizione.order('descrizione').limit(MASSIMO_RISULTATI),
    parole.length === 1
      ? supabase
          .from('articoli')
          .select(COLONNE_ARTICOLO)
          .eq('attivo', true)
          .eq('tipo', 'materiale')
          .ilike('codice', `${perLike(parole[0])}%`)
          .order('codice')
          .limit(10)
      : Promise.resolve({ data: [] as ArticoloDb[], error: null }),
  ])
  if (descrizione.error) throw new Error(descrizione.error.message)
  if (codice.error) throw new Error(codice.error.message)
  const visti = new Set<string>()
  const risultati: ArticoloLetto[] = []
  for (const a of [...codice.data, ...descrizione.data]) {
    if (visti.has(a.id)) continue
    visti.add(a.id)
    risultati.push(articoloLetto(a))
  }
  return risultati.slice(0, MASSIMO_RISULTATI)
}

/** Unità che si contano a pezzi: niente decimali. Metri, chili e litri invece li ammettono. */
export function unitaIntera(unita: string): boolean {
  return ['pz', 'conf', 'coppia', 'kit', 'rotolo', 'sacco', 'scatola', 'busta'].includes(unita.toLowerCase())
}

/** Aggiunge un articolo letto: se c'è già, la quantità sale di 1; altrimenti entra in cima con quantità 1. */
export function aggiungiLettura(righe: RigaLetta[], articolo: ArticoloLetto): RigaLetta[] {
  const esistente = righe.find((r) => r.id === articolo.id)
  if (esistente) {
    return [{ ...esistente, quantita: arrotonda(esistente.quantita + 1) }, ...righe.filter((r) => r.id !== articolo.id)]
  }
  return [{ ...articolo, quantita: 1 }, ...righe]
}

export function arrotonda(valore: number): number {
  return Math.round(valore * 1000) / 1000
}

export interface EsitoRegistrazione {
  righe: number
  giaRegistrata: boolean
}

/** Manda l'operazione al database. L'id dell'operazione lo sceglie il terminale: riprovare non registra due volte. */
export async function registraOperazione(bozza: Bozza): Promise<EsitoRegistrazione> {
  if (!bozza.persona || !bozza.tipo || !bozza.destinazione) throw new Error('Mancano persona, tipo o lavoro.')
  const d = bozza.destinazione
  const { data, error } = await supabase.rpc('registra_uscite_rientri', {
    p: {
      operazione_id: bozza.operazioneId,
      tipo: bozza.tipo,
      personale_id: bozza.persona.id,
      lavoro_id: 'lavoro' in d ? d.lavoro.id : null,
      da_assegnare: 'nome' in d ? d.nome : null,
      righe: bozza.righe.map((r) => ({ articolo_id: r.id, quantita: r.quantita })),
    },
  })
  if (error) throw new Error(error.message)
  const esito = (data ?? {}) as { righe?: number; gia_registrata?: boolean }
  return { righe: esito.righe ?? 0, giaRegistrata: esito.gia_registrata === true }
}

// ---------------------------------------------------------------------------
// Bozza salvata nel browser: se la pagina si ricarica a metà (cambio d'app, batteria), le letture non si perdono.
// ---------------------------------------------------------------------------

const CHIAVE_BOZZA = 'terminale-bozza'
const DURATA_BOZZA_MS = 12 * 60 * 60 * 1000

export function nuovaBozza(persona: PersonaTerminale | null = null): Bozza {
  return { operazioneId: crypto.randomUUID(), persona, tipo: null, destinazione: null, righe: [] }
}

export function salvaBozza(bozza: Bozza): void {
  try {
    if (!bozza.persona) localStorage.removeItem(CHIAVE_BOZZA)
    else localStorage.setItem(CHIAVE_BOZZA, JSON.stringify({ salvata: Date.now(), bozza }))
  } catch {
    // Spazio pieno o navigazione privata: si lavora senza salvataggio.
  }
}

export function leggiBozza(): Bozza | null {
  try {
    const testo = localStorage.getItem(CHIAVE_BOZZA)
    if (!testo) return null
    const { salvata, bozza } = JSON.parse(testo) as { salvata: number; bozza: Bozza }
    if (!bozza?.operazioneId || Date.now() - salvata > DURATA_BOZZA_MS) return null
    return { ...bozza, righe: Array.isArray(bozza.righe) ? bozza.righe : [] }
  } catch {
    return null
  }
}

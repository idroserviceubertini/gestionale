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

// Certificazioni e pratiche del lavoro. Le voci di "requisiti" sono le informazioni che devono esserci
// per poterle rilasciare: si segna solo se ci sono, non il loro valore.
export const CERTIFICAZIONI = [
  { valore: 'dichiarazione_conformita', etichetta: 'Dichiarazione di conformità' },
  { valore: 'libretto_impianto', etichetta: 'Libretto di impianto' },
  { valore: 'curmit', etichetta: 'Iscrizione al CURMIT' },
  { valore: 'f_gas', etichetta: 'F-gas' },
  { valore: 'estensione_garanzia', etichetta: 'Estensione della garanzia' },
] as const

interface Scelta {
  valore: string
  etichetta: string
}

/** Cosa si sceglie per ogni tipo: impianto della dichiarazione, generatore per il CURMIT, prodotto per la garanzia. */
export const VARIANTI: Record<string, { etichetta: string; valori: Scelta[] }> = {
  dichiarazione_conformita: {
    etichetta: 'Impianto',
    valori: [
      { valore: 'idrico', etichetta: 'Idrico' },
      { valore: 'elettrico', etichetta: 'Elettrico' },
      { valore: 'termico', etichetta: 'Termico' },
      { valore: 'condizionamento', etichetta: 'Condizionamento' },
      { valore: 'gas', etichetta: 'Gas' },
    ],
  },
  curmit: {
    etichetta: 'Generatore',
    valori: [
      { valore: 'caldaia', etichetta: 'Caldaia' },
      { valore: 'pompa_di_calore', etichetta: 'Pompa di calore' },
    ],
  },
  estensione_garanzia: {
    etichetta: 'Prodotto',
    valori: [
      { valore: 'caldaia', etichetta: 'Caldaia' },
      { valore: 'condizionatore', etichetta: 'Condizionatore' },
    ],
  },
}

interface Requisito {
  chiave: string
  etichetta: string
  /** Vale solo per questa variante, per esempio il PDR solo per le caldaie. */
  solo?: string
}

export const REQUISITI: Record<string, Requisito[]> = {
  dichiarazione_conformita: [
    { chiave: 'proprietario', etichetta: 'Verificato se il proprietario è diverso dal cliente' },
    { chiave: 'stabile', etichetta: 'Informazioni sullo stabile' },
    { chiave: 'piantine', etichetta: 'Piantine o disegno dello stabile' },
  ],
  f_gas: [{ chiave: 'foto_etichetta', etichetta: "Foto dell'etichetta con matricola e quantità di gas, mandata dal tecnico" }],
  curmit: [
    { chiave: 'matricola', etichetta: 'Matricola' },
    { chiave: 'modello', etichetta: 'Modello' },
    { chiave: 'pdr', etichetta: 'PDR', solo: 'caldaia' },
    { chiave: 'pod', etichetta: 'POD', solo: 'pompa_di_calore' },
  ],
}

/** Requisiti che valgono per questa pratica, tenendo conto della variante scelta. */
export function requisitiPratica(tipo: string, variante: string | null): Requisito[] {
  return (REQUISITI[tipo] ?? []).filter((r) => !r.solo || r.solo === variante)
}

export const etichettaVariante = (tipo: string, valore: string) =>
  VARIANTI[tipo]?.valori.find((v) => v.valore === valore)?.etichetta ?? valore

/** Stati che si scelgono a mano. La garanzia non si consegna: si carica sul portale. */
export function statiPratica(tipo: string): Scelta[] {
  if (tipo === 'estensione_garanzia') {
    return [
      { valore: 'da_fare', etichetta: 'Da caricare' },
      { valore: 'fatta', etichetta: 'Caricata sul portale' },
    ]
  }
  return [
    { valore: 'da_fare', etichetta: 'Da rilasciare' },
    { valore: 'fatta', etichetta: 'Rilasciata' },
    { valore: 'consegnata', etichetta: 'Consegnata' },
  ]
}

interface DatiPratica {
  tipo: string
  stato: string
  variante: string | null
  requisiti: unknown
}

function spuntato(requisiti: unknown, chiave: string): boolean {
  return Boolean(requisiti && typeof requisiti === 'object' && (requisiti as Record<string, unknown>)[chiave] === true)
}

/** Situazione della pratica come la mostra lo specchietto: testo, colore e cosa manca per rilasciarla. */
export function situazionePratica(p: DatiPratica): { testo: string; classe: string; mancanti: string[]; aperta: boolean } {
  const mancanti: string[] = []
  if (VARIANTI[p.tipo] && !p.variante) mancanti.push(`${VARIANTI[p.tipo].etichetta} da scegliere`)
  for (const r of requisitiPratica(p.tipo, p.variante)) if (!spuntato(p.requisiti, r.chiave)) mancanti.push(r.etichetta)
  const garanzia = p.tipo === 'estensione_garanzia'
  if (p.stato === 'consegnata') return { testo: 'Consegnata', classe: 'etichetta etichetta--ok', mancanti: [], aperta: false }
  if (p.stato === 'fatta') {
    return { testo: garanzia ? 'Caricata sul portale' : 'Rilasciata', classe: 'etichetta etichetta--ok', mancanti: [], aperta: false }
  }
  if (mancanti.length > 0) return { testo: 'Mancano dati', classe: 'etichetta etichetta--attesa', mancanti, aperta: true }
  return { testo: garanzia ? 'Da caricare sul portale' : 'Pronta da rilasciare', classe: 'etichetta etichetta--blu', mancanti, aperta: true }
}

export function requisitoSpuntato(requisiti: unknown, chiave: string): boolean {
  return spuntato(requisiti, chiave)
}

/** "Dichiarazione di conformità, impianto gas", "Iscrizione al CURMIT, caldaia". */
export function titoloPratica(tipo: string, variante: string | null): string {
  const base = etichetta(CERTIFICAZIONI, tipo)
  if (!variante) return base
  const v = etichettaVariante(tipo, variante).toLowerCase()
  return tipo === 'dichiarazione_conformita' ? `${base}, impianto ${v}` : `${base}, ${v}`
}

export const TIPI_DOCUMENTO = [
  { valore: 'cartella', etichetta: 'Cartella' },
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
  'cliente-archiviato': 'Cliente archiviato',
  'pratiche-aperte': 'Certificazioni e pratiche aperte',
  'pratiche-dati-mancanti': 'Pratiche con dati mancanti',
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
  cliente: { id: string; denominazione: string; archiviato: boolean } | null
  certificazioni: DatiPratica[]
}

const CAMPI_ELENCO = '*, cliente:clienti(id, denominazione, archiviato), certificazioni(tipo, stato, variante, requisiti)'

const PAGINA = 1000

/** Tutti i lavori con il cliente e le certificazioni, a pagine di 1000. */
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

/** Pratiche ancora aperte di un lavoro e quante hanno dati mancanti. */
export function riepilogoPratiche(pratiche: DatiPratica[]): { aperte: number; conMancanti: number } {
  const situazioni = pratiche.map(situazionePratica)
  return {
    aperte: situazioni.filter((s) => s.aperta).length,
    conMancanti: situazioni.filter((s) => s.aperta && s.mancanti.length > 0).length,
  }
}

/** Tutti i controlli di un lavoro dell'elenco, compresi quelli che guardano cliente e pratiche. */
export function controlliElenco(l: LavoroElenco): Controllo[] {
  const esiti = controlliLavoro(l).map((e) => e.controllo)
  if (l.cliente?.archiviato) esiti.push('cliente-archiviato')
  const pratiche = riepilogoPratiche(l.certificazioni)
  if (pratiche.aperte > 0) esiti.push('pratiche-aperte')
  if (pratiche.conMancanti > 0) esiti.push('pratiche-dati-mancanti')
  return esiti
}

/** Lavori ancora aperti di un cliente. */
export async function lavoriAperti(
  clienteId: string,
  escludiId?: string,
): Promise<Pick<Lavoro, 'id' | 'codice' | 'titolo' | 'tipo' | 'stato' | 'indirizzo' | 'comune'>[]> {
  const { data, error } = await supabase
    .from('lavori')
    .select('id, codice, titolo, tipo, stato, indirizzo, comune')
    .eq('cliente_id', clienteId)
    .in('stato', STATI_APERTI)
    .order('anno', { ascending: false })
    .order('progressivo', { ascending: false })
  if (error) throw new Error(error.message)
  return data.filter((l) => l.id !== escludiId)
}

import type { Articolo } from './articoli'
import type { PersonaConSoprannomi } from './personale'
import { supabase } from './supabase'

// ---------------------------------------------------------------------------
// Lettura delle foto dei rapportini con Claude (Edge Function leggi-rapportino)
// I campi seguono il modulo approvato (progetto/modulo-rapportino.html) e lo schema di
// supabase/functions/leggi-rapportino/prompt.ts: se cambia uno, si cambia anche l'altro.
// ---------------------------------------------------------------------------

export const MODELLI_LETTURA = [
  { valore: 'claude-haiku-5-5', etichetta: 'Haiku 5.5', nota: 'il più economico, meno di mezzo centesimo a rapportino' },
  { valore: 'claude-sonnet-5-5', etichetta: 'Sonnet 5.5', nota: 'predefinito, circa 3 centesimi a rapportino' },
  { valore: 'claude-opus-5-5', etichetta: 'Opus 5.5', nota: 'il più preciso, circa 6 centesimi a rapportino' },
] as const

export const etichettaModello = (v: string) => MODELLI_LETTURA.find((m) => m.valore === v)?.etichetta ?? v

/** I campi letti dalle foto, come li restituisce la Edge Function. */
export interface DatiLetti {
  data: string
  data_scritta: string
  tipo: string
  cliente: string
  via: string
  comune: string
  squadra: { operaio: string; entrata: string; inizio_pausa: string; fine_pausa: string; uscita: string }[]
  lavoro_svolto: string
  extra_scritti: string
  stato_lavoro: string
  note: string
  materiali: { descrizione: string; quantita: number | null; unita: string; fornitore: string }[]
  extra: { materiale: string; quantita: number | null; unita: string; ore: number | null; operai: number | null }[]
  dubbi: { campo: string; testo: string }[]
}

/** Quello che la Edge Function salva in rapportini.lettura_ia. */
export interface LetturaIa {
  versione: number
  modello: string
  richiesto: string
  letto_il: string
  secondi: number
  token_ingresso: number
  token_uscita: number
  costo_usd: number
  foto: number
  dati: DatiLetti
}

/** Lettura salvata nel rapportino, se c'è e ha la forma attesa. */
export function letturaDi(valore: unknown): LetturaIa | null {
  if (!valore || typeof valore !== 'object') return null
  const l = valore as Partial<LetturaIa>
  if (l.versione !== 1 || !l.dati || typeof l.dati !== 'object') return null
  const d = l.dati as Partial<DatiLetti>
  const testo = (v: unknown) => (typeof v === 'string' ? v : '')
  const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  const elenco = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
  return {
    ...(l as LetturaIa),
    dati: {
      data: testo(d.data),
      data_scritta: testo(d.data_scritta),
      tipo: testo(d.tipo),
      cliente: testo(d.cliente),
      via: testo(d.via),
      comune: testo(d.comune),
      squadra: elenco<DatiLetti['squadra'][number]>(d.squadra).map((s) => ({
        operaio: testo(s?.operaio),
        entrata: testo(s?.entrata),
        inizio_pausa: testo(s?.inizio_pausa),
        fine_pausa: testo(s?.fine_pausa),
        uscita: testo(s?.uscita),
      })),
      lavoro_svolto: testo(d.lavoro_svolto),
      extra_scritti: testo(d.extra_scritti),
      // Sospeso non è più uno stato (10/12/2026): sui moduli vecchi vale come in corso.
      stato_lavoro: testo(d.stato_lavoro) === 'sospeso' ? 'in_corso' : testo(d.stato_lavoro),
      note: testo(d.note),
      materiali: elenco<DatiLetti['materiali'][number]>(d.materiali).map((m) => ({
        descrizione: testo(m?.descrizione),
        quantita: numero(m?.quantita),
        unita: testo(m?.unita),
        fornitore: testo(m?.fornitore),
      })),
      extra: elenco<DatiLetti['extra'][number]>(d.extra).map((e) => ({
        materiale: testo(e?.materiale),
        quantita: numero(e?.quantita),
        unita: testo(e?.unita),
        ore: numero(e?.ore),
        operai: numero(e?.operai),
      })),
      dubbi: elenco<DatiLetti['dubbi'][number]>(d.dubbi).filter((x) => x && typeof x.testo === 'string'),
    },
  }
}

/**
 * Avvia la lettura sulla Edge Function, che risponde subito e continua in sottofondo: il risultato arriva sul rapportino
 * (lettura_stato "fatta" o "errore"). Con `modello` si rilegge con un modello diverso da quello delle Impostazioni.
 */
export async function avviaLettura(id: string, modello?: string, funzione = 'leggi-rapportino'): Promise<void> {
  const { error } = await supabase.functions.invoke<{ stato?: string; errore?: string }>(funzione, {
    body: { id, modello },
  })
  if (error) {
    let messaggio = error.message
    const risposta = (error as { context?: unknown }).context
    if (risposta instanceof Response) {
      try {
        const corpo = (await risposta.json()) as { errore?: string }
        if (corpo.errore) messaggio = corpo.errore
      } catch {
        // risposta senza JSON: resta il messaggio generico
      }
    }
    throw new Error(messaggio)
  }
}

/** Una lettura "in corso" da più di 5 minuti è interrotta: la funzione non resta attiva così a lungo. */
const INTERROTTA_DOPO_MS = 5 * 60 * 1000

export type StatoLettura = 'da_leggere' | 'in_corso' | 'fatta' | 'errore' | 'interrotta'

/** Stato della lettura di un rapportino (o di una bolla), come lo vede l'ufficio. */
export function statoLettura(r: {
  lettura_stato: string | null
  lettura_iniziata_il: string | null
  lettura_ia: unknown
}): StatoLettura {
  if (r.lettura_stato === 'in_corso') {
    const iniziata = r.lettura_iniziata_il ? Date.parse(r.lettura_iniziata_il) : 0
    return Date.now() - iniziata > INTERROTTA_DOPO_MS ? 'interrotta' : 'in_corso'
  }
  if (r.lettura_stato === 'errore') return 'errore'
  if (r.lettura_stato === 'fatta' || (r.lettura_ia && typeof r.lettura_ia === 'object')) return 'fatta'
  return 'da_leggere'
}

export const ETICHETTE_STATO_LETTURA: Record<StatoLettura, string> = {
  da_leggere: 'Da leggere',
  in_corso: 'In lettura',
  fatta: 'Pronto da verificare',
  errore: 'Lettura non riuscita',
  interrotta: 'Lettura interrotta',
}

export const CLASSE_STATO_LETTURA: Record<StatoLettura, string> = {
  da_leggere: 'etichetta',
  in_corso: 'etichetta etichetta--blu',
  fatta: 'etichetta etichetta--ok',
  errore: 'etichetta etichetta--errore',
  interrotta: 'etichetta etichetta--errore',
}

/** Aspetta la fine di una lettura controllando il rapportino ogni pochi secondi; restituisce lo stato finale. */
export async function attendiLettura(id: string, ogniMs = 4000, massimoMs = INTERROTTA_DOPO_MS + 30000): Promise<StatoLettura> {
  const fine = Date.now() + massimoMs
  for (;;) {
    await new Promise((r) => setTimeout(r, ogniMs))
    const { data, error } = await supabase
      .from('rapportini')
      .select('lettura_stato, lettura_iniziata_il, lettura_ia')
      .eq('id', id)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!data) throw new Error('Rapportino non trovato.')
    const stato = statoLettura(data)
    if (stato !== 'in_corso' || Date.now() > fine) return stato
  }
}

/**
 * Quanti punti la scheda chiederà di controllare, con le stesse regole di RapportinoScheda (daLettura): operai non
 * riconosciuti, orari non leggibili, righe con la bolla di un fornitore, extra senza materiale, dubbi di Claude, data mancante.
 */
export function puntiDaControllare(lettura: LetturaIa, persone: PersonaConSoprannomi[]): number {
  const d = lettura.dati
  let punti = d.dubbi.length
  for (const s of d.squadra) {
    if (!personaDaNome(s.operaio, persone)) punti++
    for (const t of [s.entrata, s.inizio_pausa, s.fine_pausa, s.uscita]) if (t.trim() && !orarioLetto(t)) punti++
  }
  punti += d.materiali.filter((m) => m.fornitore.trim()).length
  const primaRigaExtra = d.extra_scritti.split('\n')[0]?.trim() ?? ''
  if (d.extra.length === 1 && !d.extra[0].materiale.trim() && primaRigaExtra) punti++
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) punti++
  return punti
}

// ---------------------------------------------------------------------------
// Foto: riduzione nel browser, caricamento nell'archivio, indirizzi per vederle
// ---------------------------------------------------------------------------

/** Lato lungo delle foto salvate: abbastanza per leggere la scrittura a mano, circa 250 KB a pagina. */
const LATO_LUNGO = 1600
const QUALITA = 0.8

function canvasInJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((risolvi, rifiuta) =>
    canvas.toBlob((b) => (b ? risolvi(b) : rifiuta(new Error('Impossibile convertire la foto.'))), 'image/jpeg', QUALITA),
  )
}

function ridimensiona(larghezza: number, altezza: number): { l: number; a: number } {
  const scala = Math.min(1, LATO_LUNGO / Math.max(larghezza, altezza))
  return { l: Math.round(larghezza * scala), a: Math.round(altezza * scala) }
}

async function riduciImmagine(file: Blob): Promise<Blob> {
  let immagine: ImageBitmap
  try {
    immagine = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('Formato della foto non letto dal browser. Usa una foto JPEG o PNG, o un PDF.')
  }
  const { l, a } = ridimensiona(immagine.width, immagine.height)
  const canvas = document.createElement('canvas')
  canvas.width = l
  canvas.height = a
  const contesto = canvas.getContext('2d')
  if (!contesto) throw new Error('Il browser non riesce a ridurre la foto.')
  contesto.fillStyle = '#fff'
  contesto.fillRect(0, 0, l, a)
  contesto.drawImage(immagine, 0, 0, l, a)
  immagine.close()
  return canvasInJpeg(canvas)
}

/** Ogni pagina di un PDF (per esempio una scansione fatta col telefono) diventa una foto JPEG. */
async function pagineDaPdf(file: Blob): Promise<Blob[]> {
  const [pdfjs, lavoratore] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = lavoratore.default
  const caricamento = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), useWasm: false })
  const documento = await caricamento.promise
  try {
    if (documento.numPages > 8) throw new Error('Il PDF ha più di 8 pagine: al massimo 8 foto per volta.')
    const pagine: Blob[] = []
    for (let n = 1; n <= documento.numPages; n++) {
      const pagina = await documento.getPage(n)
      const base = pagina.getViewport({ scale: 1 })
      const scala = LATO_LUNGO / Math.max(base.width, base.height)
      const viewport = pagina.getViewport({ scale: scala })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await pagina.render({ canvas, viewport }).promise
      pagine.push(await canvasInJpeg(canvas))
      pagina.cleanup()
    }
    return pagine
  } finally {
    void caricamento.destroy()
  }
}

/** Da un file scelto (foto o PDF) alle foto da caricare, già ridotte. */
export async function fotoDaFile(file: File): Promise<Blob[]> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) return pagineDaPdf(file)
  return [await riduciImmagine(file)]
}

/** Archivi delle foto: uno per i rapportini, uno per le bolle dei fornitori. */
export type Archivio = 'rapportini' | 'bolle'

/** Carica le foto nell'archivio sotto la cartella del rapportino (o della bolla) e restituisce i percorsi, nell'ordine. */
export async function caricaFoto(cartella: string, foto: Blob[], primoNumero = 1, archivio: Archivio = 'rapportini'): Promise<string[]> {
  const percorsi: string[] = []
  for (const [i, f] of foto.entries()) {
    const percorso = `${cartella}/${primoNumero + i}-${Date.now().toString(36)}.jpg`
    const { error } = await supabase.storage.from(archivio).upload(percorso, f, { contentType: 'image/jpeg', upsert: false })
    if (error) {
      if (percorsi.length > 0) await supabase.storage.from(archivio).remove(percorsi)
      throw new Error(`Caricamento della foto ${i + 1} non riuscito: ${error.message}`)
    }
    percorsi.push(percorso)
  }
  return percorsi
}

/** Crea il rapportino da verificare con le foto. Se qualcosa va storto non lascia niente a metà. */
export async function creaRapportinoDaFoto(foto: Blob[]): Promise<string> {
  const { data, error } = await supabase.from('rapportini').insert({ stato: 'da_verificare' }).select('id').single()
  if (error) throw new Error(`Impossibile creare il rapportino: ${error.message}`)
  try {
    const percorsi = await caricaFoto(data.id, foto)
    const { error: erroreFoto } = await supabase.from('rapportini').update({ foto: percorsi }).eq('id', data.id)
    if (erroreFoto) {
      await supabase.storage.from('rapportini').remove(percorsi)
      throw new Error(erroreFoto.message)
    }
    return data.id
  } catch (e) {
    await supabase.from('rapportini').delete().eq('id', data.id)
    throw e
  }
}

/** Indirizzi temporanei (un'ora) per vedere le foto nella pagina. */
export async function indirizziFoto(percorsi: string[], archivio: Archivio = 'rapportini'): Promise<string[]> {
  if (percorsi.length === 0) return []
  const { data, error } = await supabase.storage.from(archivio).createSignedUrls(percorsi, 3600)
  if (error) throw new Error(error.message)
  return data.map((d) => d.signedUrl ?? '')
}

/** Toglie le foto dall'archivio; un errore qui non blocca niente: al massimo resta un file orfano. */
export async function eliminaFoto(percorsi: string[], archivio: Archivio = 'rapportini'): Promise<void> {
  if (percorsi.length > 0) await supabase.storage.from(archivio).remove(percorsi)
}

/** Foto e peso di tutti gli archivi (rapportini e bolle), con il dettaglio per archivio. */
export async function spazioFoto(): Promise<{ file: number; byte: number; archivi: { archivio: string; file: number; byte: number }[] }> {
  const { data, error } = await supabase.rpc('spazio_foto')
  if (error) throw new Error(error.message)
  return {
    file: data.reduce((s, a) => s + a.file, 0),
    byte: data.reduce((s, a) => s + a.byte, 0),
    archivi: data,
  }
}

// ---------------------------------------------------------------------------
// Dai campi letti al modulo: orari, persone, articoli
// ---------------------------------------------------------------------------

/** "8", "8.30", "8:00", "08:30", "17" diventano "HH:MM"; vuoto se non è un orario. */
export function orarioLetto(testo: string): string {
  const t = testo.trim().replace(/[.,h]/g, ':')
  const m = /^(\d{1,2})(?::(\d{1,2}))?:?$/.exec(t)
  if (!m) return ''
  const h = Number(m[1])
  const min = m[2] === undefined ? 0 : Number(m[2].padEnd(2, '0'))
  if (h > 23 || min > 59) return ''
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

function normalizza(testo: string): string {
  return testo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * La persona del nome scritto sul foglio: prima tra i soprannomi, poi tra nomi, cognomi e "nome cognome".
 * Solo se il risultato è uno: con più persone possibili decide l'ufficio.
 */
export function personaDaNome(scritto: string, persone: PersonaConSoprannomi[]): PersonaConSoprannomi | null {
  const n = normalizza(scritto)
  if (!n) return null
  const unica = (trovate: PersonaConSoprannomi[]) => (trovate.length === 1 ? trovate[0] : null)
  const attive = persone.filter((p) => p.attivo)
  const perSoprannome = attive.filter((p) => p.soprannomi.some((s) => normalizza(s) === n))
  if (perSoprannome.length > 0) return unica(perSoprannome)
  const perNome = attive.filter((p) =>
    [p.nome, p.cognome, `${p.nome} ${p.cognome}`, `${p.cognome} ${p.nome}`].some((x) => x && normalizza(x) === n),
  )
  return unica(perNome)
}

const PAROLE_VUOTE = new Set(['di', 'da', 'per', 'con', 'e', 'a', 'in', 'x', 'mt', 'm', 'pz', 'nr', 'n'])

function paroleArticolo(testo: string): string[] {
  return testo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ø/g, ' ')
    .split(/[^a-z0-9/]+/)
    .map((p) => p.replace(/^\/+|\/+$/g, ''))
    .filter((p) => p.length >= 2 && !PAROLE_VUOTE.has(p))
}

/** Due parole si somigliano se sono uguali o se una è l'abbreviazione dell'altra ("racc" e "raccordo", "valv" e "valvola"). */
function somiglia(scritta: string, articolo: string): boolean {
  if (scritta === articolo) return true
  if (/\d/.test(scritta) || /\d/.test(articolo)) return false
  return scritta.length >= 3 && articolo.startsWith(scritta)
}

/** Articoli attivi con le parole di descrizione e marca già divise, per cercarli in fretta mentre si scrive. */
export interface ArticoloIndicizzato {
  a: Articolo
  codice: string
  parole: string[]
}

export function indicizzaArticoli(articoli: Articolo[]): ArticoloIndicizzato[] {
  return articoli
    .filter((a) => a.attivo)
    .map((a) => ({ a, codice: a.codice.toLowerCase(), parole: paroleArticolo(`${a.descrizione} ${a.marca ?? ''}`) }))
}

/**
 * Articoli che somigliano a un materiale scritto sul foglio, dal più probabile: servono come proposta, la scelta resta
 * all'ufficio. Conta le parole del foglio ritrovate nell'articolo (descrizione e marca, anche abbreviate); servono almeno due
 * parole e almeno metà di quelle scritte. Un codice scritto uguale a quello dell'articolo vince sempre.
 */
export function proponiArticoli(descrizione: string, indice: ArticoloIndicizzato[], quanti = 3): Articolo[] {
  const scritte = paroleArticolo(descrizione)
  if (scritte.length === 0) return []
  const risultati: { a: Articolo; punti: number }[] = []
  for (const { a, codice, parole } of indice) {
    if (scritte.includes(codice)) {
      risultati.push({ a, punti: 100 })
      continue
    }
    const trovate = scritte.filter((s) => parole.some((p) => somiglia(s, p))).length
    if (trovate >= 2 && trovate / scritte.length >= 0.5) risultati.push({ a, punti: trovate / scritte.length + trovate / 100 })
  }
  return risultati
    .sort((x, y) => y.punti - x.punti)
    .slice(0, quanti)
    .map((r) => r.a)
}

/** Peso in testo: 1536000 diventa "1,5 MB". */
export function testoPeso(byte: number): string {
  if (byte < 1024 * 1024) return `${Math.max(1, Math.round(byte / 1024))} KB`
  const mb = byte / (1024 * 1024)
  return mb < 1024 ? `${mb.toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB` : `${(mb / 1024).toLocaleString('it-IT', { maximumFractionDigits: 2 })} GB`
}

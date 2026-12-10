import { chiaveCodice } from './codiciFornitore'
import { COLONNE_CARICHI, type CampoCarico } from './importCarichi'
import type { FileLetto } from './importClienti'

// Fattura elettronica dei fornitori (FatturaPA), fase 3. Il file XML, anche firmato (.p7m) o dentro un archivio .zip, si
// legge nel browser: niente IA e niente server. Le righe diventano righe del foglio Carichi di tipo fattura e seguono le
// stesse regole (preparaCarichi): aggiornano solo i costi, quelle che l'app non riconosce vanno in Da abbinare.

export const PARTITA_IVA_IDROSERVICE = '02891490423'

export interface SoggettoFattura {
  denominazione: string
  /** Senza il prefisso IT per le partite IVA italiane; con il paese davanti per quelle estere. */
  partitaIva: string | null
  codiceFiscale: string | null
}

export interface CodiceArticoloXml {
  tipo: string
  valore: string
}

export interface RigaXml {
  numero: number
  /** SC sconto, PR premio, AB abbuono, AC spesa accessoria; vuoto per una riga normale. */
  tipoCessione: string | null
  codici: CodiceArticoloXml[]
  /** Come nel file, con gli spazi: per EDIF marca e codice stanno in colonne fisse all'inizio. */
  descrizione: string
  quantita: number | null
  unita: string | null
  prezzoUnitario: number
  prezzoTotale: number
  conSconto: boolean
  natura: string | null
  /** Costo unitario netto: il prezzo unitario, o il prezzo totale diviso la quantità se la riga ha sconti. */
  costo: number
}

export interface DdtXml {
  numero: string
  data: string | null
  linee: number[]
}

export interface OrdineXml {
  documento: string
  linee: number[]
}

export interface DocumentoXml {
  file: string
  fornitore: SoggettoFattura
  committente: SoggettoFattura
  tipo: string
  numero: string
  data: string
  totale: number | null
  imponibile: number | null
  /** Sconto o maggiorazione su tutto il documento: i prezzi delle righe non lo comprendono. */
  scontoDocumento: boolean
  ddt: DdtXml[]
  ordini: OrdineXml[]
  righe: RigaXml[]
}

const TIPI: Record<string, string> = {
  TD01: 'Fattura',
  TD02: 'Acconto su fattura',
  TD03: 'Acconto su parcella',
  TD04: 'Nota di credito',
  TD05: 'Nota di debito',
  TD06: 'Parcella',
  TD08: 'Nota di credito semplificata',
  TD24: 'Fattura differita',
  TD25: 'Fattura differita',
}

export function etichettaTipo(tipo: string): string {
  return TIPI[tipo] ?? `Documento ${tipo}`
}

/** Solo le fatture di merce aggiornano i costi: le note di credito, gli acconti e gli altri documenti no. */
export function aggiornaCosti(tipo: string): boolean {
  return tipo === 'TD01' || tipo === 'TD24' || tipo === 'TD25'
}

export function notaDiCredito(tipo: string): boolean {
  return tipo === 'TD04' || tipo === 'TD08'
}

// ---------------------------------------------------------------------------
// Dal file al testo XML: archivio .zip, firma .p7m, codifica dei caratteri
// ---------------------------------------------------------------------------

export interface FileFattura {
  nome: string
  byte: Uint8Array
}

/** Il file scelto e, se è un archivio .zip, le fatture che contiene (senza i file dei metadati). */
export async function fileFatture(file: File): Promise<FileFattura[]> {
  const byte = new Uint8Array(await file.arrayBuffer())
  const zip = byte[0] === 0x50 && byte[1] === 0x4b && byte[2] === 0x03 && byte[3] === 0x04
  if (!zip) return [{ nome: file.name, byte }]
  const { unzipSync } = await import('fflate')
  const contenuto = unzipSync(byte, {
    filter: (f) => /\.(xml|p7m)$/i.test(f.name) && !/(^|\/)(__MACOSX|\.)/.test(f.name) && !/_MT_/i.test(f.name),
  })
  return Object.entries(contenuto).map(([nome, dati]) => ({ nome: `${file.name}: ${nome.split('/').pop() ?? nome}`, byte: dati }))
}

interface Nodo {
  tag: number
  costruito: boolean
  inizio: number
  fine: number
  dopo: number
}

/** Un elemento ASN.1 (DER o BER, anche a lunghezza indefinita) della busta firmata. */
function leggiNodo(b: Uint8Array, pos: number, profondita = 0): Nodo {
  if (pos >= b.length || profondita > 40) throw new Error('busta firmata non leggibile')
  const tag = b[pos]
  let p = pos + 1
  if ((tag & 0x1f) === 0x1f) {
    while (p < b.length && b[p] & 0x80) p++
    p++
  }
  let lunghezza = b[p++]
  if (lunghezza === undefined) throw new Error('busta firmata non leggibile')
  if (lunghezza === 0x80) {
    let q = p
    while (!(b[q] === 0 && b[q + 1] === 0)) {
      q = leggiNodo(b, q, profondita + 1).dopo
      if (q >= b.length) throw new Error('busta firmata non leggibile')
    }
    return { tag, costruito: (tag & 0x20) !== 0, inizio: p, fine: q, dopo: q + 2 }
  }
  if (lunghezza & 0x80) {
    const n = lunghezza & 0x7f
    if (n > 4) throw new Error('busta firmata non leggibile')
    lunghezza = 0
    for (let i = 0; i < n; i++) lunghezza = lunghezza * 256 + b[p++]
  }
  if (p + lunghezza > b.length) throw new Error('busta firmata non leggibile')
  return { tag, costruito: (tag & 0x20) !== 0, inizio: p, fine: p + lunghezza, dopo: p + lunghezza }
}

function figliNodo(b: Uint8Array, nodo: Nodo): Nodo[] {
  const figli: Nodo[] = []
  for (let p = nodo.inizio; p < nodo.fine; ) {
    const figlio = leggiNodo(b, p)
    figli.push(figlio)
    p = figlio.dopo
  }
  return figli
}

function ottetti(b: Uint8Array, nodo: Nodo): Uint8Array[] {
  return nodo.costruito ? figliNodo(b, nodo).flatMap((f) => ottetti(b, f)) : [b.subarray(nodo.inizio, nodo.fine)]
}

/** Il documento dentro una busta CAdES (.p7m): ContentInfo, SignedData, encapContentInfo, eContent. */
function contenutoFirmato(b: Uint8Array): Uint8Array {
  const radice = leggiNodo(b, 0)
  const [, esplicito] = figliNodo(b, radice)
  if (!esplicito) throw new Error('busta firmata non leggibile')
  const [firmato] = figliNodo(b, esplicito)
  const contenuto = figliNodo(b, firmato).find((n) => n.tag === 0x30)
  if (!contenuto) throw new Error('busta firmata non leggibile')
  const [, involucro] = figliNodo(b, contenuto)
  if (!involucro) throw new Error('la busta firmata non contiene il documento')
  const [stringa] = figliNodo(b, involucro)
  const parti = ottetti(b, stringa)
  const risultato = new Uint8Array(parti.reduce((n, p) => n + p.length, 0))
  let p = 0
  for (const parte of parti) {
    risultato.set(parte, p)
    p += parte.length
  }
  return risultato
}

function inizioTesto(b: Uint8Array): number {
  let i = b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? 3 : 0
  while (i < b.length && (b[i] === 0x20 || b[i] === 0x09 || b[i] === 0x0a || b[i] === 0x0d)) i++
  return i
}

function cerca(b: Uint8Array, testo: string, dalFondo = false): number {
  const cercato = Array.from(testo, (c) => c.charCodeAt(0))
  const prova = (i: number) => cercato.every((c, k) => b[i + k] === c)
  if (dalFondo) {
    for (let i = b.length - cercato.length; i >= 0; i--) if (prova(i)) return i
  } else {
    for (let i = 0; i <= b.length - cercato.length; i++) if (prova(i)) return i
  }
  return -1
}

/** I byte del documento XML: com'è, oppure tolto dalla busta firmata (.p7m, anche in base64 o firmata due volte). */
export function estraiXml(byte: Uint8Array, profondita = 0): Uint8Array {
  if ((byte[0] === 0xff && byte[1] === 0xfe) || (byte[0] === 0xfe && byte[1] === 0xff)) return byte
  const inizio = inizioTesto(byte)
  if (byte[inizio] === 0x3c) return byte.subarray(inizio)
  if (profondita > 3) throw new Error('il file non contiene una fattura elettronica leggibile')
  const intestazione = new TextDecoder('latin1').decode(byte.subarray(0, Math.min(byte.length, 4000)))
  if (/^[\sA-Za-z0-9+/=-]+$/.test(intestazione) && /^\s*(-----BEGIN[^\n]*\n)?\s*MI/.test(intestazione)) {
    const base64 = new TextDecoder('latin1').decode(byte).replace(/-----[^-]+-----/g, '').replace(/\s/g, '')
    try {
      const binario = atob(base64)
      return estraiXml(Uint8Array.from(binario, (c) => c.charCodeAt(0)), profondita + 1)
    } catch {
      throw new Error('il file firmato non è leggibile')
    }
  }
  try {
    return estraiXml(contenutoFirmato(byte), profondita + 1)
  } catch {
    // Ultima prova: il testo tra l'intestazione XML e la chiusura della fattura, se la busta non si legge.
    const da = cerca(byte, '<?xml')
    const chiusura = cerca(byte, 'FatturaElettronica>', true)
    if (da >= 0 && chiusura > da) return byte.subarray(da, chiusura + 'FatturaElettronica>'.length)
    throw new Error('il file non è un XML e non è una fattura firmata (.p7m) leggibile')
  }
}

// Caratteri da 128 a 255 della codifica CP437 dei vecchi programmi DOS: con questa alcuni fornitori scrivono ½, ¼ e °.
const CP437 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ '

/** UTF-8, ma un byte che non lo è si legge come CP437 invece di diventare un punto interrogativo. */
function utf8Tollerante(b: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b)
  } catch {
    // continua sotto
  }
  const punti: number[] = []
  let testo = ''
  for (let i = 0; i < b.length; ) {
    const c = b[i]
    let n = 0
    let punto = 0
    let minimo = 0
    if (c < 0x80) {
      punti.push(c)
      i++
    } else {
      if (c >= 0xc2 && c <= 0xdf) [n, punto, minimo] = [1, c & 0x1f, 0x80]
      else if (c >= 0xe0 && c <= 0xef) [n, punto, minimo] = [2, c & 0x0f, 0x800]
      else if (c >= 0xf0 && c <= 0xf4) [n, punto, minimo] = [3, c & 0x07, 0x10000]
      let valido = n > 0
      for (let k = 1; valido && k <= n; k++) {
        const d = b[i + k]
        if (d === undefined || (d & 0xc0) !== 0x80) valido = false
        else punto = (punto << 6) | (d & 0x3f)
      }
      if (valido && punto >= minimo && punto <= 0x10ffff && !(punto >= 0xd800 && punto <= 0xdfff)) {
        punti.push(punto)
        i += n + 1
      } else {
        punti.push(CP437.codePointAt(c - 0x80) ?? 0xfffd)
        i++
      }
    }
    if (punti.length >= 8192) {
      testo += String.fromCodePoint(...punti)
      punti.length = 0
    }
  }
  return testo + String.fromCodePoint(...punti)
}

/** Il testo del documento con la codifica dichiarata nell'intestazione XML (di solito UTF-8, a volte Windows-1252). */
export function testoXml(byte: Uint8Array): string {
  if (byte[0] === 0xff && byte[1] === 0xfe) return new TextDecoder('utf-16le').decode(byte)
  if (byte[0] === 0xfe && byte[1] === 0xff) return new TextDecoder('utf-16be').decode(byte)
  const prologo = new TextDecoder('latin1').decode(byte.subarray(0, 200))
  const codifica = /encoding\s*=\s*["']([^"']+)["']/i.exec(prologo)?.[1]?.toLowerCase()
  if (!codifica || /^utf-?8$/.test(codifica)) return utf8Tollerante(byte).replace(/^﻿/, '')
  try {
    return new TextDecoder(codifica).decode(byte)
  } catch {
    return utf8Tollerante(byte)
  }
}

// ---------------------------------------------------------------------------
// Lettura della fattura
// ---------------------------------------------------------------------------

function figli(el: Element | null | undefined, nome: string): Element[] {
  return el ? Array.from(el.children).filter((c) => c.localName === nome) : []
}

function primo(el: Element | null | undefined, ...percorso: string[]): Element | null {
  let corrente: Element | null | undefined = el
  for (const nome of percorso) {
    corrente = figli(corrente, nome)[0]
    if (!corrente) return null
  }
  return corrente ?? null
}

function testo(el: Element | null | undefined, ...percorso: string[]): string | null {
  const t = primo(el, ...percorso)?.textContent?.trim()
  return t ? t : null
}

function numero(el: Element | null | undefined, ...percorso: string[]): number | null {
  const t = testo(el, ...percorso)
  if (t === null) return null
  const n = Number(t.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function soggetto(anagrafica: Element | null): SoggettoFattura {
  const paese = testo(anagrafica, 'IdFiscaleIVA', 'IdPaese')?.toUpperCase() ?? 'IT'
  const codice = testo(anagrafica, 'IdFiscaleIVA', 'IdCodice')?.replace(/\s/g, '').toUpperCase() ?? null
  const nome = [testo(anagrafica, 'Anagrafica', 'Nome'), testo(anagrafica, 'Anagrafica', 'Cognome')].filter(Boolean).join(' ')
  return {
    denominazione: (testo(anagrafica, 'Anagrafica', 'Denominazione') ?? nome).replace(/\s+/g, ' '),
    partitaIva: codice ? (paese === 'IT' ? codice.replace(/^IT/, '') : `${paese}${codice}`) : null,
    codiceFiscale: testo(anagrafica, 'CodiceFiscale')?.toUpperCase() ?? null,
  }
}

function linee(el: Element): number[] {
  return figli(el, 'RiferimentoNumeroLinea')
    .map((l) => Number(l.textContent))
    .filter((n) => Number.isInteger(n))
}

function arrotonda4(valore: number): number {
  return Math.round(valore * 10000) / 10000
}

/** Uno sconto o una maggiorazione vera: alcuni programmi scrivono il blocco anche con percentuale e importo a zero. */
function scontoVero(el: Element): boolean {
  return (numero(el, 'Percentuale') ?? 0) !== 0 || (numero(el, 'Importo') ?? 0) !== 0
}

/** Unisce i DDT ripetuti (alcuni programmi scrivono lo stesso DDT una volta per ogni riga). */
function unisciDdt(elenco: DdtXml[]): DdtXml[] {
  const perChiave = new Map<string, DdtXml>()
  for (const d of elenco) {
    const chiave = `${d.numero}|${d.data ?? ''}`
    const gia = perChiave.get(chiave)
    if (gia) gia.linee = [...new Set([...gia.linee, ...d.linee])]
    else perChiave.set(chiave, { ...d, linee: [...d.linee] })
  }
  return [...perChiave.values()]
}

function unisciOrdini(elenco: OrdineXml[]): OrdineXml[] {
  const perDocumento = new Map<string, OrdineXml>()
  for (const o of elenco) {
    const gia = perDocumento.get(o.documento)
    if (gia) gia.linee = [...new Set([...gia.linee, ...o.linee])]
    else perDocumento.set(o.documento, { ...o, linee: [...o.linee] })
  }
  return [...perDocumento.values()]
}

/** Le fatture del file: di solito una, ma un file può contenerne più di una (lotto) con lo stesso fornitore. */
export function leggiFatturaXml(testoFile: string, file: string): DocumentoXml[] {
  const documento = new DOMParser().parseFromString(testoFile, 'application/xml')
  const radice = documento.documentElement
  if (!radice || radice.localName === 'parsererror' || documento.getElementsByTagName('parsererror').length > 0)
    throw new Error('il file non è un XML leggibile')
  if (radice.localName === 'FileMetadati')
    throw new Error("è il file dei metadati del Sistema di Interscambio (quello con _MT_ nel nome): carica l'altro file, la fattura")
  if (radice.localName === 'FatturaElettronicaSemplificata')
    throw new Error('è una fattura semplificata: non ha le righe con quantità e prezzi, i costi non si aggiornano')
  if (radice.localName !== 'FatturaElettronica')
    throw new Error('non è una fattura elettronica (potrebbe essere una ricevuta o una notifica del Sistema di Interscambio)')

  const intestazione = primo(radice, 'FatturaElettronicaHeader')
  const fornitore = soggetto(primo(intestazione, 'CedentePrestatore', 'DatiAnagrafici'))
  const committente = soggetto(primo(intestazione, 'CessionarioCommittente', 'DatiAnagrafici'))
  if (fornitore.partitaIva === PARTITA_IVA_IDROSERVICE)
    throw new Error("è una fattura emessa da Idroservice: qui si caricano quelle dei fornitori")

  const corpi = figli(radice, 'FatturaElettronicaBody')
  if (corpi.length === 0) throw new Error('la fattura non ha il corpo con le righe')
  return corpi.map((corpo) => {
    const generali = primo(corpo, 'DatiGenerali')
    const datiDocumento = primo(generali, 'DatiGeneraliDocumento')
    const numeroFattura = testo(datiDocumento, 'Numero')
    const data = testo(datiDocumento, 'Data')
    if (!numeroFattura || !data || !/^\d{4}-\d{2}-\d{2}$/.test(data.slice(0, 10)))
      throw new Error('mancano il numero o la data della fattura')
    const beni = primo(corpo, 'DatiBeniServizi')
    const riepiloghi = figli(beni, 'DatiRiepilogo').map((r) => numero(r, 'ImponibileImporto'))
    const righe = figli(beni, 'DettaglioLinee').map((r, i): RigaXml => {
      const quantita = numero(r, 'Quantita')
      const prezzoUnitario = numero(r, 'PrezzoUnitario') ?? 0
      const prezzoTotale = numero(r, 'PrezzoTotale') ?? prezzoUnitario * (quantita ?? 1)
      const conSconto = figli(r, 'ScontoMaggiorazione').some(scontoVero)
      return {
        numero: numero(r, 'NumeroLinea') ?? i + 1,
        tipoCessione: testo(r, 'TipoCessionePrestazione')?.toUpperCase() ?? null,
        codici: figli(r, 'CodiceArticolo')
          .map((c) => ({ tipo: testo(c, 'CodiceTipo') ?? '', valore: (testo(c, 'CodiceValore') ?? '').replace(/\s+/g, ' ') }))
          .filter((c) => c.valore),
        descrizione: primo(r, 'Descrizione')?.textContent?.replace(/[\r\n\t]/g, ' ') ?? '',
        quantita,
        unita: testo(r, 'UnitaMisura'),
        prezzoUnitario,
        prezzoTotale,
        conSconto,
        natura: testo(r, 'Natura')?.toUpperCase() ?? null,
        costo: arrotonda4(conSconto && quantita ? prezzoTotale / quantita : prezzoUnitario),
      }
    })
    return {
      file,
      fornitore,
      committente,
      tipo: testo(datiDocumento, 'TipoDocumento')?.toUpperCase() ?? 'TD01',
      numero: numeroFattura.replace(/\s+/g, ' '),
      data: data.slice(0, 10),
      totale: numero(datiDocumento, 'ImportoTotaleDocumento'),
      imponibile: riepiloghi.some((v) => v !== null) ? riepiloghi.reduce<number>((s, v) => s + (v ?? 0), 0) : null,
      scontoDocumento: figli(datiDocumento, 'ScontoMaggiorazione').some(scontoVero),
      ddt: unisciDdt(
        figli(generali, 'DatiDDT')
          .map((d) => ({
            numero: (testo(d, 'NumeroDDT') ?? '').replace(/\s+/g, ' '),
            data: testo(d, 'DataDDT')?.slice(0, 10) ?? null,
            linee: linee(d),
          }))
          .filter((d) => d.numero),
      ),
      ordini: unisciOrdini(
        figli(generali, 'DatiOrdineAcquisto')
          .map((o) => ({ documento: (testo(o, 'IdDocumento') ?? '').replace(/\s+/g, ' '), linee: linee(o) }))
          .filter((o) => o.documento),
      ),
      righe,
    }
  })
}

/**
 * La bolla (DDT) di una riga: quella che la cita; se nessuna la cita, l'unica bolla della fattura senza righe o, quando
 * le bolle citano solo la prima riga del loro gruppo (come fa EDIF), l'ultima bolla citata prima di questa riga.
 */
export function ddtDellaRiga(documento: DocumentoXml, riga: number): DdtXml | undefined {
  const citata = documento.ddt.find((d) => d.linee.includes(riga))
  if (citata) return citata
  if (documento.ddt.length === 1 && documento.ddt[0].linee.length === 0) return documento.ddt[0]
  let precedente: DdtXml | undefined
  let linea = -1
  for (const d of documento.ddt)
    for (const l of d.linee)
      if (l < riga && l > linea) {
        precedente = d
        linea = l
      }
  return precedente
}

/** Riferimenti d'ordine di una bolla (spesso il cantiere, per esempio "CANTIERE MATELICA"). */
export function ordiniDelDdt(documento: DocumentoXml, ddt: DdtXml): string[] {
  const righe = new Set(documento.righe.filter((r) => ddtDellaRiga(documento, r.numero) === ddt).map((r) => r.numero))
  for (const l of ddt.linee) righe.add(l)
  return [
    ...new Set(
      documento.ordini
        .filter((o) => o.linee.length === 0 ? documento.ddt.length === 1 : o.linee.some((l) => righe.has(l)))
        .map((o) => o.documento),
    ),
  ]
}

// ---------------------------------------------------------------------------
// Righe da saltare e codice del fornitore
// ---------------------------------------------------------------------------

export type MotivoSalto = 'testo' | 'spesa' | 'sconto' | 'esclusa'

export const MOTIVI_SALTO: Record<MotivoSalto, string> = {
  testo: 'Riga di testo, senza quantità né prezzo',
  spesa: 'Spesa (trasporto, incasso, imballo, RAEE, CONAI...)',
  sconto: 'Sconto, premio o abbuono',
  esclusa: "Esclusa dall'IVA (natura N1): merce in omaggio o in sconto, spese anticipate",
}

function normale(t: string): string {
  return t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

const INIZIO_SPESA =
  /^(spese|spesa|trasporto|trasporti|trasp\.?|porto|imballo|imballi|imballaggio|imballaggi|raee|conai|contributo|contrib\.?|eco ?contributo|bollo|bolli|cauzione|addebito|addebiti|diritto|diritti|incasso|rimborso|commissione|commissioni)\b/
const PAROLE_SPESA = /\b(raee|conai|spese di trasporto|spese trasporto|spese d'incasso|spese incasso|spese bancarie)\b/

/**
 * Riga di sconto, premio o abbuono con l'importo in negativo. Alcuni programmi (Cardinale) scrivono SC anche sulle righe
 * di materiale con il prezzo pieno: quelle restano righe normali.
 */
export function rigaDiSconto(riga: RigaXml): boolean {
  return (
    (riga.tipoCessione === 'SC' || riga.tipoCessione === 'PR' || riga.tipoCessione === 'AB') &&
    riga.prezzoTotale <= 0 &&
    riga.prezzoUnitario <= 0
  )
}

/** Perché una riga non entra nel carico, o null se è una riga di materiale. */
export function motivoSalto(riga: RigaXml, haCodice: boolean): MotivoSalto | null {
  if (rigaDiSconto(riga)) return 'sconto'
  if (riga.tipoCessione === 'AC') return 'spesa'
  if (riga.natura === 'N1') return 'esclusa'
  if (!riga.descrizione.trim()) return 'testo'
  if (riga.prezzoUnitario === 0 && riga.prezzoTotale === 0 && !riga.quantita) return 'testo'
  const d = normale(riga.descrizione)
  if (INIZIO_SPESA.test(d) || (!haCodice && PAROLE_SPESA.test(d))) return 'spesa'
  return null
}

/** ½, ¼ e ° scritti con la codifica CP437 e letti come «, ¬ e ø (problema visto nelle fatture EDIF). */
export function correggiCaratteri(t: string): string {
  let corretto = t
  if (!corretto.includes('»')) corretto = corretto.replace(/«/g, '½').replace(/¬/g, '¼')
  return corretto.replace(/(\d)ø/g, '$1°')
}

export type ComeCodice = 'interno' | 'noto' | 'codice-articolo' | 'colonne' | 'spazi' | 'nessuno'

export const COME_CODICE: Record<ComeCodice, string> = {
  interno: 'Codice articolo di Idroservice scritto nella fattura',
  noto: 'Codice già noto, trovato nella descrizione',
  'codice-articolo': 'Codice articolo indicato nella fattura',
  colonne: 'Marca e codice dalle colonne della descrizione',
  spazi: 'Codice ricavato dalla descrizione',
  nessuno: 'Nessun codice nella fattura',
}

export interface CodiceLetto {
  /** Codice del fornitore. */
  codice: string | null
  /** Codice articolo di Idroservice, quando il fornitore lo scrive nella fattura (Imeter, tipo ARTCLI). */
  interno: string | null
  descrizione: string
  come: ComeCodice
}

function pulisci(t: string): string {
  return correggiCaratteri(t).replace(/\s+/g, ' ').trim()
}

/**
 * EDIF scrive marca e codice in colonne fisse all'inizio della descrizione: 6 caratteri di marca, 16 di codice, poi la
 * descrizione ("VLS   VS0650293       TH/TUBO 2B 90"). Il codice del fornitore è "VLS VS0650293", come sulle bolle.
 * Un prefisso numerico come "186 HIS" si toglie. Si riconosce dagli spazi che riempiono la marca.
 */
export function colonneFisse(descrizione: string): { codice: string; resto: string } | null {
  const d = descrizione.replace(/^\s+/, '').replace(/^\d{1,4} (?=[A-Z0-9]{2,5} {2,})/i, '')
  if (d.length < 8) return null
  const marca = d.slice(0, 6)
  if (!/^[A-Z0-9][A-Z0-9.&-]{0,4} +$/i.test(marca) || d[6] === ' ') return null
  const codice = d.slice(6, 22).trim()
  if (!codice || /\s{2,}/.test(codice)) return null
  return { codice: `${marca.trim()} ${codice}`.toUpperCase(), resto: pulisci(d.slice(22)) }
}

/** Codice separato dalla descrizione da due o più spazi ("8820098   RACCORDO..." o "HIS  1234567  TUBO..."). */
function codiceTraSpazi(descrizione: string): { codice: string; resto: string } | null {
  const parti = descrizione.trim().split(/\s{2,}/)
  if (parti.length >= 3 && /^[A-Z0-9]{2,6}$/i.test(parti[0]) && /\d/.test(parti[1]) && !/\s/.test(parti[1]))
    return { codice: `${parti[0]} ${parti[1]}`.toUpperCase(), resto: pulisci(parti.slice(2).join(' ')) }
  if (parti.length >= 2 && /\d/.test(parti[0]) && !/\s/.test(parti[0]) && parti[0].length <= 25)
    return { codice: parti[0].toUpperCase(), resto: pulisci(parti.slice(1).join(' ')) }
  return null
}

const TIPI_EAN = /^(ean|ean13|ean-13|gtin|upc|barcode)$/i
/** Tipi di codice con cui il fornitore indica il codice del cliente (ARTCLI = articolo del cliente). */
const TIPI_CLIENTE = /cli|acquir|intern|buyer/i

/**
 * Il codice del fornitore di una riga. Se il fornitore scrive il codice articolo di Idroservice (`interni`: codici degli
 * articoli in magazzino, in minuscolo) vale quello. Poi `noti`, i codici già noti di quel fornitore (chiave senza spazi
 * → codice), nei codici articolo della fattura e all'inizio della descrizione; poi il codice articolo della fattura;
 * poi le colonne fisse di EDIF; poi un codice staccato dalla descrizione con più spazi.
 */
export function leggiCodiceRiga(riga: RigaXml, noti: Map<string, string>, interni: Set<string> = new Set()): CodiceLetto {
  const descrizione = pulisci(riga.descrizione)
  const interno = riga.codici.find((c) => TIPI_CLIENTE.test(c.tipo) && interni.has(c.valore.toLowerCase()))
  if (interno) {
    const delFornitore = riga.codici.find((c) => c !== interno && !TIPI_EAN.test(c.tipo.trim()) && !TIPI_CLIENTE.test(c.tipo))
    return { codice: delFornitore?.valore ?? null, interno: interno.valore, descrizione, come: 'interno' }
  }
  for (const c of riga.codici) {
    const noto = noti.get(chiaveCodice(c.valore))
    if (noto) return { codice: noto, interno: null, descrizione, come: 'codice-articolo' }
  }
  const colonne = colonneFisse(riga.descrizione)
  if (colonne && noti.has(chiaveCodice(colonne.codice)))
    return {
      codice: noti.get(chiaveCodice(colonne.codice)) ?? colonne.codice,
      interno: null,
      descrizione: colonne.resto || descrizione,
      come: 'noto',
    }
  const parole = riga.descrizione.trim().split(/\s+/)
  for (const da of /^\d{1,4}$/.test(parole[0] ?? '') ? [0, 1] : [0]) {
    for (let n = Math.min(5, parole.length - da); n >= 1; n--) {
      const chiave = chiaveCodice(parole.slice(da, da + n).join(''))
      const noto = /\d/.test(chiave) ? noti.get(chiave) : undefined
      if (noto)
        return { codice: noto, interno: null, descrizione: pulisci(parole.slice(da + n).join(' ')) || descrizione, come: 'noto' }
    }
  }
  const scelto = riga.codici.find((c) => !TIPI_EAN.test(c.tipo.trim())) ?? riga.codici[0]
  if (scelto) return { codice: scelto.valore, interno: null, descrizione, come: 'codice-articolo' }
  if (colonne) return { codice: colonne.codice, interno: null, descrizione: colonne.resto || descrizione, come: 'colonne' }
  const spazi = codiceTraSpazi(riga.descrizione)
  if (spazi) return { codice: spazi.codice, interno: null, descrizione: spazi.resto || descrizione, come: 'spazi' }
  return { codice: null, interno: null, descrizione, come: 'nessuno' }
}

// ---------------------------------------------------------------------------
// Dalle fatture al foglio Carichi
// ---------------------------------------------------------------------------

export interface FatturaDaCaricare {
  documento: DocumentoXml
  /** Il nome del fornitore come nell'elenco dell'app. */
  fornitore: string
  /** Codici già noti di quel fornitore: chiave senza spazi → codice. */
  noti: Map<string, string>
}

export interface OrigineRiga {
  fattura: number
  riga: RigaXml
  codice: CodiceLetto
}

export interface RigaSaltata {
  fattura: number
  riga: RigaXml
  motivo: MotivoSalto
}

/**
 * Righe del foglio Carichi per le fatture: la riga N del foglio (dopo le intestazioni) viene da origini[N - 2].
 * `interni` sono i codici degli articoli in magazzino, in minuscolo.
 */
export function foglioCarichi(
  fatture: FatturaDaCaricare[],
  interni: Set<string> = new Set(),
): {
  file: FileLetto
  colonne: Map<CampoCarico, number>
  origini: OrigineRiga[]
  saltate: RigaSaltata[]
} {
  const colonne = new Map(COLONNE_CARICHI.map((c, i) => [c.campo, i]))
  const righe: string[][] = [COLONNE_CARICHI.map((c) => c.intestazione)]
  const origini: OrigineRiga[] = []
  const saltate: RigaSaltata[] = []
  fatture.forEach(({ documento, fornitore, noti }, fattura) => {
    for (const riga of documento.righe) {
      const codice = leggiCodiceRiga(riga, noti, interni)
      const motivo = motivoSalto(riga, codice.interno !== null || (codice.codice !== null && codice.come !== 'spazi'))
      if (motivo) {
        saltate.push({ fattura, riga, motivo })
        continue
      }
      const cella = new Map<CampoCarico, string>([
        ['fornitore', fornitore],
        ['documento', `${fornitore} ${documento.numero}`],
        ['data', ddtDellaRiga(documento, riga.numero)?.data ?? documento.data],
        ['codice', codice.interno ?? ''],
        ['codice_fornitore', codice.codice ?? ''],
        ['descrizione', codice.descrizione],
        ['unita_misura', riga.unita ?? ''],
        ['quantita', riga.quantita === null ? '' : String(riga.quantita)],
        ['costo', String(riga.costo)],
      ])
      righe.push(COLONNE_CARICHI.map((c) => cella.get(c.campo) ?? ''))
      origini.push({ fattura, riga, codice })
    }
  })
  return { file: { nome: 'Fatture elettroniche', righe }, colonne, origini, saltate }
}

/**
 * Chiavi per confrontare il numero di un DDT con quello di una bolla. `intera`: lettere e cifre. `cifre`: il numero vero e
 * proprio, che con la stessa data basta: le ultime cifre ("V1/000123" e "BL/BAN/0000123" danno 123), oppure il primo
 * numero se dopo c'è il magazzino ("5.092 MAG.001" dà 5092, come fa EDIF). Il punto delle migliaia non conta.
 */
export function chiaveNumeroDdt(numero: string): { intera: string; cifre: string } {
  const pulito = numero.toUpperCase().trim().replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1')
  const intera = pulito.replace(/[^A-Z0-9]/g, '').replace(/^0+(?=\d)/, '')
  const parole = pulito.split(/\s+/)
  const principale = parole.length > 1 && /^\d+$/.test(parole[0]) ? parole[0] : (/(\d+)\D*$/.exec(pulito)?.[1] ?? '')
  return { intera, cifre: principale.replace(/^0+(?=\d)/, '') }
}

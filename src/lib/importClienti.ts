import {
  aBlocchi,
  avvisiCliente,
  chiaveDenominazione,
  etichettaCategoria,
  normalizzaCap,
  normalizzaCodiceFiscale,
  normalizzaComune,
  normalizzaEmail,
  normalizzaPartitaIva,
  normalizzaProvincia,
  normalizzaTelefono,
  proponiCategoria,
  pulisciTesto,
  riconosciCategoria,
  type Categoria,
  type Cliente,
} from './clienti'
import type { Database } from './database.types'
import { supabase } from './supabase'

type AggiornamentoCliente = Database['public']['Tables']['clienti']['Update']

// ---------------------------------------------------------------------------
// Campi che l'import sa riempire e intestazioni che riconosce da solo
// ---------------------------------------------------------------------------

type CampoDato =
  | 'codice_esterno'
  | 'denominazione'
  | 'referente'
  | 'partita_iva'
  | 'codice_fiscale'
  | 'indirizzo'
  | 'cap'
  | 'comune'
  | 'provincia'
  | 'telefono'
  | 'cellulare'
  | 'email'
  | 'pec'
  | 'note'

export type CampoImport = CampoDato | 'id' | 'categoria'

interface DefinizioneCampo {
  campo: CampoImport
  etichetta: string
  sinonimi: string[]
}

// I sinonimi si confrontano senza maiuscole, accenti, spazi e punteggiatura:
// "Nome / Rag.Soc." diventa "nomeragsoc", "Città / Località" diventa "cittalocalita".
export const CAMPI_IMPORT: DefinizioneCampo[] = [
  { campo: 'denominazione', etichetta: 'Denominazione', sinonimi: ['denominazione', 'nomeragsoc', 'ragionesociale', 'ragsoc', 'nome', 'cliente', 'nominativo', 'cognomenome', 'nomecognome'] },
  { campo: 'categoria', etichetta: 'Categoria', sinonimi: ['categoria', 'categoriacliente'] },
  { campo: 'referente', etichetta: 'Referente', sinonimi: ['referente', 'personadiriferimento', 'contatto'] },
  { campo: 'partita_iva', etichetta: 'Partita IVA', sinonimi: ['partitaiva', 'piva', 'pi'] },
  { campo: 'codice_fiscale', etichetta: 'Codice fiscale', sinonimi: ['codicefiscale', 'cf', 'codfisc', 'codfiscale'] },
  { campo: 'indirizzo', etichetta: 'Indirizzo', sinonimi: ['indirizzo', 'via', 'indirizzosede'] },
  { campo: 'cap', etichetta: 'CAP', sinonimi: ['cap'] },
  { campo: 'comune', etichetta: 'Comune', sinonimi: ['comune', 'cittalocalita', 'citta', 'localita'] },
  { campo: 'provincia', etichetta: 'Provincia', sinonimi: ['provincia', 'prov', 'pr'] },
  { campo: 'telefono', etichetta: 'Telefono', sinonimi: ['telefono', 'tel', 'telefonofisso', 'fisso'] },
  { campo: 'cellulare', etichetta: 'Cellulare', sinonimi: ['cellulare', 'cell', 'mobile', 'telefonocellulare'] },
  { campo: 'email', etichetta: 'Email', sinonimi: ['email', 'mail', 'indirizzoemail'] },
  { campo: 'pec', etichetta: 'PEC', sinonimi: ['pec', 'emailpec', 'indirizzopec'] },
  { campo: 'note', etichetta: 'Note', sinonimi: ['note', 'annotazioni', 'osservazioni'] },
  { campo: 'codice_esterno', etichetta: 'Codice esterno (Levante)', sinonimi: ['codiceesterno', 'codice', 'codicecliente', 'codcliente', 'cod'] },
  { campo: 'id', etichetta: 'ID gestionale', sinonimi: ['idgestionale'] },
]

export function etichettaCampo(campo: CampoImport): string {
  return CAMPI_IMPORT.find((c) => c.campo === campo)?.etichetta ?? campo
}

function chiaveIntestazione(testo: string): string {
  return testo
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function campoDaIntestazione(intestazione: string): CampoImport | null {
  const chiave = chiaveIntestazione(intestazione)
  if (!chiave) return null
  return CAMPI_IMPORT.find((c) => c.sinonimi.includes(chiave))?.campo ?? null
}

// ---------------------------------------------------------------------------
// Lettura del file
// ---------------------------------------------------------------------------

export interface FileLetto {
  nome: string
  righe: string[][]
}

function testoCella(valore: unknown): string {
  if (valore === null || valore === undefined) return ''
  if (valore instanceof Date) {
    const p = (n: number) => String(n).padStart(2, '0')
    return `${p(valore.getDate())}/${p(valore.getMonth() + 1)}/${valore.getFullYear()}`
  }
  if (typeof valore === 'boolean') return valore ? 'Sì' : 'No'
  return String(valore).trim()
}

/** Prima prova UTF-8; se il file non lo è (CSV salvati da programmi Windows) usa Windows-1252. */
function decodifica(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^﻿/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}

/** Legge un file Excel o CSV. Con `foglio` si legge il foglio con quel nome, se c'è; altrimenti il primo con dati. */
export async function leggiFile(file: File, foglio?: string): Promise<FileLetto> {
  const nome = file.name
  const estensione = nome.toLowerCase().split('.').pop() ?? ''
  let righe: string[][]

  if (estensione === 'xls') {
    throw new Error('Il vecchio formato .xls non si legge: apri il file in Excel e salvalo come .xlsx oppure come CSV.')
  } else if (estensione === 'xlsx') {
    const { default: leggiExcel } = await import('read-excel-file/universal')
    // parseNumber lascia i numeri come testo: telefoni e codici non diventano numeri.
    const fogli = await leggiExcel(file, { parseNumber: (testo: string) => testo })
    const conDati = (f: (typeof fogli)[number]) => f.data.some((riga) => riga.some((c) => testoCella(c) !== ''))
    const scelto =
      (foglio ? fogli.find((f) => f.sheet.trim().toLowerCase() === foglio.toLowerCase() && conDati(f)) : undefined) ??
      fogli.find(conDati) ??
      fogli[0]
    righe = (scelto?.data ?? []).map((riga) => riga.map(testoCella))
  } else if (estensione === 'csv' || estensione === 'txt') {
    const { default: Papa } = await import('papaparse')
    const risultato = Papa.parse<string[]>(decodifica(await file.arrayBuffer()), { skipEmptyLines: 'greedy' })
    righe = risultato.data.map((riga) => riga.map(testoCella))
  } else {
    throw new Error('Formato non riconosciuto: carica un file .xlsx oppure .csv.')
  }

  righe = righe.filter((riga) => riga.some((c) => c !== ''))
  if (righe.length < 2) throw new Error('Il file non contiene righe di dati.')
  const larghezza = Math.max(...righe.map((r) => r.length))
  return { nome, righe: righe.map((r) => [...r, ...Array<string>(larghezza - r.length).fill('')]) }
}

/** La riga delle intestazioni è, tra le prime dieci, quella con più nomi di colonna riconosciuti. */
export function trovaRigaIntestazioni(righe: string[][]): number {
  let migliore = 0
  let riconosciuti = 0
  righe.slice(0, 10).forEach((riga, i) => {
    const n = riga.filter((c) => campoDaIntestazione(c) !== null).length
    if (n > riconosciuti) {
      migliore = i
      riconosciuti = n
    }
  })
  return migliore
}

/** Per ogni colonna del file il campo del gestionale, oppure "" se non si importa. Ogni campo una volta sola. */
export function abbinaColonne(intestazioni: string[]): (CampoImport | '')[] {
  const usati = new Set<CampoImport>()
  return intestazioni.map((intestazione) => {
    const campo = campoDaIntestazione(intestazione)
    if (!campo || usati.has(campo)) return ''
    usati.add(campo)
    return campo
  })
}

// ---------------------------------------------------------------------------
// Anteprima: pulizia, confronto con i clienti presenti, doppioni
// ---------------------------------------------------------------------------

export type Esito = 'nuovo' | 'aggiorna' | 'invariato' | 'errore'
export type OrigineCategoria = 'file' | 'proposta' | 'predefinita' | 'invariata' | 'scelta'
export type CategoriaPredefinita = Categoria | 'proponi'

export interface RigaImport {
  /** Numero della riga nel file, come lo vede chi apre il file in Excel. */
  numero: number
  dati: Partial<Record<CampoDato, string | null>>
  esistente: Cliente | null
  esito: Esito
  /** Campi che l'import cambia su un cliente già presente. */
  modifiche: (CampoDato | 'categoria')[]
  /** Per i clienti già presenti null vuol dire categoria invariata. */
  categoria: Categoria | null
  origineCategoria: OrigineCategoria
  avvisi: string[]
  errore: string | null
  includi: boolean
}

const NORMALIZZA: Record<CampoDato, (valore: string) => string | null> = {
  codice_esterno: pulisciTesto,
  denominazione: pulisciTesto,
  referente: pulisciTesto,
  partita_iva: normalizzaPartitaIva,
  codice_fiscale: normalizzaCodiceFiscale,
  indirizzo: pulisciTesto,
  cap: normalizzaCap,
  comune: normalizzaComune,
  provincia: normalizzaProvincia,
  telefono: normalizzaTelefono,
  cellulare: normalizzaTelefono,
  email: normalizzaEmail,
  pec: normalizzaEmail,
  note: (v) => (v.trim() === '' ? null : v.trim()),
}

function chiaviDoppione(dati: { denominazione?: string | null; partita_iva?: string | null; codice_fiscale?: string | null }) {
  const chiavi: { chiave: string; descrizione: string }[] = []
  if (dati.partita_iva) chiavi.push({ chiave: `p:${dati.partita_iva}`, descrizione: 'stessa partita IVA' })
  if (dati.codice_fiscale) chiavi.push({ chiave: `c:${dati.codice_fiscale}`, descrizione: 'stesso codice fiscale' })
  const d = dati.denominazione ? chiaveDenominazione(dati.denominazione) : ''
  if (d) chiavi.push({ chiave: `d:${d}`, descrizione: 'stessa denominazione' })
  return chiavi
}

export function preparaRighe(
  file: FileLetto,
  rigaIntestazioni: number,
  abbinamento: (CampoImport | '')[],
  esistenti: Cliente[],
  categoriaPredefinita: CategoriaPredefinita,
): RigaImport[] {
  const perId = new Map(esistenti.map((c) => [c.id, c]))
  const perCodice = new Map(esistenti.filter((c) => c.codice_esterno).map((c) => [c.codice_esterno as string, c]))
  const giaPresenti = new Map<string, Cliente>()
  for (const c of esistenti) for (const { chiave } of chiaviDoppione(c)) if (!giaPresenti.has(chiave)) giaPresenti.set(chiave, c)

  const visteNelFile = new Map<string, number>()
  const codiciNelFile = new Map<string, number>()
  const telefoniNelFile = new Map<string, number>()
  const risultato: RigaImport[] = []

  file.righe.forEach((celle, indice) => {
    if (indice <= rigaIntestazioni) return
    const numero = indice + 1
    const dati: RigaImport['dati'] = {}
    let id = ''
    let testoCategoria = ''
    abbinamento.forEach((campo, colonna) => {
      const valore = celle[colonna] ?? ''
      if (campo === '') return
      if (campo === 'id') id = valore.trim()
      else if (campo === 'categoria') testoCategoria = valore.trim()
      else dati[campo] = NORMALIZZA[campo](valore)
    })
    if (!id && !testoCategoria && Object.values(dati).every((v) => v === null)) return

    const avvisi: string[] = []
    let errore: string | null = null
    const categoriaFile = testoCategoria ? riconosciCategoria(testoCategoria) : null
    if (testoCategoria && !categoriaFile) avvisi.push(`Categoria non riconosciuta: "${testoCategoria}"`)

    const esistente = (id && perId.get(id)) || (dati.codice_esterno && perCodice.get(dati.codice_esterno)) || null
    if (id && !perId.has(id)) avvisi.push('ID gestionale non trovato: la riga diventa un cliente nuovo')

    if (dati.codice_esterno) {
      const prima = codiciNelFile.get(dati.codice_esterno)
      if (prima) errore = `Codice esterno già usato alla riga ${prima}`
      else codiciNelFile.set(dati.codice_esterno, numero)
    }

    let riga: RigaImport
    if (esistente) {
      const modifiche: RigaImport['modifiche'] = []
      for (const [campo, valore] of Object.entries(dati) as [CampoDato, string | null][]) {
        // Le celle vuote non cancellano i dati già presenti.
        if (valore !== null && valore !== esistente[campo]) modifiche.push(campo)
      }
      if (categoriaFile && categoriaFile !== esistente.categoria) modifiche.push('categoria')
      riga = {
        numero,
        dati,
        esistente,
        esito: errore ? 'errore' : modifiche.length ? 'aggiorna' : 'invariato',
        modifiche,
        categoria: categoriaFile,
        origineCategoria: categoriaFile ? 'file' : 'invariata',
        avvisi,
        errore,
        includi: !errore && modifiche.length > 0,
      }
    } else {
      if (!dati.denominazione) errore = errore ?? 'Manca la denominazione'
      const denominazione = dati.denominazione ?? ''
      let categoria: Categoria
      let origine: OrigineCategoria
      if (categoriaFile) {
        categoria = categoriaFile
        origine = 'file'
      } else if (categoriaPredefinita === 'proponi') {
        categoria = proponiCategoria({
          denominazione,
          partita_iva: dati.partita_iva ?? null,
          codice_fiscale: dati.codice_fiscale ?? null,
        })
        origine = 'proposta'
      } else {
        categoria = categoriaPredefinita
        origine = 'predefinita'
      }

      let doppione = false
      for (const { chiave, descrizione } of chiaviDoppione(dati)) {
        const presente = giaPresenti.get(chiave)
        if (presente) {
          avvisi.push(`Possibile doppione di "${presente.denominazione}", già nel gestionale (${descrizione})`)
          doppione = true
          break
        }
      }
      for (const { chiave, descrizione } of chiaviDoppione(dati)) {
        const prima = visteNelFile.get(chiave)
        if (prima) {
          avvisi.push(`Possibile doppione della riga ${prima} (${descrizione})`)
          doppione = true
          break
        }
      }
      const altriDati = Object.entries(dati).filter(([campo, v]) => campo !== 'denominazione' && campo !== 'codice_esterno' && v)
      if (dati.denominazione && altriDati.length === 0) avvisi.push('Solo il nome, nessun altro dato')

      riga = {
        numero,
        dati,
        esistente: null,
        esito: errore ? 'errore' : 'nuovo',
        modifiche: [],
        categoria,
        origineCategoria: origine,
        avvisi,
        errore,
        includi: !errore && !doppione,
      }
    }

    for (const { chiave } of chiaviDoppione(dati)) if (!visteNelFile.has(chiave)) visteNelFile.set(chiave, numero)

    // Stesso numero su clienti diversi: spesso è il numero dell'ufficio salvato per sbaglio. Solo un avviso.
    for (const numeroTelefono of new Set([dati.telefono, dati.cellulare].filter((t): t is string => Boolean(t)))) {
      const prima = telefoniNelFile.get(numeroTelefono)
      if (prima) riga.avvisi.push(`Stesso numero di telefono della riga ${prima}`)
      else telefoniNelFile.set(numeroTelefono, numero)
    }

    const unione = { ...(riga.esistente ?? {}), ...Object.fromEntries(Object.entries(dati).filter(([, v]) => v !== null)) }
    riga.avvisi.push(
      ...avvisiCliente({
        categoria: riga.categoria ?? riga.esistente?.categoria ?? 'privato',
        partita_iva: (unione.partita_iva as string | undefined) ?? null,
        codice_fiscale: (unione.codice_fiscale as string | undefined) ?? null,
        cap: (unione.cap as string | undefined) ?? null,
        email: (unione.email as string | undefined) ?? null,
        pec: (unione.pec as string | undefined) ?? null,
      }),
    )
    risultato.push(riga)
  })

  return risultato
}

/** Categoria scelta a mano nell'anteprima. Per un cliente già presente null vuol dire invariata. */
export function scegliCategoria(riga: RigaImport, categoria: Categoria | null): RigaImport {
  if (!riga.esistente) {
    return categoria ? { ...riga, categoria, origineCategoria: 'scelta' } : riga
  }
  const cambia = categoria !== null && categoria !== riga.esistente.categoria
  const modifiche: RigaImport['modifiche'] = riga.modifiche.filter((m) => m !== 'categoria')
  if (cambia) modifiche.push('categoria')
  const esito: Esito = riga.errore ? 'errore' : modifiche.length ? 'aggiorna' : 'invariato'
  return {
    ...riga,
    categoria,
    origineCategoria: categoria === null ? 'invariata' : 'scelta',
    modifiche,
    esito,
    includi: esito === 'aggiorna' ? riga.includi || cambia : false,
  }
}

export function descriviModifiche(riga: RigaImport): string {
  return riga.modifiche.map((m) => (m === 'categoria' ? 'categoria' : etichettaCampo(m).toLowerCase())).join(', ')
}

export function descriviCategoria(riga: RigaImport): string {
  if (riga.categoria === null) return riga.esistente ? `${etichettaCategoria(riga.esistente.categoria)} (invariata)` : ''
  return etichettaCategoria(riga.categoria)
}

// ---------------------------------------------------------------------------
// Scrittura
// ---------------------------------------------------------------------------

export interface RisultatoImport {
  inseriti: number
  aggiornati: number
  errori: { numero: number; messaggio: string }[]
}

function messaggioErrore(messaggio: string): string {
  if (messaggio.includes('clienti_codice_esterno_key')) return 'Codice esterno già usato da un altro cliente'
  return messaggio
}

function datiDaScrivere(riga: RigaImport): Record<string, string | null> {
  const dati: Record<string, string | null> = {}
  for (const [campo, valore] of Object.entries(riga.dati)) if (valore !== null && valore !== undefined) dati[campo] = valore
  return dati
}

/** Inserisce i clienti nuovi a blocchi e aggiorna quelli presenti uno per uno. */
export async function eseguiImport(righe: RigaImport[], avanzamento: (fatti: number, totale: number) => void): Promise<RisultatoImport> {
  const nuove = righe.filter((r) => r.includi && r.esito === 'nuovo')
  const aggiornamenti = righe.filter((r) => r.includi && r.esito === 'aggiorna')
  const totale = nuove.length + aggiornamenti.length
  const risultato: RisultatoImport = { inseriti: 0, aggiornati: 0, errori: [] }
  let fatti = 0
  avanzamento(0, totale)

  const inserisci = async (blocco: RigaImport[]) => {
    const { error } = await supabase.from('clienti').insert(
      blocco.map((r) => ({
        ...datiDaScrivere(r),
        denominazione: r.dati.denominazione as string,
        categoria: r.categoria as Categoria,
      })),
    )
    return error
  }

  for (const blocco of aBlocchi(nuove, 100)) {
    const errore = await inserisci(blocco)
    if (!errore) {
      risultato.inseriti += blocco.length
    } else {
      // Se un blocco non passa, si riprova riga per riga per capire quale dà problemi.
      for (const riga of blocco) {
        const erroreRiga = await inserisci([riga])
        if (erroreRiga) risultato.errori.push({ numero: riga.numero, messaggio: messaggioErrore(erroreRiga.message) })
        else risultato.inseriti += 1
      }
    }
    fatti += blocco.length
    avanzamento(fatti, totale)
  }

  for (const blocco of aBlocchi(aggiornamenti, 5)) {
    await Promise.all(
      blocco.map(async (riga) => {
        const modifiche: Record<string, string | null> = {}
        for (const campo of riga.modifiche) {
          if (campo === 'categoria') modifiche.categoria = riga.categoria
          else modifiche[campo] = riga.dati[campo] ?? null
        }
        const { error } = await supabase
          .from('clienti')
          .update(modifiche as AggiornamentoCliente)
          .eq('id', (riga.esistente as Cliente).id)
        if (error) risultato.errori.push({ numero: riga.numero, messaggio: messaggioErrore(error.message) })
        else risultato.aggiornati += 1
      }),
    )
    fatti += blocco.length
    avanzamento(fatti, totale)
  }

  risultato.errori.sort((a, b) => a.numero - b.numero)
  return risultato
}

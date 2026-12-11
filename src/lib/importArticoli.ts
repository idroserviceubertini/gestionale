import {
  euro,
  leggiNumero,
  normalizzaUnita,
  numeroInTesto,
  percentuale,
  prezzoDaRicarico,
  riconosciTipoArticolo,
  ricaricoDaPrezzo,
  etichettaTipoArticolo,
  variazione,
  type Articolo,
  type TipoArticolo,
} from './articoli'
import { aBlocchi, pulisciTesto } from './clienti'
import { chiaveCodice, indiceCodici, separaCodici, type CodiceFornitore } from './codiciFornitore'
import type { Database } from './database.types'
import { chiaveFornitore, trovaFornitore, type Fornitore } from './fornitori'
import type { FileLetto } from './importClienti'
import { supabase } from './supabase'

export { leggiFile } from './importClienti'

type NuovoArticolo = Database['public']['Tables']['articoli']['Insert']
type AggiornamentoArticolo = Database['public']['Tables']['articoli']['Update']

/** Oltre questa variazione di costo o di prezzo il cambiamento si segnala come importante. */
export const SOGLIA_VARIAZIONE = 20

// ---------------------------------------------------------------------------
// Colonne riconosciute
// ---------------------------------------------------------------------------

type CampoBase =
  | 'codice'
  | 'tipo'
  | 'descrizione'
  | 'marca'
  | 'unita_misura'
  | 'fornitore'
  | 'costo'
  | 'ricarico'
  | 'prezzo'
  | 'ubicazione'
  | 'scorta_minima'
  | 'giacenza_contata'
  | 'attivo'
  | 'note'

/** I campi fissi più una colonna di codici per ogni fornitore: "codici:<id del fornitore>". */
export type CampoImportArticolo = CampoBase | `codici:${string}`

type FornitoreMinimo = Pick<Fornitore, 'id' | 'denominazione'>

interface DefinizioneCampo {
  campo: CampoImportArticolo
  etichetta: string
  sinonimi: string[]
}

// I sinonimi si confrontano senza maiuscole, accenti, spazi e punteggiatura: "Prezzo acq. netto" diventa "prezzoacqnetto".
// "Giacenza" da sola non si importa: la giacenza si calcola, per l'inventario c'è "Giacenza contata".
export const CAMPI_IMPORT_ARTICOLI: DefinizioneCampo[] = [
  { campo: 'codice', etichetta: 'Codice', sinonimi: ['codice', 'codicearticolo', 'codart', 'cod', 'codiceinterno', 'codiceetichetta', 'articolo'] },
  { campo: 'descrizione', etichetta: 'Descrizione', sinonimi: ['descrizione', 'descrizionearticolo', 'desc'] },
  { campo: 'tipo', etichetta: 'Tipo (materiale o lavorazione)', sinonimi: ['tipo', 'tipoarticolo'] },
  { campo: 'marca', etichetta: 'Marca', sinonimi: ['marca', 'produttore'] },
  { campo: 'unita_misura', etichetta: 'Unità di misura', sinonimi: ['unitadimisura', 'um', 'unita', 'unitamisura'] },
  { campo: 'fornitore', etichetta: 'Fornitore', sinonimi: ['fornitore', 'fornitoreabituale'] },
  {
    campo: 'costo',
    etichetta: 'Costo netto',
    sinonimi: ['costonetto', 'prezzoacqnetto', 'prezzoacquistonetto', 'costo', 'costoacquisto', 'costodiacquisto', 'prezzodiacquisto', 'prezzoacquisto', 'prezzonetto'],
  },
  { campo: 'ricarico', etichetta: 'Ricarico %', sinonimi: ['ricarico', 'ricaricopercentuale', 'percentualericarico', 'ricar'] },
  { campo: 'prezzo', etichetta: 'Prezzo di vendita', sinonimi: ['prezzodivendita', 'prezzovendita', 'vendita', 'prezzo'] },
  { campo: 'ubicazione', etichetta: 'Ubicazione', sinonimi: ['ubicazione', 'scaffale', 'posizione'] },
  { campo: 'scorta_minima', etichetta: 'Scorta minima', sinonimi: ['scortaminima', 'scorta', 'sottoscorta'] },
  { campo: 'giacenza_contata', etichetta: 'Giacenza contata (inventario)', sinonimi: ['giacenzacontata', 'quantitacontata', 'contata', 'inventario'] },
  { campo: 'attivo', etichetta: 'Attivo', sinonimi: ['attivo'] },
  { campo: 'note', etichetta: 'Note', sinonimi: ['note', 'annotazioni'] },
]

function chiaveIntestazione(testo: string): string {
  return testo
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** Le colonne dei codici fornitore si chiamano "Codici EDIF", "Codice AEF", "Cod. fornitore Arbo" e simili. */
function campoDaIntestazione(intestazione: string, fornitori: FornitoreMinimo[] = []): CampoImportArticolo | null {
  const chiave = chiaveIntestazione(intestazione)
  if (!chiave) return null
  const fisso = CAMPI_IMPORT_ARTICOLI.find((c) => c.sinonimi.includes(chiave))?.campo
  if (fisso) return fisso
  const resto = /^(?:codici|codice|cod)(?:fornitore)?(.+)$/.exec(chiave)?.[1]
  const fornitore = resto ? fornitori.find((f) => chiaveFornitore(f.denominazione) === resto) : undefined
  return fornitore ? `codici:${fornitore.id}` : null
}

/** I campi da proporre nella scelta delle colonne: quelli fissi e una colonna di codici per ogni fornitore. */
export function campiImportArticoli(fornitori: FornitoreMinimo[]): { campo: CampoImportArticolo; etichetta: string }[] {
  return [
    ...CAMPI_IMPORT_ARTICOLI.map(({ campo, etichetta }) => ({ campo, etichetta })),
    ...fornitori.map((f) => ({ campo: `codici:${f.id}` as const, etichetta: `Codici ${f.denominazione}` })),
  ]
}

/** La riga delle intestazioni è, tra le prime dieci, quella con più nomi di colonna riconosciuti. */
export function trovaRigaIntestazioniArticoli(righe: string[][]): number {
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

/**
 * Per ogni colonna il campo del gestionale, oppure "". Ogni campo una volta sola.
 * Nell'esportazione di Levante l'intestazione "Codice" sta sopra una colonna di "+" e i codici sono nella colonna
 * dopo, senza intestazione: in quel caso il codice si sposta sulla colonna giusta.
 */
export function abbinaColonneArticoli(
  righe: string[][],
  rigaIntestazioni: number,
  fornitori: FornitoreMinimo[] = [],
): (CampoImportArticolo | '')[] {
  const intestazioni = righe[rigaIntestazioni]
  const usati = new Set<CampoImportArticolo>()
  const abbinamento = intestazioni.map((intestazione) => {
    const campo = campoDaIntestazione(intestazione, fornitori)
    if (!campo || usati.has(campo)) return '' as const
    usati.add(campo)
    return campo
  })
  const colonnaCodice = abbinamento.indexOf('codice')
  if (colonnaCodice !== -1 && colonnaCodice + 1 < intestazioni.length && !intestazioni[colonnaCodice + 1] && !abbinamento[colonnaCodice + 1]) {
    const valori = righe.slice(rigaIntestazioni + 1, rigaIntestazioni + 31).map((r) => r[colonnaCodice]).filter(Boolean)
    if (valori.length > 0 && valori.every((v) => /^[+\-*]$/.test(v))) {
      abbinamento[colonnaCodice] = ''
      abbinamento[colonnaCodice + 1] = 'codice'
    }
  }
  return abbinamento
}

export function etichettaCampoArticolo(campo: CampoImportArticolo, fornitori: FornitoreMinimo[] = []): string {
  if (campo.startsWith('codici:')) {
    const fornitore = fornitori.find((f) => `codici:${f.id}` === campo)
    return fornitore ? `Codici ${fornitore.denominazione}` : 'Codici fornitore'
  }
  return CAMPI_IMPORT_ARTICOLI.find((c) => c.campo === campo)?.etichetta ?? campo
}

// ---------------------------------------------------------------------------
// Anteprima
// ---------------------------------------------------------------------------

export type EsitoArticolo = 'nuovo' | 'aggiorna' | 'invariato' | 'errore'

export interface Modifica {
  etichetta: string
  prima: string
  dopo: string
  /** Cambiamenti da guardare con attenzione: descrizione, tipo, unità, attivo, costo o prezzo oltre la soglia. */
  importante: boolean
  /** False per il prezzo di vendita, che si ricalcola e non si scrive. */
  scritta: boolean
}

export interface RigaImportArticolo {
  /** Numero della riga nel file, come lo vede chi apre il file in Excel. */
  numero: number
  esito: EsitoArticolo
  errore: string | null
  includi: boolean
  codice: string
  descrizione: string
  esistente: Articolo | null
  /** Campi da scrivere: tutti per un articolo nuovo, solo quelli cambiati per uno esistente. */
  dati: AggiornamentoArticolo
  /** Fornitore scritto nel file che non c'è ancora: si crea all'import. */
  fornitoreDaCreare: string | null
  modifiche: Modifica[]
  /** Quantità contata: si registra la differenza con la giacenza come movimento d'inventario. */
  inventario: { prima: number; dopo: number } | null
  /** Codici fornitore da aggiungere all'articolo. */
  codiciNuovi: { fornitore_id: string; codice: string }[]
  /** Codici fornitore che oggi sono di un altro articolo e passano a questo. */
  codiciSpostati: { id: string; codice: string }[]
  avvisi: string[]
}

export function haImportanti(r: RigaImportArticolo): boolean {
  return r.modifiche.some((m) => m.importante)
}

function siNo(testo: string): boolean | null {
  const t = testo.trim().toLowerCase()
  if (['sì', 'si', 's', 'yes', 'y', 'vero', 'true', '1', 'x', 'attivo'].includes(t)) return true
  if (['no', 'n', 'falso', 'false', '0', 'non attivo', 'disattivo'].includes(t)) return false
  return null
}

function quantita(valore: number | null): string {
  return valore === null ? 'vuota' : numeroInTesto(valore, 0, 3)
}

interface Contesto {
  esistenti: Articolo[]
  fornitori: FornitoreMinimo[]
  /** I codici fornitore già presenti. */
  codici: CodiceFornitore[]
  codiciAttrezzature: Set<string>
  /** Codici dei doppioni uniti a un altro articolo, in minuscolo → codice dell'articolo che è rimasto. */
  codiciUniti: Map<string, string>
  ricaricoPredefinito: number | null
  /** Nei CSV "1.250" vale milleduecentocinquanta; negli .xlsx i numeri arrivano già con il punto decimale. */
  migliaiaColPunto: boolean
}

/** Pulisce i valori, li confronta con gli articoli presenti (fa fede il codice) e prepara cosa scrivere. */
export function preparaRigheArticoli(
  file: FileLetto,
  rigaIntestazioni: number,
  abbinamento: (CampoImportArticolo | '')[],
  contesto: Contesto,
): RigaImportArticolo[] {
  const perCodice = new Map(contesto.esistenti.map((a) => [a.codice.toLowerCase(), a]))
  const perId = new Map(contesto.esistenti.map((a) => [a.id, a]))
  const codiciPresenti = indiceCodici(contesto.codici)
  const codiciNelFile = new Map<string, number>()
  const nomeFornitore = new Map(contesto.fornitori.map((f) => [f.id, f.denominazione]))
  const giaVisti = new Map<string, number>()
  const colonna = new Map<CampoImportArticolo, number>()
  abbinamento.forEach((campo, i) => {
    if (campo) colonna.set(campo, i)
  })

  return file.righe.slice(rigaIntestazioni + 1).map((cella, indice) => {
    const numero = rigaIntestazioni + indice + 2
    const testo = (campo: CampoImportArticolo) => {
      const i = colonna.get(campo)
      return i === undefined ? '' : (cella[i] ?? '').trim()
    }
    const colonneCodici = [...colonna.keys()].filter((c) => c.startsWith('codici:'))
    const avvisi: string[] = []
    const numeroDa = (campo: CampoImportArticolo, nome: string): number | null => {
      const t = testo(campo)
      const valore = leggiNumero(t, contesto.migliaiaColPunto)
      if (valore === null) return null
      if (Number.isNaN(valore) || valore < 0) {
        avvisi.push(`${nome} non leggibile ("${t}"): ignorato.`)
        return null
      }
      return valore
    }

    const codice = testo('codice')
    const base: RigaImportArticolo = {
      numero,
      esito: 'errore',
      errore: null,
      includi: false,
      codice,
      descrizione: pulisciTesto(testo('descrizione')) ?? '',
      esistente: null,
      dati: {},
      fornitoreDaCreare: null,
      modifiche: [],
      inventario: null,
      codiciNuovi: [],
      codiciSpostati: [],
      avvisi,
    }

    if (!codice) return { ...base, errore: 'Manca il codice: fa fede il codice, senza non si sa quale articolo sia.' }
    const chiave = codice.toLowerCase()
    const primaVolta = giaVisti.get(chiave)
    if (primaVolta !== undefined) return { ...base, errore: `Codice ripetuto: è già alla riga ${primaVolta}.` }
    giaVisti.set(chiave, numero)
    if (contesto.codiciAttrezzature.has(chiave)) return { ...base, errore: "Codice già usato da un'attrezzatura." }
    const unitoA = contesto.codiciUniti.get(chiave)
    if (unitoA !== undefined && !perCodice.has(chiave))
      return {
        ...base,
        errore: `Codice di un articolo unito a ${unitoA || 'un altro'}: le sue etichette valgono ancora per quello. Scrivi ${unitoA || 'il codice di quello'} o togli la riga.`,
      }

    const esistente = perCodice.get(chiave) ?? null
    const descrizione = pulisciTesto(testo('descrizione'))
    const tipoTesto = testo('tipo')
    const tipo = riconosciTipoArticolo(tipoTesto)
    if (tipoTesto && !tipo) avvisi.push(`Tipo "${tipoTesto}" non riconosciuto: scrivi materiale o lavorazione.`)
    const unitaTesto = testo('unita_misura')
    const unita = normalizzaUnita(unitaTesto)
    const marca = pulisciTesto(testo('marca'))
    const ubicazione = pulisciTesto(testo('ubicazione'))
    const note = testo('note').trim() || null
    const attivoTesto = testo('attivo')
    const attivo = attivoTesto ? siNo(attivoTesto) : null
    if (attivoTesto && attivo === null) avvisi.push(`"Attivo" non riconosciuto ("${attivoTesto}"): scrivi Sì o No.`)
    const costo = numeroDa('costo', 'Costo')
    const ricaricoFile = numeroDa('ricarico', 'Ricarico')
    const prezzoFile = numeroDa('prezzo', 'Prezzo di vendita')
    const scorta = numeroDa('scorta_minima', 'Scorta minima')
    const contata = numeroDa('giacenza_contata', 'Giacenza contata')

    // Fornitore: quello presente con lo stesso nome, altrimenti uno nuovo da creare.
    const nomeFornitoreFile = pulisciTesto(testo('fornitore'))
    let fornitoreId: string | null = null
    let fornitoreDaCreare: string | null = null
    if (nomeFornitoreFile) {
      const trovato = trovaFornitore(contesto.fornitori, nomeFornitoreFile)
      if (trovato) fornitoreId = trovato.id
      else fornitoreDaCreare = nomeFornitoreFile
    }

    // Codici fornitore: si aggiungono, una cella vuota non toglie niente. Un codice di un altro articolo passa a questo
    // (cambiamento importante); lo stesso codice su due righe del file si tiene solo la prima volta.
    const codiciNuovi: RigaImportArticolo['codiciNuovi'] = []
    const codiciSpostati: RigaImportArticolo['codiciSpostati'] = []
    const codiciModifiche: Modifica[] = []
    for (const campo of colonneCodici) {
      const idFornitore = campo.slice('codici:'.length)
      const fornitore = nomeFornitore.get(idFornitore) ?? 'fornitore'
      const aggiunti: string[] = []
      // Una cella uguale a un codice già presente è quel codice, anche se contiene " / ".
      const cellaCodici = testo(campo)
      const intera = codiciPresenti.get(`${idFornitore}|${chiaveCodice(cellaCodici)}`)
      for (const codiceFornitore of intera ? [intera.codice] : separaCodici(cellaCodici)) {
        const chiave = `${idFornitore}|${chiaveCodice(codiceFornitore)}`
        const rigaPrima = codiciNelFile.get(chiave)
        if (rigaPrima !== undefined) {
          avvisi.push(`Codice ${fornitore} ${codiceFornitore} già alla riga ${rigaPrima}: qui non si aggiunge.`)
          continue
        }
        codiciNelFile.set(chiave, numero)
        const presente = codiciPresenti.get(chiave)
        if (!presente) {
          codiciNuovi.push({ fornitore_id: idFornitore, codice: codiceFornitore })
          aggiunti.push(codiceFornitore)
        } else if (presente.articolo_id !== perCodice.get(codice.toLowerCase())?.id) {
          const altro = perId.get(presente.articolo_id)
          codiciSpostati.push({ id: presente.id, codice: codiceFornitore })
          codiciModifiche.push({
            etichetta: `Codice ${fornitore}`,
            prima: `${presente.codice} sull'articolo ${altro ? `${altro.codice} (${altro.descrizione})` : 'di un altro articolo'}`,
            dopo: 'spostato su questo',
            importante: true,
            scritta: true,
          })
        }
      }
      if (aggiunti.length > 0)
        codiciModifiche.push({ etichetta: `Codici ${fornitore}`, prima: 'aggiunti', dopo: aggiunti.join(' / '), importante: false, scritta: true })
    }

    // ----- Articolo nuovo -----
    if (!esistente) {
      if (!descrizione) return { ...base, errore: 'Articolo nuovo senza descrizione.' }
      const tipoFinale: TipoArticolo = tipo ?? 'materiale'
      let ricarico = ricaricoFile
      if (ricarico === null && prezzoFile !== null) {
        ricarico = ricaricoDaPrezzo(costo, prezzoFile)
        if (ricarico === null) avvisi.push('Prezzo di vendita senza costo: non si salva, si ricava da costo e ricarico.')
        else if (ricarico < 0) {
          avvisi.push('Prezzo di vendita sotto il costo: ricarico non salvato.')
          ricarico = null
        }
      }
      if (!unita) avvisi.push('Unità di misura mancante: messa pz.')
      if (costo === null) avvisi.push('Senza costo netto.')
      if (fornitoreDaCreare) avvisi.push(`Fornitore nuovo: "${fornitoreDaCreare}" verrà creato.`)
      const inventario =
        tipoFinale === 'materiale' && contata !== null && contata !== 0 ? { prima: 0, dopo: contata } : null
      if (tipoFinale === 'lavorazione' && contata !== null) avvisi.push('Le lavorazioni non hanno giacenza: quantità contata ignorata.')
      const dati: NuovoArticolo = {
        codice,
        descrizione,
        tipo: tipoFinale,
        marca,
        unita_misura: unita ?? 'pz',
        fornitore_id: fornitoreId,
        costo_acquisto: costo === null ? null : Math.round(costo * 10000) / 10000,
        ricarico_percentuale: ricarico === null ? null : Math.round(ricarico * 10000) / 10000,
        ubicazione: tipoFinale === 'materiale' ? ubicazione : null,
        scorta_minima: tipoFinale === 'materiale' ? scorta : null,
        attivo: attivo ?? true,
        note,
      }
      return {
        ...base,
        esito: 'nuovo',
        includi: true,
        descrizione,
        dati,
        fornitoreDaCreare,
        inventario,
        modifiche: codiciModifiche.filter((m) => m.importante),
        codiciNuovi,
        codiciSpostati,
      }
    }

    // ----- Articolo presente: solo i campi cambiati; le celle vuote non cancellano -----
    const dati: AggiornamentoArticolo = {}
    const modifiche: Modifica[] = []
    const aggiungi = (etichetta: string, prima: string, dopo: string, importante: boolean, scritta = true) =>
      modifiche.push({ etichetta, prima, dopo, importante, scritta })

    if (descrizione && descrizione !== esistente.descrizione) {
      dati.descrizione = descrizione
      aggiungi('Descrizione', esistente.descrizione, descrizione, true)
    }
    const tipoFinale = tipo ?? esistente.tipo
    if (tipo && tipo !== esistente.tipo) {
      dati.tipo = tipo
      aggiungi('Tipo', etichettaTipoArticolo(esistente.tipo), etichettaTipoArticolo(tipo), true)
    }
    if (unita && unita !== esistente.unita_misura) {
      dati.unita_misura = unita
      aggiungi('Unità di misura', esistente.unita_misura, unita, true)
    }
    if (marca && marca !== esistente.marca) {
      dati.marca = marca
      aggiungi('Marca', esistente.marca ?? 'vuota', marca, false)
    }
    if (fornitoreDaCreare || (fornitoreId && fornitoreId !== esistente.fornitore_id)) {
      if (fornitoreId) dati.fornitore_id = fornitoreId
      aggiungi('Fornitore', esistente.fornitore ?? 'nessuno', nomeFornitoreFile ?? '', false)
      if (fornitoreDaCreare) avvisi.push(`Fornitore nuovo: "${fornitoreDaCreare}" verrà creato.`)
    }

    // Costo, ricarico e prezzo: il costo nuovo con il ricarico attuale; se cambia il ricarico vale quello,
    // se cambia solo il prezzo di vendita si ricava il ricarico che lo dà.
    const costoFinale = costo ?? esistente.costo_acquisto
    if (costo !== null && (esistente.costo_acquisto === null || Math.abs(costo - esistente.costo_acquisto) >= 0.00005)) {
      dati.costo_acquisto = Math.round(costo * 10000) / 10000
      const v = variazione(esistente.costo_acquisto, costo)
      aggiungi(
        'Costo netto',
        esistente.costo_acquisto === null ? 'vuoto' : euro(esistente.costo_acquisto),
        `${euro(costo)}${v === null ? '' : ` (${v > 0 ? '+' : ''}${numeroInTesto(v, 0, 1)}%)`}`,
        v === null || Math.abs(v) > SOGLIA_VARIAZIONE,
      )
    }
    let ricaricoProprio = esistente.ricarico_proprio
    const ricaricoCambiato =
      ricaricoFile !== null && (esistente.ricarico_proprio === null || Math.abs(ricaricoFile - esistente.ricarico_proprio) >= 0.00005)
    const prezzoCambiato =
      prezzoFile !== null && (esistente.prezzo_vendita === null || Math.abs(prezzoFile - esistente.prezzo_vendita) >= 0.005)
    if (ricaricoCambiato && ricaricoFile !== null) {
      ricaricoProprio = Math.round(ricaricoFile * 10000) / 10000
      if (prezzoCambiato && prezzoFile !== null && prezzoDaRicarico(costoFinale, ricaricoProprio) !== prezzoFile)
        avvisi.push('Ricarico e prezzo di vendita cambiati insieme e non tornano: vale il ricarico.')
    } else if (prezzoCambiato && prezzoFile !== null) {
      const ricavato = ricaricoDaPrezzo(costoFinale, prezzoFile)
      if (ricavato === null) avvisi.push('Prezzo di vendita cambiato ma senza costo: ignorato.')
      else if (ricavato < 0) avvisi.push('Prezzo di vendita sotto il costo: ignorato.')
      else ricaricoProprio = ricavato
    }
    if (ricaricoProprio !== esistente.ricarico_proprio) {
      dati.ricarico_percentuale = ricaricoProprio
      aggiungi(
        'Ricarico',
        esistente.ricarico_proprio === null ? 'predefinito' : percentuale(esistente.ricarico_proprio),
        percentuale(ricaricoProprio),
        false,
      )
    }
    const prezzoNuovo = prezzoDaRicarico(costoFinale, ricaricoProprio ?? contesto.ricaricoPredefinito)
    if (prezzoNuovo !== esistente.prezzo_vendita && (prezzoNuovo === null || esistente.prezzo_vendita === null || Math.abs(prezzoNuovo - esistente.prezzo_vendita) >= 0.005)) {
      const v = variazione(esistente.prezzo_vendita, prezzoNuovo)
      aggiungi(
        'Prezzo di vendita',
        esistente.prezzo_vendita === null ? 'vuoto' : euro(esistente.prezzo_vendita),
        `${prezzoNuovo === null ? 'vuoto' : euro(prezzoNuovo)}${v === null ? '' : ` (${v > 0 ? '+' : ''}${numeroInTesto(v, 0, 1)}%)`}`,
        v !== null && Math.abs(v) > SOGLIA_VARIAZIONE,
        false,
      )
    }

    if (tipoFinale === 'materiale' && ubicazione && ubicazione !== esistente.ubicazione) {
      dati.ubicazione = ubicazione
      aggiungi('Ubicazione', esistente.ubicazione ?? 'vuota', ubicazione, false)
    }
    if (tipoFinale === 'materiale' && scorta !== null && scorta !== esistente.scorta_minima) {
      dati.scorta_minima = scorta
      aggiungi('Scorta minima', quantita(esistente.scorta_minima), quantita(scorta), false)
    }
    if (attivo !== null && attivo !== esistente.attivo) {
      dati.attivo = attivo
      aggiungi('Stato', esistente.attivo ? 'attivo' : 'non attivo', attivo ? 'riattivato' : 'disattivato', true)
    }
    if (note && note !== esistente.note) {
      dati.note = note
      aggiungi('Note', esistente.note ? 'presenti' : 'vuote', 'cambiate', false)
    }

    let inventario: RigaImportArticolo['inventario'] = null
    if (contata !== null) {
      if (tipoFinale !== 'materiale') avvisi.push('Le lavorazioni non hanno giacenza: quantità contata ignorata.')
      else {
        const giacenza = esistente.giacenza ?? 0
        if (Math.abs(contata - giacenza) >= 0.0005) {
          inventario = { prima: giacenza, dopo: contata }
          aggiungi('Inventario', quantita(giacenza), quantita(contata), false)
        }
      }
    }

    modifiche.push(...codiciModifiche)
    const cambia =
      Object.keys(dati).length > 0 ||
      inventario !== null ||
      fornitoreDaCreare !== null ||
      codiciNuovi.length > 0 ||
      codiciSpostati.length > 0
    return {
      ...base,
      esito: cambia ? 'aggiorna' : 'invariato',
      includi: cambia,
      descrizione: descrizione ?? esistente.descrizione,
      esistente,
      dati,
      fornitoreDaCreare,
      modifiche,
      inventario,
      codiciNuovi,
      codiciSpostati,
    }
  })
}

// ---------------------------------------------------------------------------
// Scrittura
// ---------------------------------------------------------------------------

export interface RisultatoImportArticoli {
  inseriti: number
  aggiornati: number
  inventari: number
  codiciFornitore: number
  fornitoriCreati: string[]
  errori: { numero: number; messaggio: string }[]
}

function messaggioErrore(messaggio: string): string {
  if (messaggio.includes('articoli_codice_key') || messaggio.includes('articoli_codice_maiuscole'))
    return 'Codice già usato da un altro articolo'
  return messaggio
}

/** Crea i fornitori nuovi, inserisce gli articoli nuovi a blocchi, aggiorna gli altri e registra gli inventari. */
export async function eseguiImportArticoli(
  righe: RigaImportArticolo[],
  nomeFile: string,
  avanzamento: (fatti: number, totale: number) => void,
): Promise<RisultatoImportArticoli> {
  const scelte = righe.filter((r) => r.includi && (r.esito === 'nuovo' || r.esito === 'aggiorna'))
  const nuove = scelte.filter((r) => r.esito === 'nuovo')
  const aggiornamenti = scelte.filter((r) => r.esito === 'aggiorna')
  const risultato: RisultatoImportArticoli = {
    inseriti: 0,
    aggiornati: 0,
    inventari: 0,
    codiciFornitore: 0,
    fornitoriCreati: [],
    errori: [],
  }
  const totale = nuove.length + aggiornamenti.length
  let fatti = 0
  avanzamento(0, totale)

  // 1. Fornitori nuovi, una volta per nome.
  const idFornitori = new Map<string, string>()
  for (const nome of [...new Set(scelte.map((r) => r.fornitoreDaCreare).filter((n): n is string => Boolean(n)))]) {
    const { data, error } = await supabase.from('fornitori').insert({ denominazione: nome }).select('id').single()
    if (error) throw new Error(`Fornitore "${nome}" non creato: ${error.message}`)
    idFornitori.set(nome, data.id)
    risultato.fornitoriCreati.push(nome)
  }
  const conFornitore = (r: RigaImportArticolo): AggiornamentoArticolo =>
    r.fornitoreDaCreare ? { ...r.dati, fornitore_id: idFornitori.get(r.fornitoreDaCreare) ?? null } : r.dati

  // 2. Articoli nuovi a blocchi di 100; se un blocco non passa si riprova riga per riga.
  const idInseriti = new Map<number, string>()
  const inserisci = async (blocco: RigaImportArticolo[]) => {
    const { data, error } = await supabase
      .from('articoli')
      .insert(blocco.map((r) => conFornitore(r) as NuovoArticolo))
      .select('id, codice')
    if (!error) {
      const perCodice = new Map(data.map((a) => [a.codice.toLowerCase(), a.id]))
      for (const r of blocco) {
        const id = perCodice.get(r.codice.toLowerCase())
        if (id) idInseriti.set(r.numero, id)
      }
    }
    return error
  }
  for (const blocco of aBlocchi(nuove, 100)) {
    const errore = await inserisci(blocco)
    if (!errore) risultato.inseriti += blocco.length
    else {
      for (const riga of blocco) {
        const erroreRiga = await inserisci([riga])
        if (erroreRiga) risultato.errori.push({ numero: riga.numero, messaggio: messaggioErrore(erroreRiga.message) })
        else risultato.inseriti += 1
      }
    }
    fatti += blocco.length
    avanzamento(fatti, totale)
  }

  // 3. Articoli presenti, 5 alla volta, solo i campi cambiati.
  for (const blocco of aBlocchi(aggiornamenti, 5)) {
    await Promise.all(
      blocco.map(async (riga) => {
        const dati = conFornitore(riga)
        if (Object.keys(dati).length === 0) {
          risultato.aggiornati += riga.inventario || riga.codiciNuovi.length || riga.codiciSpostati.length ? 0 : 1
          return
        }
        const { error } = await supabase
          .from('articoli')
          .update(dati)
          .eq('id', (riga.esistente as Articolo).id)
        if (error) risultato.errori.push({ numero: riga.numero, messaggio: messaggioErrore(error.message) })
        else risultato.aggiornati += 1
      }),
    )
    fatti += blocco.length
    avanzamento(fatti, totale)
  }

  // 4. Inventari: un movimento di rettifica per la differenza tra quantità contata e giacenza.
  const errate = new Set(risultato.errori.map((e) => e.numero))
  const movimenti = scelte
    .filter((r) => r.inventario && !errate.has(r.numero))
    .map((r) => ({
      articolo_id: r.esistente?.id ?? idInseriti.get(r.numero) ?? '',
      tipo: 'rettifica',
      quantita: Math.round(((r.inventario?.dopo ?? 0) - (r.inventario?.prima ?? 0)) * 1000) / 1000,
      note: `Inventario da file ${nomeFile}`,
    }))
    .filter((m) => m.articolo_id && m.quantita !== 0)
  for (const blocco of aBlocchi(movimenti, 100)) {
    const { error } = await supabase.from('movimenti_magazzino').insert(blocco)
    if (error) throw new Error(`Inventari non registrati: ${error.message}`)
    risultato.inventari += blocco.length
  }

  // 5. Codici fornitore: prima si spostano quelli che passano da un altro articolo, poi si aggiungono i nuovi.
  for (const riga of scelte) {
    if (errate.has(riga.numero)) continue
    const articoloId = riga.esistente?.id ?? idInseriti.get(riga.numero)
    if (!articoloId) continue
    for (const spostato of riga.codiciSpostati) {
      const { error } = await supabase.from('articoli_codici_fornitore').update({ articolo_id: articoloId }).eq('id', spostato.id)
      if (error) risultato.errori.push({ numero: riga.numero, messaggio: `Codice ${spostato.codice} non spostato: ${error.message}` })
      else risultato.codiciFornitore += 1
    }
  }
  const codiciDaAggiungere = scelte.flatMap((riga) => {
    const articoloId = riga.esistente?.id ?? idInseriti.get(riga.numero)
    if (!articoloId || errate.has(riga.numero)) return []
    return riga.codiciNuovi.map((c) => ({ ...c, articolo_id: articoloId, numero: riga.numero }))
  })
  for (const blocco of aBlocchi(codiciDaAggiungere, 100)) {
    const { error } = await supabase
      .from('articoli_codici_fornitore')
      .insert(blocco.map(({ numero: _numero, ...c }) => c))
    if (!error) {
      risultato.codiciFornitore += blocco.length
      continue
    }
    for (const { numero, ...c } of blocco) {
      const { error: erroreRiga } = await supabase.from('articoli_codici_fornitore').insert(c)
      if (erroreRiga)
        risultato.errori.push({
          numero,
          messaggio:
            erroreRiga.code === '23505'
              ? `Codice fornitore ${c.codice} già usato da un altro articolo`
              : `Codice fornitore ${c.codice} non aggiunto: ${erroreRiga.message}`,
        })
      else risultato.codiciFornitore += 1
    }
  }

  risultato.errori.sort((a, b) => a.numero - b.numero)
  return risultato
}

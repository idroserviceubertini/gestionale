import { ordinaPersone, type Persona } from './personale'
import { testoOre } from './rapportini'

// Il mese delle ore per le buste paga: la griglia dell'Excel di Martina (giorni per righe, persone per colonne,
// ufficio a parte dove serve) con straordinari, buoni pasto e assenze calcolati. Tutto qui dentro è senza database:
// la pagina legge ore e assenze e passa i dati.

export const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre']

const SIGLE_GIORNI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']

// ---------------------------------------------------------------------------
// Assenze
// ---------------------------------------------------------------------------

export const TIPI_ASSENZA = [
  { valore: 'ferie', etichetta: 'Ferie', parola: 'FERIE' },
  { valore: 'permesso', etichetta: 'Permesso', parola: 'PERMESSO' },
  { valore: 'malattia', etichetta: 'Malattia', parola: 'MALATTIA' },
  { valore: 'maternita', etichetta: 'Maternità', parola: "MATERNITA'" },
  { valore: 'paternita', etichetta: 'Paternità', parola: "PATERNITA'" },
  { valore: 'corso', etichetta: 'Corso', parola: 'CORSO' },
  { valore: 'fiera', etichetta: 'Fiera', parola: 'FIERA' },
  { valore: 'altro', etichetta: 'Altro', parola: '' },
] as const

export type TipoAssenza = (typeof TIPI_ASSENZA)[number]['valore']

export function etichettaAssenza(tipo: string): string {
  return TIPI_ASSENZA.find((t) => t.valore === tipo)?.etichetta ?? tipo
}

export interface Assenza {
  id: string
  personale_id: string
  data: string
  tipo: string
  /** Vuoto = giornata intera. */
  ore: number | null
  descrizione: string | null
}

/** La parola della cella, come nell'Excel di Martina: FERIE, MALATTIA… Per "altro" la descrizione in maiuscolo. */
export function parolaAssenza(a: Pick<Assenza, 'tipo' | 'descrizione'>): string {
  const tipo = TIPI_ASSENZA.find((t) => t.valore === a.tipo)
  if (tipo && tipo.parola) return tipo.parola
  return (a.descrizione ?? '').trim().toUpperCase() || 'ASSENTE'
}

/** "Ferie", "Permesso 0,5 h", "Corso 4 h (F-gas)" per note ed elenchi; con minuscolo "ferie", "corso (F-gas)". */
export function testoAssenza(a: Pick<Assenza, 'tipo' | 'ore' | 'descrizione'>, minuscolo = false): string {
  const etichetta = minuscolo ? etichettaAssenza(a.tipo).toLowerCase() : etichettaAssenza(a.tipo)
  const base = a.tipo === 'altro' ? (a.descrizione ?? '').trim() || etichetta : etichetta
  const ore = a.ore ? ` ${testoOre(a.ore)} h` : ''
  const nota = a.tipo !== 'altro' && a.descrizione?.trim() ? ` (${a.descrizione.trim()})` : ''
  return `${base}${ore}${nota}`
}

// ---------------------------------------------------------------------------
// Giorni e festivi
// ---------------------------------------------------------------------------

const due = (n: number) => String(n).padStart(2, '0')

function dataIso(anno: number, mese: number, giorno: number): string {
  return `${anno}-${due(mese)}-${due(giorno)}`
}

/** Giorno della settimana di una data "2026-12-08": 0 domenica, 6 sabato. Senza fusi orari. */
export function giornoSettimana(data: string): number {
  const [a, m, g] = data.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, g)).getUTCDay()
}

/** Domenica di Pasqua (calendario gregoriano, algoritmo di Meeus). */
function pasqua(anno: number): { mese: number; giorno: number } {
  const a = anno % 19
  const b = Math.floor(anno / 100)
  const c = anno % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mese = Math.floor((h + l - 7 * m + 114) / 31)
  const giorno = ((h + l - 7 * m + 114) % 31) + 1
  return { mese, giorno }
}

/**
 * Festivi dell'anno con il nome: quelli nazionali, Pasquetta e il 4 maggio, San Ciriaco, patrono di Ancona (nell'Excel di
 * Martina è segnato come festivo). Dal 2026 anche il 4 ottobre, San Francesco (legge 151 del 2025).
 */
export function festivi(anno: number): Map<string, string> {
  const elenco: [number, number, string][] = [
    [1, 1, 'Capodanno'],
    [1, 6, 'Epifania'],
    [4, 25, 'Liberazione'],
    [5, 1, 'Festa del lavoro'],
    [5, 4, 'San Ciriaco'],
    [6, 2, 'Festa della Repubblica'],
    [8, 15, 'Ferragosto'],
    [11, 1, 'Ognissanti'],
    [12, 8, 'Immacolata'],
    [12, 25, 'Natale'],
    [12, 26, 'Santo Stefano'],
  ]
  if (anno >= 2026) elenco.push([10, 4, 'San Francesco'])
  const p = pasqua(anno)
  const lunedi = new Date(Date.UTC(anno, p.mese - 1, p.giorno + 1))
  elenco.push([p.mese, p.giorno, 'Pasqua'], [lunedi.getUTCMonth() + 1, lunedi.getUTCDate(), 'Pasquetta'])
  return new Map(elenco.map(([m, g, nome]) => [dataIso(anno, m, g), nome]))
}

export interface Giorno {
  data: string
  numero: number
  /** "lun", "mar"… */
  sigla: string
  /** feriale = dal lunedì al venerdì non festivo; festivo comprende la domenica. */
  tipo: 'feriale' | 'sabato' | 'festivo'
  /** Nome del festivo, se lo è. */
  festa: string | null
}

export function giorniDelMese(anno: number, mese: number): Giorno[] {
  const feste = festivi(anno)
  const quanti = new Date(Date.UTC(anno, mese, 0)).getUTCDate()
  const giorni: Giorno[] = []
  for (let g = 1; g <= quanti; g++) {
    const data = dataIso(anno, mese, g)
    const settimana = giornoSettimana(data)
    const festa = feste.get(data) ?? null
    giorni.push({
      data,
      numero: g,
      sigla: SIGLE_GIORNI[settimana],
      tipo: festa || settimana === 0 ? 'festivo' : settimana === 6 ? 'sabato' : 'feriale',
      festa,
    })
  }
  return giorni
}

export function inizioMese(anno: number, mese: number): string {
  return dataIso(anno, mese, 1)
}

export function fineMese(anno: number, mese: number): string {
  return dataIso(anno, mese, new Date(Date.UTC(anno, mese, 0)).getUTCDate())
}

/**
 * I giorni da segnare per un'assenza dal… al…: si saltano domeniche e festivi e, se non richiesto, i sabati, come fa
 * Martina con le ferie. Al massimo un anno.
 */
export function giorniDaSegnare(dal: string, al: string, conSabato: boolean): string[] {
  const [a1, m1, g1] = dal.split('-').map(Number)
  const [a2, m2, g2] = al.split('-').map(Number)
  const inizio = Date.UTC(a1, m1 - 1, g1)
  const fine = Date.UTC(a2, m2 - 1, g2)
  if (!Number.isFinite(inizio) || !Number.isFinite(fine) || fine < inizio || fine - inizio > 366 * 86400000) return []
  const feste = new Map<number, Map<string, string>>()
  const giorni: string[] = []
  for (let t = inizio; t <= fine; t += 86400000) {
    const d = new Date(t)
    const anno = d.getUTCFullYear()
    const data = dataIso(anno, d.getUTCMonth() + 1, d.getUTCDate())
    if (!feste.has(anno)) feste.set(anno, festivi(anno))
    const settimana = d.getUTCDay()
    if (settimana === 0 || feste.get(anno)!.has(data)) continue
    if (settimana === 6 && !conSabato) continue
    giorni.push(data)
  }
  return giorni
}

// ---------------------------------------------------------------------------
// Il mese
// ---------------------------------------------------------------------------

export interface OraDelMese {
  personale_id: string
  data: string
  tipo: string
  ore: number | null
}

export interface RegolePaghe {
  /** Straordinari: dal lunedì al venerdì le ore oltre questa soglia; sabato, domenica e festivi tutte. */
  oreGiornata: number
  /** Buono pasto: giorni dal lunedì al venerdì non festivi con almeno queste ore. */
  oreBuonoPasto: number
}

export interface CellaPersona {
  /** Ore della colonna principale: lavori e magazzino, più l'ufficio se non ha una colonna a parte. */
  principale: number
  /** Ore della colonna Ufficio, se la persona ce l'ha. */
  ufficio: number
  /** Tutte le ore lavorate del giorno: base di straordinari e buoni pasto. */
  totale: number
  assenze: Assenza[]
  /** Parole delle assenze di giornata intera, quando nel giorno non ci sono ore: "FERIE". */
  parola: string
  /** Straordinario del giorno. */
  straordinario: number
  buonoPasto: boolean
}

export interface ColonnaPersona {
  persona: Pick<Persona, 'id' | 'nome' | 'cognome'>
  /** "MARCO", oppure "MARCO U." se due persone hanno lo stesso nome. */
  intestazione: string
  /** Ore d'ufficio in una colonna a parte: solo per chi nel mese ha sia ore d'ufficio sia altre ore. */
  ufficioSeparato: boolean
  celle: CellaPersona[]
  totaleOre: number
  straordinari: number
  buoniPasto: number
  /** Giorni interi e ore per tipo di assenza. */
  assenze: Partial<Record<string, { giorni: number; ore: number }>>
}

export interface MeseOre {
  anno: number
  mese: number
  giorni: Giorno[]
  colonne: ColonnaPersona[]
  /** Nota del giorno: permessi, assenze a ore e descrizioni ("Marco: permesso 0,5 h"). */
  note: string[]
  /** Cose da controllare prima di mandare il mese. */
  avvisi: string[]
  regole: RegolePaghe
}

const arrotonda = (n: number) => Math.round(n * 100) / 100

/**
 * Costruisce il mese. Le colonne sono le persone interne attive più chi, anche esterno o non più attivo, ha ore o
 * assenze nel mese, in ordine di cognome.
 */
export function calcolaMese(
  anno: number,
  mese: number,
  persone: Pick<Persona, 'id' | 'nome' | 'cognome' | 'attivo' | 'interno'>[],
  ore: OraDelMese[],
  assenze: Assenza[],
  regole: RegolePaghe,
): MeseOre {
  const giorni = giorniDelMese(anno, mese)
  const indice = new Map(giorni.map((g, i) => [g.data, i]))
  const conDati = new Set([...ore.map((o) => o.personale_id), ...assenze.map((a) => a.personale_id)])
  const scelte = ordinaPersone(persone.filter((p) => (p.attivo && p.interno) || conDati.has(p.id)))

  const nomi = new Map<string, number>()
  for (const p of scelte) nomi.set(p.nome.trim().toUpperCase(), (nomi.get(p.nome.trim().toUpperCase()) ?? 0) + 1)

  const note: string[][] = giorni.map(() => [])
  const avvisi: string[] = []

  const colonne = scelte.map((p): ColonnaPersona => {
    const nome = p.nome.trim().toUpperCase()
    const intestazione = (nomi.get(nome) ?? 0) > 1 && p.cognome ? `${nome} ${p.cognome.trim()[0].toUpperCase()}.` : nome
    const proprie = ore.filter((o) => o.personale_id === p.id && indice.has(o.data))
    const lavori = giorni.map(() => 0)
    const ufficio = giorni.map(() => 0)
    for (const o of proprie) {
      const i = indice.get(o.data)!
      if (o.tipo === 'ufficio') ufficio[i] += o.ore ?? 0
      else lavori[i] += o.ore ?? 0
    }
    const ufficioSeparato = ufficio.some((v) => v > 0) && lavori.some((v) => v > 0)
    const sueAssenze = assenze.filter((a) => a.personale_id === p.id && indice.has(a.data))
    const perTipo: ColonnaPersona['assenze'] = {}
    const nomeNota = intestazione === nome ? p.nome.trim() : `${p.nome.trim()} ${intestazione.slice(nome.length + 1)}`

    const celle = giorni.map((g, i): CellaPersona => {
      const totale = arrotonda(lavori[i] + ufficio[i])
      const delGiorno = sueAssenze.filter((a) => a.data === g.data)
      const intere = delGiorno.filter((a) => a.ore === null)
      for (const a of delGiorno) {
        const t = (perTipo[a.tipo] ??= { giorni: 0, ore: 0 })
        if (a.ore === null) t.giorni += 1
        else t.ore = arrotonda(t.ore + a.ore)
        // In nota le assenze che la cella non mostra: a ore, con una descrizione, o in un giorno con ore lavorate.
        // Per "altro" la descrizione è già la parola della cella.
        if (a.ore !== null || totale > 0 || (a.tipo !== 'altro' && a.descrizione?.trim())) note[i].push(`${nomeNota}: ${testoAssenza(a, true)}`)
      }
      if (intere.length > 0 && totale > 0)
        avvisi.push(
          `${[p.nome, p.cognome].filter(Boolean).join(' ')} il ${due(g.numero)}/${due(mese)}: ${intere
            .map((a) => testoAssenza(a, true))
            .join(' e ')} per tutta la giornata, ma ha ${testoOre(totale)} ore registrate.`,
        )
      const straordinario = totale <= 0 ? 0 : g.tipo === 'feriale' ? Math.max(0, arrotonda(totale - regole.oreGiornata)) : totale
      const buonoPasto = g.tipo === 'feriale' && totale > 0 && totale >= regole.oreBuonoPasto
      return {
        principale: arrotonda(ufficioSeparato ? lavori[i] : lavori[i] + ufficio[i]),
        ufficio: ufficioSeparato ? arrotonda(ufficio[i]) : 0,
        totale,
        assenze: delGiorno,
        parola: totale > 0 ? '' : intere.map(parolaAssenza).join(' / '),
        straordinario,
        buonoPasto,
      }
    })

    return {
      persona: { id: p.id, nome: p.nome, cognome: p.cognome },
      intestazione,
      ufficioSeparato,
      celle,
      totaleOre: arrotonda(celle.reduce((s, c) => s + c.totale, 0)),
      straordinari: arrotonda(celle.reduce((s, c) => s + c.straordinario, 0)),
      buoniPasto: celle.filter((c) => c.buonoPasto).length,
      assenze: perTipo,
    }
  })

  return { anno, mese, giorni, colonne, note: note.map((n) => n.join('; ')), avvisi, regole }
}

/** I tipi di assenza presenti nel mese, nell'ordine dell'elenco: servono a scegliere le righe di riepilogo. */
export function tipiPresenti(m: MeseOre): string[] {
  return TIPI_ASSENZA.map((t) => t.valore).filter((tipo) => m.colonne.some((c) => c.assenze[tipo]))
}

/** "3", "3 g e 4 h", "4 h": giorni interi e ore di un tipo di assenza. */
export function testoTotaleAssenza(t: { giorni: number; ore: number } | undefined): string {
  if (!t) return ''
  const parti: string[] = []
  if (t.giorni) parti.push(t.ore ? `${t.giorni} g` : String(t.giorni))
  if (t.ore) parti.push(`${testoOre(t.ore)} h`)
  return parti.join(' e ')
}

/** "ore-2026-12.xlsx" */
export function nomeFileMese(anno: number, mese: number): string {
  return `ore-${anno}-${due(mese)}.xlsx`
}

/** Il mese prima di quello indicato: { anno, mese }. */
export function mesePrecedente(anno: number, mese: number): { anno: number; mese: number } {
  return mese === 1 ? { anno: anno - 1, mese: 12 } : { anno, mese: mese - 1 }
}

export function meseSuccessivo(anno: number, mese: number): { anno: number; mese: number } {
  return mese === 12 ? { anno: anno + 1, mese: 1 } : { anno, mese: mese + 1 }
}

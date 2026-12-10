import { etichettaAssenza, MESI, TIPI_ASSENZA, type ColonnaPersona, type MeseOre } from './oreMese'
import { testoOre } from './rapportini'

// Riepilogo delle ore del mese per il commercialista: una riga per persona con ore, straordinari, buoni pasto e assenze.
// Testo per la mail (Gmail), per la copia e per il foglio da stampare.

export interface RigaCommercialista {
  id: string
  nome: string
  ore: number
  straordinari: number
  buoniPasto: number
  /** "Ferie: 2 giorni", "Permesso: 4 ore", "Altro (NO): 1 giorno". */
  assenze: string[]
}

function giorni(n: number): string {
  return n === 1 ? '1 giorno' : `${testoOre(n)} giorni`
}

function ore(n: number): string {
  return n === 1 ? '1 ora' : `${testoOre(n)} ore`
}

/** Giorni interi e ore di un tipo di assenza, a parole: "2 giorni e 4 ore". */
function quantitaAssenza(t: { giorni: number; ore: number }): string {
  return [t.giorni ? giorni(t.giorni) : '', t.ore ? ore(t.ore) : ''].filter(Boolean).join(' e ')
}

/** Le descrizioni delle assenze "altro" della persona nel mese, senza ripetizioni: "NO, visita". */
function descrizioniAltro(c: ColonnaPersona): string {
  const viste = new Set<string>()
  for (const cella of c.celle)
    for (const a of cella.assenze) {
      const d = a.tipo === 'altro' ? (a.descrizione ?? '').trim() : ''
      if (d) viste.add(d)
    }
  return [...viste].join(', ')
}

export function righeCommercialista(mese: MeseOre, nomi: Map<string, string>): RigaCommercialista[] {
  return mese.colonne.map((c) => ({
    id: c.persona.id,
    nome: nomi.get(c.persona.id) ?? [c.persona.cognome, c.persona.nome].filter(Boolean).join(' '),
    ore: c.totaleOre,
    straordinari: c.straordinari,
    buoniPasto: c.buoniPasto,
    assenze: TIPI_ASSENZA.flatMap(({ valore }) => {
      const t = c.assenze[valore]
      if (!t || (!t.giorni && !t.ore)) return []
      const altro = valore === 'altro' ? descrizioniAltro(c) : ''
      return [`${etichettaAssenza(valore)}${altro ? ` (${altro})` : ''}: ${quantitaAssenza(t)}`]
    }),
  }))
}

export function titoloMeseOre(mese: MeseOre): string {
  return `${MESI[mese.mese - 1].toLowerCase()} ${mese.anno}`
}

export function oggettoMailOre(mese: MeseOre): string {
  return `Idroservice: ore di ${titoloMeseOre(mese)} per le buste paga`
}

/** Le regole usate, scritte come nella pagina e nel file Excel. */
export function regoleOre(mese: MeseOre): string {
  return (
    `Straordinari: dal lunedì al venerdì le ore oltre ${testoOre(mese.regole.oreGiornata)} al giorno; il sabato, la domenica e i ` +
    `festivi tutte le ore. Buoni pasto: i giorni dal lunedì al venerdì con almeno ${testoOre(mese.regole.oreBuonoPasto)} ore lavorate.`
  )
}

/** Testo semplice, una persona per paragrafo: si legge bene in qualunque programma di posta. */
export function testoMailOre(mese: MeseOre, nomi: Map<string, string>): string {
  const righe: string[] = ['Buongiorno,', '', `le mandiamo il riepilogo delle ore di ${titoloMeseOre(mese)} per le buste paga.`, '']
  for (const r of righeCommercialista(mese, nomi)) {
    righe.push(r.nome.toUpperCase())
    if (r.ore > 0) {
      righe.push(`- Ore lavorate: ${testoOre(r.ore)}${r.straordinari > 0 ? `, di cui straordinari ${testoOre(r.straordinari)}` : ''}`)
      righe.push(`- Buoni pasto: ${r.buoniPasto}`)
    } else {
      righe.push('- Nessuna ora lavorata')
    }
    for (const a of r.assenze) righe.push(`- ${a}`)
    righe.push('')
  }
  righe.push(regoleOre(mese), '', 'Restiamo a disposizione per qualsiasi chiarimento.', '', 'Cordiali saluti', 'Idroservice s.r.l.')
  return righe.join('\n')
}

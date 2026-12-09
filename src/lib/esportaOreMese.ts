import { MESI, TIPI_ASSENZA, etichettaAssenza, nomeFileMese, testoTotaleAssenza, tipiPresenti, type Assenza, type MeseOre, type OraDelMese } from './oreMese'
import { testoOre } from './rapportini'

/** Una riga di ore con quello che serve al foglio Dettaglio. */
export interface OraDettaglioMese extends OraDelMese {
  entrata: string | null
  inizio_pausa: string | null
  fine_pausa: string | null
  uscita: string | null
  descrizione: string | null
  lavoro: { codice: string | null; titolo: string } | null
  rapportino: { numero: number } | null
}

const COLORE_FESTIVO = '#F4CCCC'
const COLORE_SABATO = '#E8EAED'
const ETICHETTE_ORE: Record<string, string> = { lavoro: 'Lavoro', magazzino: 'Magazzino', ufficio: 'Ufficio', altro: 'Altro' }

type Cella = {
  value?: string | number | Date | null
  type?: unknown
  format?: string
  fontWeight?: 'bold'
  align?: 'left' | 'center' | 'right'
  backgroundColor?: string
  columnSpan?: number
  wrap?: boolean
  bottomBorderStyle?: 'thin' | 'medium'
  topBorderStyle?: 'thin' | 'medium'
} | null

/** 0 = A, 25 = Z, 26 = AA. */
function lettera(indice: number): string {
  let n = indice + 1
  let testo = ''
  while (n > 0) {
    const resto = (n - 1) % 26
    testo = String.fromCharCode(65 + resto) + testo
    n = Math.floor((n - 1) / 26)
  }
  return testo
}

const ora = (t: string | null) => (t ? t.slice(0, 5) : '')

function dataExcel(data: string): Date {
  const [a, m, g] = data.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, g))
}

/**
 * Il file Excel del mese, con la griglia dell'Excel di Martina: un foglio con i giorni per righe e le persone per colonne
 * (Lavori e Ufficio dove servono), sotto straordinari (riga ex, scritta come somma delle ore in più di ogni giorno),
 * buoni pasto, totale delle ore e assenze; un secondo foglio con ogni riga di ore e ogni assenza, per i controlli.
 */
export async function esportaOreMese(mese: MeseOre, dettaglio: OraDettaglioMese[], assenze: Assenza[], nomi: Map<string, string>): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/universal')
  const titoloMese = `${MESI[mese.mese - 1]} ${mese.anno}`

  // Colonne: Data, Giorno, una o due per persona, Note.
  const posizione = new Map<string, number>()
  let colonna = 2
  for (const c of mese.colonne) {
    posizione.set(c.persona.id, colonna)
    colonna += c.ufficioSeparato ? 2 : 1
  }
  const colonnaNote = colonna
  const totaleColonne = colonnaNote + 1
  const vuota = (): Cella[] => Array<Cella>(totaleColonne).fill(null)

  const intestazione = vuota()
  intestazione[0] = { value: 'DATA', fontWeight: 'bold', align: 'center', bottomBorderStyle: 'thin' }
  intestazione[1] = { value: 'GIORNO', fontWeight: 'bold', align: 'center', bottomBorderStyle: 'thin' }
  const sotto = vuota()
  for (const c of mese.colonne) {
    const i = posizione.get(c.persona.id)!
    intestazione[i] = { value: c.intestazione, fontWeight: 'bold', align: 'center', columnSpan: c.ufficioSeparato ? 2 : undefined }
    if (c.ufficioSeparato) {
      sotto[i] = { value: 'LAVORI', fontWeight: 'bold', align: 'center', bottomBorderStyle: 'thin' }
      sotto[i + 1] = { value: 'UFFICIO', fontWeight: 'bold', align: 'center', bottomBorderStyle: 'thin' }
    } else sotto[i] = { value: '', bottomBorderStyle: 'thin' }
  }
  intestazione[colonnaNote] = { value: 'NOTE', fontWeight: 'bold', bottomBorderStyle: 'thin' }
  sotto[0] = { value: '', bottomBorderStyle: 'thin' }
  sotto[1] = { value: '', bottomBorderStyle: 'thin' }
  sotto[colonnaNote] = { value: '', bottomBorderStyle: 'thin' }

  // Righe dei giorni: dalla quarta (titolo, intestazione, sottotitoli).
  const primaRiga = 4
  const ultimaRiga = primaRiga + mese.giorni.length - 1
  const giorni = mese.giorni.map((g, n) => {
    const sfondo = g.tipo === 'festivo' ? COLORE_FESTIVO : g.tipo === 'sabato' ? COLORE_SABATO : undefined
    const riga: Cella[] = vuota().map(() => ({ value: null, backgroundColor: sfondo }))
    riga[0] = { value: dataExcel(g.data), type: Date, format: 'dd/mm/yyyy', align: 'center', backgroundColor: sfondo }
    riga[1] = { value: g.festa ? `${g.sigla} ${g.festa}` : g.sigla, backgroundColor: sfondo }
    for (const c of mese.colonne) {
      const i = posizione.get(c.persona.id)!
      const cella = c.celle[n]
      riga[i] = cella.principale
        ? { value: cella.principale, type: Number, align: 'center', backgroundColor: sfondo }
        : { value: cella.parola || null, align: 'center', backgroundColor: sfondo }
      if (c.ufficioSeparato)
        riga[i + 1] = { value: cella.ufficio || null, type: cella.ufficio ? Number : undefined, align: 'center', backgroundColor: sfondo }
    }
    riga[colonnaNote] = { value: mese.note[n] || null, backgroundColor: sfondo }
    return riga
  })

  // Righe di riepilogo sotto il mese, come nell'Excel di Martina.
  const riepilogo = (etichetta: string, valore: (c: MeseOre['colonne'][number], i: number) => Cella, prima = false): Cella[] => {
    const bordo = prima ? ('medium' as const) : undefined
    const riga = vuota()
    // Le celle coperte da un columnSpan devono restare vuote (null).
    riga[0] = { value: etichetta, fontWeight: 'bold', columnSpan: 2, topBorderStyle: bordo }
    for (const c of mese.colonne) {
      const i = posizione.get(c.persona.id)!
      const cella = valore(c, i) ?? (prima ? { value: null } : null)
      riga[i] = cella ? { ...cella, align: 'center', topBorderStyle: bordo, columnSpan: c.ufficioSeparato ? 2 : undefined } : null
    }
    if (prima) riga[colonnaNote] = { value: null, topBorderStyle: 'medium' }
    return riga
  }
  const righeRiepilogo: Cella[][] = [
    riepilogo(
      'ex',
      (c) => {
        const parti = c.celle.map((x) => x.straordinario).filter((v) => v > 0)
        // Le formule si scrivono senza "=" davanti, come le vuole il file .xlsx.
        if (parti.length > 1) return { value: parti.join('+'), type: 'Formula' }
        return { value: parti[0] ?? 0, type: Number }
      },
      true,
    ),
    riepilogo('Buoni pasto', (c) => ({ value: c.buoniPasto, type: Number })),
    riepilogo('Totale ore', (c, i) => ({
      value: `SUM(${lettera(i)}${primaRiga}:${lettera(c.ufficioSeparato ? i + 1 : i)}${ultimaRiga})`,
      type: 'Formula',
    })),
    ...tipiPresenti(mese).map((tipo) =>
      riepilogo(tipo === 'permesso' ? 'Permessi (ore)' : etichettaAssenza(tipo), (c) => {
        const t = c.assenze[tipo]
        if (!t) return null
        if (tipo === 'permesso') return { value: t.ore, type: Number }
        return t.ore ? { value: testoTotaleAssenza(t) } : { value: t.giorni, type: Number }
      }),
    ),
  ]

  const regole = vuota()
  regole[0] = {
    value:
      `Straordinari (ex): dal lunedì al venerdì le ore oltre ${testoOre(mese.regole.oreGiornata)} al giorno; il sabato, la domenica e i festivi tutte le ore. ` +
      `Buoni pasto: i giorni dal lunedì al venerdì con almeno ${testoOre(mese.regole.oreBuonoPasto)} ore. ` +
      'Le assenze si contano in giorni, con le ore quando sono a ore. Preparato dal gestionale Idroservice.',
    columnSpan: totaleColonne,
    wrap: true,
  }

  const titolo = vuota()
  titolo[0] = { value: `ORE DI ${titoloMese.toUpperCase()}`, fontWeight: 'bold', columnSpan: totaleColonne }

  const foglioMese = [titolo, intestazione, sotto, ...giorni, ...righeRiepilogo, vuota(), regole]

  // Secondo foglio: ogni riga di ore e ogni assenza, per data e persona.
  const nome = (id: string) => nomi.get(id) ?? 'Persona non trovata'
  type RigaDettaglio = { data: string; persona: string; celle: Cella[] }
  const righeDettaglio: RigaDettaglio[] = [
    ...dettaglio.map((o) => ({
      data: o.data,
      persona: nome(o.personale_id),
      celle: [
        { value: dataExcel(o.data), type: Date, format: 'dd/mm/yyyy' },
        { value: nome(o.personale_id) },
        { value: ETICHETTE_ORE[o.tipo] ?? o.tipo },
        { value: o.lavoro ? [o.lavoro.codice, o.lavoro.titolo].filter(Boolean).join(' ') : null },
        o.rapportino ? { value: o.rapportino.numero, type: Number } : null,
        { value: ora(o.entrata) || null },
        { value: o.inizio_pausa ? `${ora(o.inizio_pausa)}-${ora(o.fine_pausa)}` : null },
        { value: ora(o.uscita) || null },
        o.ore === null ? null : { value: o.ore, type: Number },
        { value: o.descrizione },
      ] as Cella[],
    })),
    ...assenze.map((a) => ({
      data: a.data,
      persona: nome(a.personale_id),
      celle: [
        { value: dataExcel(a.data), type: Date, format: 'dd/mm/yyyy' },
        { value: nome(a.personale_id) },
        { value: TIPI_ASSENZA.find((t) => t.valore === a.tipo)?.etichetta ?? a.tipo },
        null,
        null,
        null,
        null,
        null,
        a.ore === null ? { value: 'Giornata' } : { value: a.ore, type: Number },
        { value: a.descrizione },
      ] as Cella[],
    })),
  ].sort((x, y) => x.data.localeCompare(y.data) || x.persona.localeCompare(y.persona, 'it'))
  const intestazioneDettaglio = ['Data', 'Persona', 'Tipo', 'Lavoro', 'Rapportino', 'Entrata', 'Pausa', 'Uscita', 'Ore', 'Descrizione'].map(
    (t): Cella => ({ value: t, fontWeight: 'bold' }),
  )

  const blob = await writeXlsxFile([
    {
      sheet: titoloMese,
      // I tipi della libreria non conoscono tutte le proprietà delle celle usate qui (bordi, formule).
      data: foglioMese as never,
      columns: [
        { width: 11 },
        { width: 16 },
        ...mese.colonne.flatMap((c) => (c.ufficioSeparato ? [{ width: 10 }, { width: 10 }] : [{ width: 12 }])),
        { width: 60 },
      ],
      stickyRowsCount: 3,
      stickyColumnsCount: 2,
    },
    {
      sheet: 'Dettaglio',
      data: [intestazioneDettaglio, ...righeDettaglio.map((r) => r.celle)] as never,
      columns: [{ width: 11 }, { width: 22 }, { width: 11 }, { width: 40 }, { width: 11 }, { width: 8 }, { width: 12 }, { width: 8 }, { width: 7 }, { width: 40 }],
      stickyRowsCount: 1,
    },
  ]).toBlob()

  const indirizzo = URL.createObjectURL(blob)
  const collegamento = document.createElement('a')
  collegamento.href = indirizzo
  collegamento.download = nomeFileMese(mese.anno, mese.mese)
  document.body.append(collegamento)
  collegamento.click()
  collegamento.remove()
  setTimeout(() => URL.revokeObjectURL(indirizzo), 1000)
}

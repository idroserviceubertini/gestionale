import { formattaData, formattaEuro } from './formato'

// Riepilogo degli extra di un lavoro da mandare al cliente: testo per la mail (Gmail) e dati per la stampa in PDF.

export interface VoceDaEsportare {
  id: string
  data: string
  descrizione: string
  importo: number
  quantita: number | null
  unita_misura: string | null
  prezzo_unitario: number | null
  ore: number | null
  operai: number | null
  tariffa_oraria: number | null
  rapportino: { numero: number; data: string | null } | null
}

/** Cosa entra nel riepilogo, oltre a descrizione e importo che ci sono sempre. */
export interface OpzioniEsportazione {
  data: boolean
  dettaglio: boolean
  prezzi: boolean
  rapportino: boolean
  preventivo: boolean
}

export const OPZIONI_INIZIALI: OpzioniEsportazione = {
  data: true,
  dettaglio: true,
  prezzi: true,
  rapportino: false,
  preventivo: true,
}

export interface DatiRiepilogo {
  tipo: string
  codice: string
  titolo: string
  luogo: string
  aPreventivo: boolean
  preventivo: number | null
  /** Nome nel saluto: il referente, se c'è, altrimenti il cliente. */
  saluto: string
  /** Cliente come è registrato: va sul foglio stampato. */
  cliente: string
  voci: VoceDaEsportare[]
  opzioni: OpzioniEsportazione
}

const numero = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })

/** "5 pz a 80,00 €" e "4 ore per 2 operai a 30,00 € l'ora", uniti con "+" se ci sono tutti e due. */
export function dettaglioVoce(v: VoceDaEsportare, conPrezzi: boolean): string {
  const parti: string[] = []
  if (v.quantita !== null) {
    let testo = `${numero.format(v.quantita)} ${v.unita_misura ?? ''}`.trim()
    if (conPrezzi && v.prezzo_unitario !== null) testo += ` a ${formattaEuro(v.prezzo_unitario)}`
    parti.push(testo)
  }
  if (v.ore !== null) {
    let testo = `${numero.format(v.ore)} ${v.ore === 1 ? 'ora' : 'ore'}`
    if (v.operai && v.operai > 1) testo += ` per ${v.operai} operai`
    if (conPrezzi && v.tariffa_oraria !== null) testo += ` a ${formattaEuro(v.tariffa_oraria)} l'ora`
    parti.push(testo)
  }
  return parti.join(' + ')
}

export function riferimentoRapportino(v: VoceDaEsportare): string {
  if (!v.rapportino) return ''
  const data = v.rapportino.data ? ` del ${formattaData(v.rapportino.data)}` : ''
  return `Rapportino n. ${v.rapportino.numero}${data}`
}

export function totaleVoci(voci: VoceDaEsportare[]): number {
  return Math.round(voci.reduce((somma, v) => somma + v.importo, 0) * 100) / 100
}

/** Il preventivo entra solo se c'è un importo e la casella è spuntata. */
export function preventivoDaMostrare(d: DatiRiepilogo): number | null {
  return d.opzioni.preventivo && d.preventivo !== null ? d.preventivo : null
}

export function oggettoMail(d: DatiRiepilogo): string {
  return `Riepilogo extra ${d.tipo === 'intervento' ? "dell'intervento" : 'del cantiere'} ${d.codice} ${d.titolo}`.trim()
}

/** Testo semplice, una voce per paragrafo: si legge bene in qualunque programma di posta. */
export function testoMail(d: DatiRiepilogo): string {
  const totale = totaleVoci(d.voci)
  const preventivo = preventivoDaMostrare(d)
  const lavoro = `${d.tipo === 'intervento' ? "l'intervento" : 'il cantiere'} ${d.codice} "${d.titolo}"${d.luogo ? `, ${d.luogo}` : ''}`
  const righe: string[] = [
    `Gentile ${d.saluto},`,
    '',
    `le inviamo il riepilogo degli extra${d.aPreventivo ? ' fuori preventivo' : ''} per ${lavoro}.`,
    '',
  ]

  if (preventivo !== null) {
    righe.push(`Preventivo: ${formattaEuro(preventivo)}`, `Extra: ${formattaEuro(totale)}`, `Totale: ${formattaEuro(preventivo + totale)}`)
  } else {
    righe.push(`Totale extra: ${formattaEuro(totale)}`)
  }
  righe.push('', 'Dettaglio degli extra:', '')

  for (const v of d.voci) {
    const testa = d.opzioni.data ? `${formattaData(v.data)}, ${v.descrizione}` : v.descrizione
    righe.push(`- ${testa}: ${formattaEuro(v.importo)}`)
    const sotto = [d.opzioni.dettaglio ? dettaglioVoce(v, d.opzioni.prezzi) : '', d.opzioni.rapportino ? riferimentoRapportino(v) : '']
      .filter(Boolean)
      .join('. ')
    if (sotto) righe.push(`  ${sotto}`)
  }

  righe.push(
    '',
    'Tutti gli importi sono IVA esclusa.',
    '',
    'Restiamo a disposizione per qualsiasi chiarimento.',
    '',
    'Cordiali saluti',
    'Idroservice s.r.l.',
  )
  return righe.join('\n')
}

/** Oltre questa lunghezza Gmail può rifiutare il link: il testo si copia e si incolla nella mail. */
export const LUNGHEZZA_MASSIMA_LINK = 7000

/** Link che apre Gmail con una mail nuova già compilata, con l'account Google già aperto nel browser. */
export function linkGmail(destinatario: string | null, oggetto: string, testo: string): string {
  const parametri = new URLSearchParams({ view: 'cm', fs: '1' })
  if (destinatario) parametri.set('to', destinatario)
  parametri.set('su', oggetto)
  if (testo) parametri.set('body', testo)
  // URLSearchParams scrive gli spazi come "+": Gmail li capisce, ma %20 è più sicuro anche nel corpo.
  return `https://mail.google.com/mail/?${parametri.toString().replace(/\+/g, '%20')}`
}

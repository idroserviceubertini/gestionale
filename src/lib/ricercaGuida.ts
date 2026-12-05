// Ricerca nella Guida: divide ogni pagina in sezioni (una per titolo) e cerca le parole nel titolo e nel testo.
// Tutto nel browser: le pagine sono poche e già caricate con l'app.

export interface SezioneGuida {
  /** Pagina della guida, per esempio "uso/06-magazzino". */
  slug: string
  /** Titolo della pagina. */
  pagina: string
  /** Gruppo dell'indice: "uso", "tecnica", "consegne" o vuoto per la pagina iniziale. */
  gruppo: string
  /** Titoli dal livello 2 in giù che portano a questa sezione, l'ultimo è il suo. Vuoto per l'inizio della pagina. */
  titoli: string[]
  /** Ancora del titolo (vuota per l'inizio della pagina). */
  ancora: string
  /** Testo della sezione senza la formattazione Markdown. */
  testo: string
}

export interface Risultato {
  sezione: SezioneGuida
  punteggio: number
  estratto: string
}

/** Ancora di un titolo, come la calcola GitHub: così i link funzionano sia nell'app sia nel repository. */
export function ancoraTitolo(titolo: string): string {
  return titolo
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')
}

/** Toglie la formattazione Markdown da una riga di testo o da un titolo. */
export function testoSemplice(riga: string): string {
  return riga
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|[.,;:!?)]|$)/g, '$1$2')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/, '')
    .replace(/^\s*>\s?/, '')
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/, '')
    .replace(/\s*\|\s*/g, ' · ')
    .replace(/^ · | · $/g, '')
    .trim()
}

/** Divide una pagina della guida in sezioni, una per ogni titolo di livello 2, 3 o 4. */
export function sezioniDi(slug: string, pagina: string, gruppo: string, markdown: string): SezioneGuida[] {
  const sezioni: SezioneGuida[] = []
  const usate = new Map<string, number>()
  let corrente: SezioneGuida = { slug, pagina, gruppo, titoli: [], ancora: '', testo: '' }
  const percorso: string[] = []
  let codice = false
  const righe: string[] = []

  const chiudi = () => {
    corrente.testo = righe.join(' ').replace(/\s+/g, ' ').trim()
    if (corrente.testo || corrente.titoli.length > 0) sezioni.push(corrente)
    righe.length = 0
  }

  for (const riga of markdown.split('\n')) {
    if (/^\s*```/.test(riga)) {
      codice = !codice
      continue
    }
    const titolo = codice ? null : riga.match(/^(#{1,4})\s+(.+?)\s*#*\s*$/)
    if (titolo && titolo[1].length === 1) continue
    if (titolo) {
      chiudi()
      const livello = titolo[1].length
      const testo = testoSemplice(titolo[2])
      percorso.length = livello - 2
      percorso[livello - 2] = testo
      let ancora = ancoraTitolo(testo)
      const volte = usate.get(ancora) ?? 0
      usate.set(ancora, volte + 1)
      if (volte > 0) ancora = `${ancora}-${volte}`
      corrente = { slug, pagina, gruppo, titoli: percorso.filter(Boolean), ancora, testo: '' }
      continue
    }
    const pulita = codice ? riga.trim() : testoSemplice(riga)
    if (pulita) righe.push(pulita)
  }
  chiudi()
  return sezioni
}

/** Minuscole e senza accenti, carattere per carattere: le posizioni restano quelle del testo originale. */
export function normalizza(testo: string): string {
  let risultato = ''
  for (const c of testo) {
    const n = c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    risultato += n.length === c.length ? n : c
  }
  return risultato
}

// Parole troppo comuni per aiutare la ricerca: si ignorano, a meno che non si cerchi solo quelle.
const PAROLE_VUOTE = new Set(
  'a ad ai al alla alle allo agli che chi ci come con da dal dalla dalle dei del della delle dello degli di e ed fra gli i il in la le lo ma ne nei nel nella nelle non o per se si su sul sulla tra un una uno'.split(' '),
)

export function paroleDi(ricerca: string): string[] {
  const parole = [...new Set(normalizza(ricerca).split(/[^\p{L}\p{N}]+/u).filter((p) => p.length > 0))]
  const utili = parole.filter((p) => !PAROLE_VUOTE.has(p))
  return utili.length > 0 ? utili : parole
}

function conta(testo: string, parola: string): number {
  let n = 0
  for (let i = testo.indexOf(parola); i !== -1 && n < 5; i = testo.indexOf(parola, i + parola.length)) n++
  return n
}

const LUNGHEZZA_ESTRATTO = 220

/** Un pezzo del testo attorno alla prima parola trovata. */
function estrattoDi(testo: string, testoNormale: string, parole: string[]): string {
  if (testo.length <= LUNGHEZZA_ESTRATTO) return testo
  const posizioni = parole.map((p) => testoNormale.indexOf(p)).filter((i) => i >= 0)
  const prima = posizioni.length > 0 ? Math.min(...posizioni) : 0
  let inizio = Math.max(0, prima - 60)
  if (inizio > 0) {
    const spazio = testo.indexOf(' ', inizio)
    inizio = spazio >= 0 && spazio < prima ? spazio + 1 : inizio
  }
  let fine = Math.min(testo.length, inizio + LUNGHEZZA_ESTRATTO)
  if (fine < testo.length) {
    const spazio = testo.lastIndexOf(' ', fine)
    if (spazio > prima) fine = spazio
  }
  return `${inizio > 0 ? '… ' : ''}${testo.slice(inizio, fine)}${fine < testo.length ? ' …' : ''}`
}

/**
 * Le sezioni che contengono tutte le parole cercate (anche a metà: "abbin" trova "abbinare"), dalla più utile.
 * Conta di più una parola nel titolo della sezione, poi nel titolo della pagina, poi nel testo; le pagine "Come si usa" vengono prima.
 * Le parole comuni (di, la, in...) non contano.
 */
export function cercaNellaGuida(sezioni: SezioneGuida[], ricerca: string, massimo = 30): Risultato[] {
  const parole = paroleDi(ricerca)
  if (parole.length === 0) return []
  const risultati: Risultato[] = []
  for (const sezione of sezioni) {
    const titolo = normalizza(sezione.titoli.join(' '))
    const pagina = normalizza(sezione.pagina)
    const testo = normalizza(sezione.testo)
    let punteggio = 0
    let tutte = true
    for (const parola of parole) {
      const nelTitolo = titolo.includes(parola)
      const nellaPagina = pagina.includes(parola)
      const nelTesto = conta(testo, parola)
      if (!nelTitolo && !nellaPagina && nelTesto === 0) {
        tutte = false
        break
      }
      punteggio += (nelTitolo ? 10 : 0) + (nellaPagina ? 4 : 0) + nelTesto
    }
    if (!tutte) continue
    // Le pagine per chi usa l'app vengono prima di quelle tecniche e delle consegne tra sviluppatori.
    if (sezione.gruppo === 'uso' || sezione.gruppo === '') punteggio += 3
    else punteggio /= 2
    if (sezione.titoli.length === 0 && punteggio < 10) punteggio -= 2
    risultati.push({ sezione, punteggio, estratto: estrattoDi(sezione.testo, testo, parole) })
  }
  return risultati.sort((a, b) => b.punteggio - a.punteggio).slice(0, massimo)
}

/** Divide un testo in pezzi, segnando quelli che corrispondono alle parole cercate, per evidenziarli. */
export function pezziEvidenziati(testo: string, parole: string[]): { testo: string; trovato: boolean }[] {
  const normale = normalizza(testo)
  const segni = new Array<boolean>(testo.length).fill(false)
  for (const parola of parole) {
    for (let i = normale.indexOf(parola); i !== -1; i = normale.indexOf(parola, i + parola.length)) {
      segni.fill(true, i, i + parola.length)
    }
  }
  const pezzi: { testo: string; trovato: boolean }[] = []
  for (let i = 0; i < testo.length; ) {
    let j = i
    while (j < testo.length && segni[j] === segni[i]) j++
    pezzi.push({ testo: testo.slice(i, j), trovato: segni[i] })
    i = j
  }
  return pezzi
}

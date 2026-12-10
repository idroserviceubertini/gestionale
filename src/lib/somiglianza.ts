import type { Articolo } from './articoli'
import type { CodiceFornitore } from './codiciFornitore'

// Somiglianza tra la descrizione di una riga di bolla o fattura e gli articoli del magazzino, per proporre prima gli
// articoli più vicini. Conta le parole in comune pesate per rarità: misure e codici (32X3, 3/4, 41.10.20) pesano di più,
// le parole che compaiono in tanti articoli (TUBO, RACCORDO) di meno. Un'abbreviazione vale quasi come la parola intera
// (RACC come RACCORDO, RID come RIDUZIONE). Dell'articolo contano descrizione, marca e codici dei fornitori.

const VUOTE = new Set([
  'x',
  'di',
  'da',
  'per',
  'con',
  'e',
  'ed',
  'in',
  'a',
  'al',
  'del',
  'della',
  'th',
  'il',
  'la',
  'le',
  'lo',
  'gli',
  'tipo',
  'art',
  'cod',
  // Unità e sigle che si trovano dappertutto e non dicono che articolo è.
  'mm',
  'cm',
  'mt',
  'ml',
  'pz',
  'nr',
  'kg',
  'lt',
  'sp',
])

/** Le parole di un testo, senza accenti e maiuscole: i numeri con il punto o la virgola restano interi (41.10.20, 0,5). */
export function gettoni(testo: string): string[] {
  const t = testo
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/^th\//, '')
    .replace(/(\d)[.,](?=\d)/g, '$1\u0001')
    .replace(/[.,]/g, ' ')
    .replace(/\u0001/g, '.')
    .replace(/([a-z])\/(?=[a-z])/g, '$1 ')
  const parole = t
    .split(/[\s\-+()[\]{}*;:'"`°ø#!?=_|\\<>&]+/)
    .map((p) => p.replace(/^\/+|\/+$/g, '').replace(/^x(?=\d)/, ''))
    .filter((p) => p && !VUOTE.has(p) && (p.length >= 2 || /\d/.test(p)))
  return [...new Set(parole)]
}

const soloLettere = (p: string) => /^[a-z]+$/.test(p)
const senzaPunti = (p: string) => p.replace(/\./g, '')

interface Voce {
  articolo: Articolo
  gettoni: string[]
  peso: number
}

export interface IndiceSomiglianza {
  voci: Voce[]
  pesi: Map<string, number>
  /** Peso di una parola che nessun articolo ha: conta meno, perché nessun articolo può averla in comune. */
  pesoIgnota: number
}

/** Pesi delle parole e parole di ogni materiale attivo: si calcola una volta per tutte le righe. */
export function indiceSomiglianza(articoli: Articolo[], codici: CodiceFornitore[]): IndiceSomiglianza {
  const codiciDi = new Map<string, string[]>()
  for (const c of codici) codiciDi.set(c.articolo_id, [...(codiciDi.get(c.articolo_id) ?? []), c.codice])
  const materiali = articoli.filter((a) => a.tipo === 'materiale' && a.attivo)
  const elenco = materiali.map((articolo) => ({
    articolo,
    gettoni: gettoni([articolo.descrizione, articolo.marca ?? '', ...(codiciDi.get(articolo.id) ?? [])].join(' ')),
  }))
  const frequenza = new Map<string, number>()
  for (const v of elenco) for (const p of v.gettoni) frequenza.set(p, (frequenza.get(p) ?? 0) + 1)
  const n = Math.max(elenco.length, 1)
  const pesi = new Map<string, number>()
  for (const [p, f] of frequenza) pesi.set(p, Math.log(1 + n / f) * (/\d/.test(p) ? 1.5 : 1))
  const voci = elenco.map((v) => ({ ...v, peso: v.gettoni.reduce((s, p) => s + (pesi.get(p) ?? 0), 0) }))
  return { voci, pesi, pesoIgnota: Math.log(1 + n) * 0.5 }
}

export interface Somiglianza {
  /** Da 0 a 1. */
  valore: number
  /** Parole della riga trovate nell'articolo, dalla più pesante. */
  comuni: string[]
}

/** Quanto l'articolo somiglia alla riga: parole della riga trovate nell'articolo, e parole dell'articolo trovate nella riga. */
export function somiglianza(riga: string[], voce: Voce, indice: IndiceSomiglianza): Somiglianza {
  if (riga.length === 0 || voce.gettoni.length === 0) return { valore: 0, comuni: [] }
  const delArticolo = new Set(voce.gettoni)
  const numeriArticolo = new Set(voce.gettoni.filter((p) => /\d/.test(p)).map(senzaPunti))
  let totale = 0
  let trovato = 0
  const comuni: { parola: string; peso: number }[] = []
  for (const p of riga) {
    const peso = indice.pesi.get(p) ?? indice.pesoIgnota
    totale += peso
    let quanto = 0
    if (delArticolo.has(p)) quanto = 1
    else if (/\d/.test(p)) quanto = numeriArticolo.has(senzaPunti(p)) ? 1 : 0
    else if (p.length >= 3 && soloLettere(p))
      for (const a of voce.gettoni)
        if (a.length >= 3 && soloLettere(a) && (a.startsWith(p) || p.startsWith(a))) {
          quanto = 0.8
          break
        }
    if (quanto > 0) {
      trovato += peso * quanto
      comuni.push({ parola: p, peso })
    }
  }
  // Solo numeri corti in comune (3, 50) non bastano: ci vuole una parola, una misura (32X3, 3/4) o un codice.
  if (trovato === 0 || totale === 0 || !comuni.some((c) => /[a-z/.]/.test(c.parola) || c.parola.length >= 3))
    return { valore: 0, comuni: [] }
  const perRiga = trovato / totale
  const perArticolo = Math.min(1, trovato / Math.max(voce.peso, trovato))
  return {
    valore: 0.65 * perRiga + 0.35 * perArticolo,
    comuni: comuni.sort((x, y) => y.peso - x.peso).map((c) => c.parola),
  }
}

/** Gli articoli più simili alla descrizione (e al codice) di una riga, dal più simile. */
export function piuSimili(
  testo: string,
  indice: IndiceSomiglianza,
  minimo = 0.3,
  quanti = 8,
): { articolo: Articolo; somiglianza: Somiglianza }[] {
  const riga = gettoni(testo)
  return indice.voci
    .map((voce) => ({ articolo: voce.articolo, somiglianza: somiglianza(riga, voce, indice) }))
    .filter((r) => r.somiglianza.valore >= minimo)
    .sort((x, y) => y.somiglianza.valore - x.somiglianza.valore)
    .slice(0, quanti)
}

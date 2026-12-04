// Codice a barre Code 128, quello delle etichette di magazzino che il TC22 legge.
// Solo cifre in numero pari (i codici di 8 cifre): set C, due cifre per simbolo, barre più larghe e più facili da leggere.
// Il resto: set B (caratteri ASCII da 32 a 126). Ogni simbolo sono 6 larghezze (barra, spazio, barra…) che sommano 11.

const SIMBOLI = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232',
]
const STOP = '2331112'
const INIZIO_B = 104
const INIZIO_C = 105

/** Margine bianco prima e dopo le barre, in moduli: senza, il lettore non trova l'inizio. */
export const MARGINE_MODULI = 10

/** I valori dei simboli, con inizio e controllo; null se il testo ha caratteri fuori dal Code 128. */
export function simboliCode128(testo: string): number[] | null {
  if (!testo) return null
  let valori: number[]
  if (/^(\d\d)+$/.test(testo)) {
    valori = [INIZIO_C]
    for (let i = 0; i < testo.length; i += 2) valori.push(Number(testo.slice(i, i + 2)))
  } else {
    if (![...testo].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126)) return null
    valori = [INIZIO_B, ...[...testo].map((c) => c.charCodeAt(0) - 32)]
  }
  const controllo = valori.reduce((somma, v, i) => somma + v * Math.max(i, 1), 0) % 103
  return [...valori, controllo]
}

/** Le barre come [inizio, larghezza] in moduli, margini compresi, e la larghezza totale. */
export function barreCode128(testo: string): { barre: [number, number][]; moduli: number } | null {
  const simboli = simboliCode128(testo)
  if (!simboli) return null
  const larghezze = [...simboli.map((v) => SIMBOLI[v]).join(''), ...STOP].map(Number)
  const barre: [number, number][] = []
  let x = MARGINE_MODULI
  larghezze.forEach((l, i) => {
    if (i % 2 === 0) barre.push([x, l])
    x += l
  })
  return { barre, moduli: x + MARGINE_MODULI }
}

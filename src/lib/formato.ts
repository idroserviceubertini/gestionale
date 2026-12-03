const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })
const dataEstesa = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** 40 diventa "40,00 €". */
export function formattaEuro(valore: number): string {
  return euro.format(valore)
}

/** Data per esteso con la maiuscola iniziale, per esempio "Giovedì 3 dicembre 2026". */
export function formattaDataEstesa(data: Date): string {
  const testo = dataEstesa.format(data)
  return testo.charAt(0).toUpperCase() + testo.slice(1)
}

/** Saluto in base all'ora del giorno. */
export function saluto(data: Date): string {
  const ora = data.getHours()
  if (ora < 13) return 'Buongiorno'
  if (ora < 18) return 'Buon pomeriggio'
  return 'Buonasera'
}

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

const dataBreve = new Intl.DateTimeFormat('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
const dataOra = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** "2026-12-03" diventa "03/12/2026". Le date senza ora si leggono come giorno locale. */
export function formattaData(valore: string): string {
  const data = /^\d{4}-\d{2}-\d{2}$/.test(valore) ? new Date(`${valore}T00:00:00`) : new Date(valore)
  return dataBreve.format(data)
}

/** Data e ora di un salvataggio, per esempio "03/12/2026, 14:05". */
export function formattaDataOra(valore: string): string {
  return dataOra.format(new Date(valore))
}

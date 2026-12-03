import { etichettaCategoria, type Cliente } from './clienti'

interface ColonnaExport {
  intestazione: string
  larghezza: number
  valore: (c: Cliente) => string | null
}

// Le intestazioni coincidono con quelle che l'import riconosce da solo: il file esportato,
// modificato in Excel, si può reimportare per aggiornare i clienti in massa.
export const COLONNE_EXPORT: ColonnaExport[] = [
  { intestazione: 'Denominazione', larghezza: 36, valore: (c) => c.denominazione },
  { intestazione: 'Categoria', larghezza: 26, valore: (c) => etichettaCategoria(c.categoria) },
  { intestazione: 'Referente', larghezza: 22, valore: (c) => c.referente },
  { intestazione: 'Partita IVA', larghezza: 14, valore: (c) => c.partita_iva },
  { intestazione: 'Codice fiscale', larghezza: 19, valore: (c) => c.codice_fiscale },
  { intestazione: 'Indirizzo', larghezza: 30, valore: (c) => c.indirizzo },
  { intestazione: 'CAP', larghezza: 8, valore: (c) => c.cap },
  { intestazione: 'Comune', larghezza: 22, valore: (c) => c.comune },
  { intestazione: 'Provincia', larghezza: 10, valore: (c) => c.provincia },
  { intestazione: 'Telefono', larghezza: 15, valore: (c) => c.telefono },
  { intestazione: 'Cellulare', larghezza: 15, valore: (c) => c.cellulare },
  { intestazione: 'Email', larghezza: 30, valore: (c) => c.email },
  { intestazione: 'PEC', larghezza: 30, valore: (c) => c.pec },
  { intestazione: 'Note', larghezza: 40, valore: (c) => c.note },
  { intestazione: 'Archiviato', larghezza: 11, valore: (c) => (c.archiviato ? 'Sì' : 'No') },
  { intestazione: 'Codice esterno', larghezza: 15, valore: (c) => c.codice_esterno },
  { intestazione: 'ID gestionale', larghezza: 38, valore: (c) => c.id },
]

function scarica(blob: Blob, nomeFile: string) {
  const indirizzo = URL.createObjectURL(blob)
  const collegamento = document.createElement('a')
  collegamento.href = indirizzo
  collegamento.download = nomeFile
  document.body.append(collegamento)
  collegamento.click()
  collegamento.remove()
  setTimeout(() => URL.revokeObjectURL(indirizzo), 1000)
}

/** Scarica i clienti indicati in un file Excel, nell'ordine in cui arrivano. */
export async function esportaClienti(clienti: Cliente[], nomeFile: string): Promise<void> {
  // La libreria si scarica solo quando serve, per non appesantire l'avvio dell'app.
  const { default: writeXlsxFile } = await import('write-excel-file/universal')
  const intestazioni = COLONNE_EXPORT.map((colonna) => ({ value: colonna.intestazione, fontWeight: 'bold' as const }))
  const righe = clienti.map((c) => COLONNE_EXPORT.map((colonna) => colonna.valore(c)))
  const blob = await writeXlsxFile([intestazioni, ...righe], {
    sheet: 'Clienti',
    columns: COLONNE_EXPORT.map((colonna) => ({ width: colonna.larghezza })),
    stickyRowsCount: 1,
  }).toBlob()
  scarica(blob, nomeFile)
}

/** "clienti-2026-12-03.xlsx" */
export function nomeFileExport(oggi = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `clienti-${oggi.getFullYear()}-${p(oggi.getMonth() + 1)}-${p(oggi.getDate())}.xlsx`
}

import { etichettaTipoArticolo, type Articolo } from './articoli'
import { unisciCodici, type CodiceFornitore } from './codiciFornitore'
import type { Fornitore } from './fornitori'
import { COLONNE_CARICHI } from './importCarichi'

interface ColonnaExport {
  intestazione: string
  larghezza: number
  valore: (a: Articolo) => string | number | null
  /** Formato Excel dei numeri. */
  formato?: string
}

// Le intestazioni coincidono con quelle che l'import riconosce da solo: il file esportato, modificato in Excel,
// si reimporta per aggiornare prezzi e dati. Fa fede il codice. "Giacenza" è solo da leggere; per l'inventario
// si scrive la quantità in "Giacenza contata".
export const COLONNE_EXPORT_ARTICOLI: ColonnaExport[] = [
  { intestazione: 'Codice', larghezza: 18, valore: (a) => a.codice },
  { intestazione: 'Tipo', larghezza: 12, valore: (a) => etichettaTipoArticolo(a.tipo) },
  { intestazione: 'Descrizione', larghezza: 48, valore: (a) => a.descrizione },
  { intestazione: 'Marca', larghezza: 14, valore: (a) => a.marca },
  { intestazione: 'Unità di misura', larghezza: 10, valore: (a) => a.unita_misura },
  { intestazione: 'Fornitore', larghezza: 18, valore: (a) => a.fornitore },
  { intestazione: 'Costo netto', larghezza: 12, valore: (a) => a.costo_acquisto, formato: '#,##0.00##' },
  { intestazione: 'Ricarico %', larghezza: 11, valore: (a) => a.ricarico_proprio, formato: '0.####' },
  { intestazione: 'Prezzo di vendita', larghezza: 14, valore: (a) => a.prezzo_vendita, formato: '#,##0.00' },
  { intestazione: 'Ubicazione', larghezza: 14, valore: (a) => a.ubicazione },
  { intestazione: 'Scorta minima', larghezza: 10, valore: (a) => a.scorta_minima, formato: '0.###' },
  { intestazione: 'Giacenza', larghezza: 10, valore: (a) => a.giacenza, formato: '0.###' },
  { intestazione: 'Giacenza contata', larghezza: 12, valore: () => null, formato: '0.###' },
  { intestazione: 'Attivo', larghezza: 8, valore: (a) => (a.attivo ? 'Sì' : 'No') },
  { intestazione: 'Note', larghezza: 40, valore: (a) => a.note },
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

interface DatiCodici {
  /** I fornitori attivi: uno per colonna, "Codici EDIF", "Codici AEF"… */
  fornitori: Pick<Fornitore, 'id' | 'denominazione'>[]
  codici: CodiceFornitore[]
}

/**
 * Scarica gli articoli indicati in un file Excel, nell'ordine in cui arrivano. Dopo "Fornitore" c'è una colonna di codici
 * per ogni fornitore, più codici separati da " / ". Il secondo foglio, "Carichi", è vuoto: si compila con le righe di bolle
 * e fatture (anche con l'IA) e si carica da Magazzino, Carica bolle e fatture.
 */
export async function esportaArticoli(articoli: Articolo[], nomeFile: string, { fornitori, codici }: DatiCodici): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/universal')
  const perArticolo = new Map<string, CodiceFornitore[]>()
  for (const c of codici) perArticolo.set(c.articolo_id, [...(perArticolo.get(c.articolo_id) ?? []), c])
  const colonneCodici: ColonnaExport[] = fornitori.map((f) => ({
    intestazione: `Codici ${f.denominazione}`,
    larghezza: 18,
    valore: (a) => {
      const elenco = (perArticolo.get(a.id) ?? []).filter((c) => c.fornitore_id === f.id).map((c) => c.codice)
      return elenco.length > 0 ? unisciCodici(elenco) : null
    },
  }))
  const posizione = COLONNE_EXPORT_ARTICOLI.findIndex((c) => c.intestazione === 'Fornitore') + 1
  const colonne = [...COLONNE_EXPORT_ARTICOLI.slice(0, posizione), ...colonneCodici, ...COLONNE_EXPORT_ARTICOLI.slice(posizione)]

  const grassetto = (testo: string) => ({ value: testo, fontWeight: 'bold' as const })
  const righe = articoli.map((a) =>
    colonne.map((c) => {
      const valore = c.valore(a)
      if (typeof valore === 'number') return { value: valore, type: Number, format: c.formato }
      return valore
    }),
  )
  const blob = await writeXlsxFile([
    {
      sheet: 'Articoli',
      data: [colonne.map((c) => grassetto(c.intestazione)), ...righe],
      columns: colonne.map((c) => ({ width: c.larghezza })),
      stickyRowsCount: 1,
    },
    {
      sheet: 'Carichi',
      data: [COLONNE_CARICHI.map((c) => grassetto(c.intestazione))],
      columns: COLONNE_CARICHI.map((c) => ({ width: c.larghezza })),
      stickyRowsCount: 1,
    },
  ]).toBlob()
  scarica(blob, nomeFile)
}

/** "articoli-2026-12-04.xlsx" */
export function nomeFileExportArticoli(oggi = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `articoli-${oggi.getFullYear()}-${p(oggi.getMonth() + 1)}-${p(oggi.getDate())}.xlsx`
}

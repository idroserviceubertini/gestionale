import { caricaDocumenti, personaDocumento, preavvisoDocumento, ultimiDocumenti } from './documentiPersonale'
import { caricaScadenze, collegamentoInTesto, oggiInTesto, situazione, type TipoScadenza } from './scadenze'

/**
 * Una riga dell'elenco delle scadenze: una scadenza della tabella `scadenze` (azienda, mezzi, clienti, attrezzature)
 * o l'ultimo documento di una persona che ha una data di scadenza (corsi, patentini, visite).
 */
export interface VoceScadenza {
  chiave: string
  origine: 'scadenza' | 'personale'
  id: string
  tipo: string
  ambito: string
  titolo: string
  data_scadenza: string
  giorni_preavviso: number
  /** Per le scadenze la ripetizione, per i documenti la validità del tipo. */
  ricorrenza_mesi: number | null
  ricorrenza_settimane: number | null
  fatta: boolean
  fatta_il: string | null
  ente: string | null
  note: string | null
  /** A cosa o a chi è collegata, in breve. */
  collegamento: string
  /** Dove si apre. */
  indirizzo: string
}

/** Scadenze e documenti del personale in un solo elenco, dalla data più vicina. */
export async function caricaVoci(tipi: TipoScadenza[], preavvisoPredefinito: number): Promise<VoceScadenza[]> {
  const [scadenze, documenti] = await Promise.all([caricaScadenze(), caricaDocumenti()])
  const perCodice = new Map(tipi.map((t) => [t.codice, t]))
  const voci: VoceScadenza[] = scadenze.map((s) => ({
    chiave: `s:${s.id}`,
    origine: 'scadenza',
    id: s.id,
    tipo: s.tipo,
    ambito: perCodice.get(s.tipo)?.ambito ?? 'azienda',
    titolo: s.titolo,
    data_scadenza: s.data_scadenza,
    giorni_preavviso: s.giorni_preavviso,
    ricorrenza_mesi: s.ricorrenza_mesi,
    ricorrenza_settimane: s.ricorrenza_settimane,
    fatta: s.fatta,
    fatta_il: s.fatta_il,
    ente: s.ente,
    note: s.note,
    collegamento: collegamentoInTesto(s),
    indirizzo: `/scadenze/${s.id}`,
  }))
  for (const d of ultimiDocumenti(documenti)) {
    if (!d.data_scadenza || (d.persona && !d.persona.attivo)) continue
    const tipo = perCodice.get(d.tipo)
    const nome = tipo?.nome ?? d.tipo
    voci.push({
      chiave: `p:${d.id}`,
      origine: 'personale',
      id: d.id,
      tipo: d.tipo,
      ambito: 'personale',
      titolo: d.descrizione ? `${nome} (${d.descrizione})` : nome,
      data_scadenza: d.data_scadenza,
      giorni_preavviso: preavvisoDocumento(d, tipo, preavvisoPredefinito),
      ricorrenza_mesi: tipo?.ricorrenza_mesi ?? null,
      ricorrenza_settimane: null,
      fatta: false,
      fatta_il: null,
      ente: d.ente,
      note: d.note,
      collegamento: personaDocumento(d),
      indirizzo: `/personale/documenti/${d.id}`,
    })
  }
  return voci.sort((a, b) => (a.data_scadenza < b.data_scadenza ? -1 : a.data_scadenza > b.data_scadenza ? 1 : a.titolo.localeCompare(b.titolo, 'it')))
}

/** Le voci scadute o dentro il preavviso. */
export function vociDaGuardare(voci: VoceScadenza[], oggi = oggiInTesto()): VoceScadenza[] {
  return voci.filter((v) => {
    const s = situazione(v, oggi)
    return s === 'scaduta' || s === 'avviso'
  })
}

import { indirizziFoto } from './letturaRapportino'
import { supabase } from './supabase'

/** Lo storico delle bolle caricate (dal foglio Carichi o dalle foto), per l'elenco e la scheda in sola lettura. */

export interface BollaCaricata {
  id: string
  numero: string
  data: string
  destinazione: string
  creatoIl: string
  note: string | null
  fornitore: { id: string; denominazione: string } | null
  lavoro: { id: string; codice: string | null; titolo: string } | null
  righe: number
  /** La bolla da foto da cui viene, se è stata caricata dalle foto: si apre per rivedere le foto. */
  bollaFoto: string | null
}

export async function caricaBolleCaricate(): Promise<BollaCaricata[]> {
  const { data, error } = await supabase
    .from('bolle')
    .select(
      'id, numero, data, destinazione, creato_il, note, fornitore:fornitori(id, denominazione), lavoro:lavori(id, codice, titolo), righe:bolle_righe(count), foto:bolle_foto(id)',
    )
    .order('creato_il', { ascending: false })
    .limit(2000)
  if (error) throw new Error(error.message)
  return data.map((b) => ({
    id: b.id,
    numero: b.numero,
    data: b.data,
    destinazione: b.destinazione,
    creatoIl: b.creato_il,
    note: b.note,
    fornitore: b.fornitore,
    lavoro: b.lavoro,
    righe: b.righe[0]?.count ?? 0,
    bollaFoto: b.foto?.id ?? null,
  }))
}

export interface RigaCaricata {
  id: string
  descrizione: string
  quantita: number
  costoUnitario: number | null
  articolo: { id: string; descrizione: string } | null
  /** La riga è ancora in Da abbinare: non è entrata in giacenza. */
  daAbbinare: boolean
}

export interface UsoSuRapportino {
  rapportinoId: string
  rapportinoNumero: number
  data: string | null
  articolo: string
  quantita: number
}

export interface SchedaBollaCaricata {
  bolla: BollaCaricata
  righe: RigaCaricata[]
  usi: UsoSuRapportino[]
  foto: string[]
}

export async function caricaBollaCaricata(id: string): Promise<SchedaBollaCaricata | null> {
  const { data: b, error } = await supabase
    .from('bolle')
    .select(
      'id, numero, data, destinazione, creato_il, note, fornitore:fornitori(id, denominazione), lavoro:lavori(id, codice, titolo), foto:bolle_foto(id, foto)',
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!b) return null
  const [righe, coda, usi] = await Promise.all([
    supabase
      .from('bolle_righe')
      .select('id, descrizione, quantita, costo_unitario, articolo:articoli(id, descrizione)')
      .eq('bolla_id', id)
      .order('creato_il')
      .order('id'),
    supabase.from('righe_da_abbinare').select('bolla_riga_id, righe:bolle_righe!inner(bolla_id)').eq('righe.bolla_id', id).is('abbinata_il', null),
    supabase
      .from('rapportini_materiali')
      .select('quantita, articolo:articoli(descrizione), rapportino:rapportini!inner(id, numero, data, stato)')
      .eq('bolla_id', id)
      .neq('rapportino.stato', 'da_verificare'),
  ])
  if (righe.error) throw new Error(righe.error.message)
  if (coda.error) throw new Error(coda.error.message)
  if (usi.error) throw new Error(usi.error.message)
  const inCoda = new Set(coda.data.map((c) => c.bolla_riga_id))
  const percorsi = b.foto?.foto ?? []
  return {
    bolla: {
      id: b.id,
      numero: b.numero,
      data: b.data,
      destinazione: b.destinazione,
      creatoIl: b.creato_il,
      note: b.note,
      fornitore: b.fornitore,
      lavoro: b.lavoro,
      righe: righe.data.length,
      bollaFoto: b.foto?.id ?? null,
    },
    righe: righe.data.map((r) => ({
      id: r.id,
      descrizione: r.descrizione,
      quantita: r.quantita,
      costoUnitario: r.costo_unitario,
      articolo: r.articolo,
      daAbbinare: inCoda.has(r.id),
    })),
    usi: usi.data
      .map((u) => ({
        rapportinoId: u.rapportino.id,
        rapportinoNumero: u.rapportino.numero,
        data: u.rapportino.data,
        articolo: u.articolo?.descrizione ?? '',
        quantita: u.quantita,
      }))
      .sort((x, y) => x.rapportinoNumero - y.rapportinoNumero),
    foto: percorsi.length > 0 ? await indirizziFoto(percorsi, 'bolle') : [],
  }
}

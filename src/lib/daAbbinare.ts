import type { Articolo } from './articoli'
import { chiaveCodice, type CodiceFornitore } from './codiciFornitore'
import { cercaProduttore, type IndiceProduttore } from './codiciProduttore'
import { gettoni, indiceSomiglianza, piuSimili, somiglianza, type IndiceSomiglianza } from './somiglianza'
import { supabase, type Riga } from './supabase'

// Coda da abbinare: righe di bolle e fatture che l'import non ha riconosciuto. Si abbinano a un articolo esistente o a
// uno nuovo; il database impara il codice fornitore e abbina anche le righe uguali ancora in coda.

export type RigaDaAbbinare = Riga<'righe_da_abbinare'> & { fornitore: string }

/** Righe uguali (stesso fornitore e stesso codice, o senza codice e con la stessa descrizione): si abbinano insieme. */
export interface GruppoDaAbbinare {
  chiave: string
  righe: RigaDaAbbinare[]
  fornitoreId: string
  fornitore: string
  codiceFornitore: string | null
  descrizione: string
  unita: string | null
}

export interface Candidato {
  articolo: Articolo
  punteggio: number
  motivo: string
}

export async function caricaDaAbbinare(): Promise<RigaDaAbbinare[]> {
  const { data, error } = await supabase
    .from('righe_da_abbinare')
    .select('*, fornitori(denominazione)')
    .eq('stato', 'da_abbinare')
    .order('creato_il')
  if (error) throw new Error(error.message)
  return data.map(({ fornitori, ...r }) => ({ ...r, fornitore: fornitori?.denominazione ?? '' }))
}

export async function contaDaAbbinare(): Promise<number> {
  const { count, error } = await supabase
    .from('righe_da_abbinare')
    .select('id', { count: 'exact', head: true })
    .eq('stato', 'da_abbinare')
  if (error) throw new Error(error.message)
  return count ?? 0
}

function normale(testo: string): string {
  return testo
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/^th\//, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function raggruppa(righe: RigaDaAbbinare[]): GruppoDaAbbinare[] {
  const gruppi = new Map<string, GruppoDaAbbinare>()
  for (const r of righe) {
    const chiave = `${r.fornitore_id}|${r.chiave ?? `d|${r.descrizione.trim().toLowerCase()}`}`
    const gruppo = gruppi.get(chiave)
    if (gruppo) gruppo.righe.push(r)
    else
      gruppi.set(chiave, {
        chiave,
        righe: [r],
        fornitoreId: r.fornitore_id,
        fornitore: r.fornitore,
        codiceFornitore: r.codice_fornitore,
        descrizione: r.descrizione,
        unita: r.unita_misura,
      })
  }
  return [...gruppi.values()]
}

// L'indice della somiglianza si calcola una volta per elenco di articoli e codici, non per ogni riga.
let ultimoIndice: { articoli: Articolo[]; codici: CodiceFornitore[]; indice: IndiceSomiglianza } | null = null

function indice(articoli: Articolo[], codici: CodiceFornitore[]): IndiceSomiglianza {
  if (ultimoIndice?.articoli !== articoli || ultimoIndice.codici !== codici)
    ultimoIndice = { articoli, codici, indice: indiceSomiglianza(articoli, codici) }
  return ultimoIndice.indice
}

/** Il testo della riga che si confronta con gli articoli: descrizione e codice del fornitore. */
function testoGruppo(gruppo: GruppoDaAbbinare): string {
  return `${gruppo.descrizione} ${gruppo.codiceFornitore ?? ''}`
}

/**
 * Articoli proposti per un gruppo, dal più probabile. Nessuno si abbina da solo: decide chi abbina.
 * - stesso codice usato per lo stesso articolo da un altro fornitore;
 * - codice produttore noto nel codice o nella descrizione della riga (più forte se c'è anche la marca);
 * - stessa descrizione, senza contare spazi, maiuscole e il prefisso "TH/";
 * - codice del fornitore scritto nella descrizione dell'articolo (con Levante dava anche falsi positivi);
 * - descrizioni simili: parole in comune pesate per rarità, con misure e codici che contano di più (somiglianza.ts).
 */
export function candidati(
  gruppo: GruppoDaAbbinare,
  articoli: Articolo[],
  codici: CodiceFornitore[],
  quanti = 8,
  produttori?: IndiceProduttore,
): Candidato[] {
  const materiali = articoli.filter((a) => a.tipo === 'materiale' && a.attivo)
  const perId = new Map(materiali.map((a) => [a.id, a]))
  const punteggi = new Map<string, Candidato>()
  const proponi = (articolo: Articolo | undefined, punteggio: number, motivo: string) => {
    if (!articolo) return
    const gia = punteggi.get(articolo.id)
    if (!gia || gia.punteggio < punteggio) punteggi.set(articolo.id, { articolo, punteggio, motivo })
  }

  if (gruppo.codiceFornitore) {
    const chiave = chiaveCodice(gruppo.codiceFornitore)
    for (const c of codici)
      if (c.chiave === chiave && c.fornitore_id !== gruppo.fornitoreId) proponi(perId.get(c.articolo_id), 95, 'Stesso codice di un altro fornitore')
    // Il codice senza la marca (per EDIF i primi caratteri): almeno 4 caratteri con una cifra.
    const pezzi = gruppo.codiceFornitore
      .toLowerCase()
      .split(/\s+/)
      .filter((p) => p.length >= 4 && /\d/.test(p))
    if (pezzi.length > 0)
      for (const a of materiali) {
        const descrizione = ` ${normale(a.descrizione)} `
        if (pezzi.some((p) => descrizione.includes(` ${p} `))) proponi(a, 70, 'Codice nella descrizione: controlla')
      }
  }

  if (produttori)
    for (const t of cercaProduttore(produttori, gruppo.codiceFornitore, gruppo.descrizione)) {
      const nome = `${t.codice.marca} ${t.codice.codice}`
      if (t.nelCodice)
        proponi(perId.get(t.codice.articolo_id), t.conMarca ? 97 : 93, t.conMarca ? `Stessi marca e codice produttore (${nome})` : `Stesso codice produttore (${nome}): controlla la marca`)
      else proponi(perId.get(t.codice.articolo_id), t.conMarca ? 85 : 72, `Codice produttore ${nome} nella descrizione: controlla`)
    }

  const descrizione = normale(gruppo.descrizione)
  for (const a of materiali) if (normale(a.descrizione) === descrizione) proponi(a, 90, 'Stessa descrizione')

  // Sotto la soglia delle proposte forti: una descrizione simile non basta a escludere la riga da "Seleziona tutte".
  for (const { articolo, somiglianza: s } of piuSimili(testoGruppo(gruppo), indice(articoli, codici), 0.3, quanti))
    proponi(articolo, Math.round(65 * s.valore), `In comune: ${s.comuni.slice(0, 4).join(', ').toUpperCase()}`)

  return [...punteggi.values()].sort((x, y) => y.punteggio - x.punteggio).slice(0, quanti)
}

/**
 * Ricerca libera tra i materiali attivi: codice, descrizione o codice fornitore. Con il gruppo, i risultati partono da
 * quelli più simili alla riga da abbinare.
 */
export function cercaArticoli(
  testo: string,
  articoli: Articolo[],
  codici: CodiceFornitore[],
  quanti = 10,
  gruppo?: GruppoDaAbbinare,
): Articolo[] {
  const cercate = normale(testo).split(' ').filter(Boolean)
  if (cercate.length === 0) return []
  const codiciDi = new Map<string, string[]>()
  for (const c of codici) codiciDi.set(c.articolo_id, [...(codiciDi.get(c.articolo_id) ?? []), c.codice])
  const trovati = articoli
    .filter((a) => a.tipo === 'materiale' && a.attivo)
    .filter((a) => {
      const t = normale([a.codice, a.descrizione, ...(codiciDi.get(a.id) ?? [])].join(' '))
      return cercate.every((p) => t.includes(p))
    })
  if (gruppo && trovati.length > 1) {
    const indiceArticoli = indice(articoli, codici)
    const riga = gettoni(testoGruppo(gruppo))
    const voci = new Map(indiceArticoli.voci.map((v) => [v.articolo.id, v]))
    const valore = new Map(
      trovati.map((a) => {
        const voce = voci.get(a.id)
        return [a.id, voce ? somiglianza(riga, voce, indiceArticoli).valore : 0] as const
      }),
    )
    trovati.sort((x, y) => (valore.get(y.id) ?? 0) - (valore.get(x.id) ?? 0))
  }
  return trovati.slice(0, quanti)
}

/**
 * Abbina il gruppo (basta una riga: il database prende anche le altre uguali). Restituisce le righe abbinate. Con il
 * fattore la riga è in confezioni (1 sf = 10 pz): le righe nella stessa unità si convertono e il codice del fornitore
 * ricorda unità e fattore per i carichi successivi.
 */
export async function abbina(rigaId: string, articoloId: string, fattore: number | null = null): Promise<number> {
  const { data, error } = fattore
    ? await supabase.rpc('abbina_riga_con_fattore', { p_riga: rigaId, p_articolo: articoloId, p_fattore: fattore })
    : await supabase.rpc('abbina_riga', { p_riga: rigaId, p_articolo: articoloId })
  if (error) throw new Error(error.message)
  return data
}

export async function creaEAbbina(
  rigaId: string,
  descrizione: string,
  unita: string,
  fattore: number | null = null,
): Promise<{ id: string; codice: string; righe: number }> {
  const { data, error } = fattore
    ? await supabase.rpc('crea_articolo_da_riga_con_fattore', {
        p_riga: rigaId,
        p_descrizione: descrizione,
        p_unita_misura: unita,
        p_fattore: fattore,
      })
    : await supabase.rpc('crea_articolo_da_riga', { p_riga: rigaId, p_descrizione: descrizione, p_unita_misura: unita })
  if (error) throw new Error(error.message)
  return data as { id: string; codice: string; righe: number }
}

/** Righe che non sono materiale da magazzino (trasporto, imballo, spese): restano registrate ma fuori dalla coda. */
export async function scarta(ids: string[]): Promise<void> {
  const { error } = await supabase.from('righe_da_abbinare').update({ stato: 'scartata' }).in('id', ids)
  if (error) throw new Error(error.message)
}

/** Da questo punteggio una proposta è "forte": la riga resta fuori da "Seleziona tutte" per non creare doppioni. */
export const PROPOSTA_FORTE = 70

/** Un articolo nuovo per ogni riga, con descrizione e unità del fornitore: tutto o niente. */
export async function creaInBlocco(rigaIds: string[]): Promise<{ id: string; codice: string; descrizione: string; righe: number }[]> {
  const { data, error } = await supabase.rpc('crea_articoli_da_righe', { p_righe: rigaIds })
  if (error) throw new Error(`${error.message}. Non è stato creato niente.`)
  return data as { id: string; codice: string; descrizione: string; righe: number }[]
}

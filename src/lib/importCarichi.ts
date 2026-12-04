import { normalizzaUnita, leggiNumero, prezzoDaRicarico, variazione, type Articolo } from './articoli'
import { aBlocchi, pulisciTesto } from './clienti'
import { chiaveCodice, indiceCodici, type CodiceFornitore } from './codiciFornitore'
import { trovaFornitore, type Fornitore } from './fornitori'
import type { FileLetto } from './importClienti'
import { SOGLIA_VARIAZIONE } from './importArticoli'
import { supabase } from './supabase'

// Carico di bolle e fatture da un foglio Excel, una riga per riga di bolla. È il foglio "Carichi" dell'export del
// magazzino: si compila a mano o con l'IA partendo dalla fattura elettronica e si carica da Magazzino, Carica bolle.
// Ogni bolla (fornitore, numero, data) si carica una volta sola: se c'è già, dal file si prendono solo i costi.

export type CampoCarico =
  | 'fornitore'
  | 'documento'
  | 'bolla'
  | 'data'
  | 'cantiere'
  | 'codice'
  | 'codice_fornitore'
  | 'descrizione'
  | 'unita_misura'
  | 'quantita'
  | 'costo'

interface ColonnaCarico {
  campo: CampoCarico
  intestazione: string
  larghezza: number
  sinonimi: string[]
  obbligatoria?: boolean
}

export const COLONNE_CARICHI: ColonnaCarico[] = [
  { campo: 'fornitore', intestazione: 'Fornitore', larghezza: 14, sinonimi: ['fornitore'], obbligatoria: true },
  { campo: 'documento', intestazione: 'Documento', larghezza: 32, sinonimi: ['documento', 'fattura', 'riferimento', 'rif'] },
  {
    campo: 'bolla',
    intestazione: 'Bolla n.',
    larghezza: 12,
    sinonimi: ['bollan', 'bolla', 'numerobolla', 'nbolla', 'ddt', 'ddtn', 'numeroddt', 'nddt'],
    obbligatoria: true,
  },
  { campo: 'data', intestazione: 'Data bolla', larghezza: 11, sinonimi: ['databolla', 'dataddt', 'data'], obbligatoria: true },
  { campo: 'cantiere', intestazione: 'Cantiere', larghezza: 16, sinonimi: ['cantiere', 'lavoro', 'codicelavoro', 'destinazione'] },
  { campo: 'codice', intestazione: 'Codice articolo', larghezza: 14, sinonimi: ['codicearticolo', 'codice', 'codiceinterno', 'codiceetichetta'] },
  {
    campo: 'codice_fornitore',
    intestazione: 'Codice fornitore',
    larghezza: 20,
    sinonimi: ['codicefornitore', 'codfornitore', 'codicedelfornitore'],
  },
  { campo: 'descrizione', intestazione: 'Descrizione', larghezza: 45, sinonimi: ['descrizione', 'descrizionearticolo'] },
  { campo: 'unita_misura', intestazione: 'Unità di misura', larghezza: 9, sinonimi: ['unitadimisura', 'um', 'unita', 'unitamisura'] },
  { campo: 'quantita', intestazione: 'Quantità', larghezza: 9, sinonimi: ['quantita', 'qta', 'qt', 'quantitacaricata'], obbligatoria: true },
  {
    campo: 'costo',
    intestazione: 'Costo unitario',
    larghezza: 12,
    sinonimi: ['costounitario', 'costo', 'costonetto', 'prezzounitario', 'prezzo', 'prezzonetto'],
    obbligatoria: true,
  },
]

function chiaveIntestazione(testo: string): string {
  return testo
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** Riga delle intestazioni e colonna di ogni campo. Gli errori elencano le colonne obbligatorie che mancano. */
export function trovaColonneCarichi(righe: string[][]): { riga: number; colonne: Map<CampoCarico, number>; mancanti: string[] } {
  let migliore = { riga: 0, colonne: new Map<CampoCarico, number>() }
  righe.slice(0, 10).forEach((intestazioni, riga) => {
    const colonne = new Map<CampoCarico, number>()
    intestazioni.forEach((testo, i) => {
      const chiave = chiaveIntestazione(testo)
      const colonna = COLONNE_CARICHI.find((c) => c.sinonimi.includes(chiave))
      if (colonna && !colonne.has(colonna.campo)) colonne.set(colonna.campo, i)
    })
    if (colonne.size > migliore.colonne.size) migliore = { riga, colonne }
  })
  const mancanti = COLONNE_CARICHI.filter((c) => c.obbligatoria && !migliore.colonne.has(c.campo)).map((c) => c.intestazione)
  return { ...migliore, mancanti }
}

/** "31/10/2026", "31/10/26", "2026-10-31" o il numero di serie di Excel diventano "2026-10-31". */
export function leggiData(testo: string): string | null {
  const t = testo.trim()
  let g: number, m: number, a: number
  const italiana = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t)
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t)
  if (italiana) {
    g = Number(italiana[1])
    m = Number(italiana[2])
    a = Number(italiana[3])
    if (a < 100) a += 2000
  } else if (iso) {
    a = Number(iso[1])
    m = Number(iso[2])
    g = Number(iso[3])
  } else if (/^\d{5}$/.test(t)) {
    const data = new Date(Date.UTC(1899, 11, 30) + Number(t) * 86400000)
    a = data.getUTCFullYear()
    m = data.getUTCMonth() + 1
    g = data.getUTCDate()
  } else return null
  const data = new Date(Date.UTC(a, m - 1, g))
  if (data.getUTCFullYear() !== a || data.getUTCMonth() !== m - 1 || data.getUTCDate() !== g) return null
  const p = (n: number) => String(n).padStart(2, '0')
  return `${a}-${p(m)}-${p(g)}`
}

export function dataInTesto(iso: string): string {
  const [a, m, g] = iso.split('-')
  return `${g}/${m}/${a}`
}

// ---------------------------------------------------------------------------
// Anteprima
// ---------------------------------------------------------------------------

export type LavoroScelta = { id: string; codice: string | null; titolo: string; stato: string }

export type EsitoRigaCarico = 'carica' | 'solo-costo' | 'saltata' | 'errore'

export interface RigaCarico {
  numero: number
  esito: EsitoRigaCarico
  errore: string | null
  avvisi: string[]
  chiaveBolla: string
  codiceFornitore: string | null
  descrizione: string
  unita: string
  quantita: number
  costo: number
  /** Articolo trovato, oppure la chiave di un articolo nuovo da creare. */
  articolo: Articolo | null
  nuovo: string | null
  /** Come si è trovato l'articolo. */
  come: string
}

export interface BollaCarico {
  chiave: string
  fornitoreId: string
  fornitore: string
  numero: string
  data: string
  documento: string | null
  /** Testo della colonna Cantiere, se c'è. */
  cantiere: string | null
  /** Lavoro proposto dal testo del cantiere; null = magazzino. undefined = cantiere scritto ma non trovato: va scelto. */
  lavoroId: string | null | undefined
  giaCaricata: boolean
}

export interface ArticoloNuovoCarico {
  chiave: string
  descrizione: string
  unita: string
  fornitoreId: string
  codiceFornitore: string | null
  documento: string
}

export interface CostoCarico {
  /** id dell'articolo presente o chiave dell'articolo nuovo */
  bersaglio: string
  etichetta: string
  prima: number | null
  dopo: number
  data: string
  importante: boolean
}

export interface CodiceDaImparare {
  bersaglio: string
  fornitoreId: string
  codice: string
}

export interface AnteprimaCarichi {
  righe: RigaCarico[]
  bolle: BollaCarico[]
  nuovi: ArticoloNuovoCarico[]
  costi: CostoCarico[]
  codici: CodiceDaImparare[]
}

interface ContestoCarichi {
  articoli: Articolo[]
  fornitori: Pick<Fornitore, 'id' | 'denominazione'>[]
  codici: CodiceFornitore[]
  lavori: LavoroScelta[]
  /** chiavi "fornitore|numero|data" delle bolle già nel database */
  bolleCaricate: Set<string>
}

function normale(testo: string): string {
  return testo.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Il lavoro indicato nella colonna Cantiere: per codice (2026/007) o, se uno solo corrisponde, per titolo. */
export function trovaLavoro(lavori: LavoroScelta[], testo: string): LavoroScelta | undefined {
  const t = normale(testo).replace(/^cantiere\s+/, '')
  if (!t) return undefined
  const perCodice = lavori.find((l) => l.codice && normale(l.codice) === t)
  if (perCodice) return perCodice
  if (t.length < 4) return undefined
  const perTitolo = lavori.filter((l) => normale(l.titolo).includes(t) || t.includes(normale(l.titolo)))
  return perTitolo.length === 1 ? perTitolo[0] : undefined
}

/** Legge le righe, trova fornitori, articoli e lavori, prepara bolle, articoli nuovi, costi e codici da imparare. */
export function preparaCarichi(file: FileLetto, rigaIntestazioni: number, colonne: Map<CampoCarico, number>, contesto: ContestoCarichi): AnteprimaCarichi {
  const perCodice = new Map(contesto.articoli.map((a) => [a.codice.toLowerCase(), a]))
  const perId = new Map(contesto.articoli.map((a) => [a.id, a]))
  const codiciPresenti = indiceCodici(contesto.codici)
  const bolle = new Map<string, BollaCarico>()
  const nuovi = new Map<string, ArticoloNuovoCarico>()
  const codici = new Map<string, CodiceDaImparare>()
  const righe: RigaCarico[] = []

  file.righe.slice(rigaIntestazioni + 1).forEach((cella, indice) => {
    const numero = rigaIntestazioni + indice + 2
    const testo = (campo: CampoCarico) => {
      const i = colonne.get(campo)
      return i === undefined ? '' : (cella[i] ?? '').trim()
    }
    const avvisi: string[] = []
    const riga: RigaCarico = {
      numero,
      esito: 'errore',
      errore: null,
      avvisi,
      chiaveBolla: '',
      codiceFornitore: pulisciTesto(testo('codice_fornitore')),
      descrizione: pulisciTesto(testo('descrizione')) ?? '',
      unita: normalizzaUnita(testo('unita_misura')) ?? 'pz',
      quantita: 0,
      costo: 0,
      articolo: null,
      nuovo: null,
      come: '',
    }
    righe.push(riga)
    const sbaglio = (messaggio: string) => {
      riga.errore = messaggio
    }

    const nomeFornitore = pulisciTesto(testo('fornitore'))
    const fornitore = nomeFornitore ? trovaFornitore(contesto.fornitori, nomeFornitore) : undefined
    if (!nomeFornitore) return sbaglio('Manca il fornitore.')
    if (!fornitore) return sbaglio(`Fornitore "${nomeFornitore}" non trovato: scrivilo come nell'elenco dei fornitori o aggiungilo lì.`)
    const numeroBolla = testo('bolla').replace(/\s+/g, ' ')
    if (!numeroBolla) return sbaglio('Manca il numero della bolla.')
    const dataTesto = testo('data')
    const data = leggiData(dataTesto)
    if (!data) return sbaglio(dataTesto ? `Data della bolla non leggibile ("${dataTesto}"): scrivila come 31/10/2026.` : 'Manca la data della bolla.')
    const quantita = leggiNumero(testo('quantita'), false)
    if (quantita === null || Number.isNaN(quantita)) return sbaglio('Quantità mancante o non leggibile.')
    const costo = leggiNumero(testo('costo'), false)
    if (costo === null || Number.isNaN(costo)) return sbaglio('Costo unitario mancante o non leggibile.')
    riga.quantita = quantita
    riga.costo = Math.abs(costo)

    const documento = pulisciTesto(testo('documento'))
    const chiaveBolla = `${fornitore.id}|${numeroBolla.toLowerCase()}|${data}`
    riga.chiaveBolla = chiaveBolla
    const cantiere = pulisciTesto(testo('cantiere'))
    let bolla = bolle.get(chiaveBolla)
    if (!bolla) {
      const lavoro = cantiere ? trovaLavoro(contesto.lavori, cantiere) : undefined
      bolla = {
        chiave: chiaveBolla,
        fornitoreId: fornitore.id,
        fornitore: fornitore.denominazione,
        numero: numeroBolla,
        data,
        documento,
        cantiere,
        lavoroId: cantiere ? (lavoro?.id ?? undefined) : null,
        giaCaricata: contesto.bolleCaricate.has(chiaveBolla),
      }
      bolle.set(chiaveBolla, bolla)
    } else if (cantiere && !bolla.cantiere) {
      bolla.cantiere = cantiere
      bolla.lavoroId = trovaLavoro(contesto.lavori, cantiere)?.id ?? undefined
    }

    // L'articolo: per codice interno, altrimenti per codice del fornitore, altrimenti è nuovo.
    const codiceInterno = testo('codice')
    const chiaveFornitore = riga.codiceFornitore ? `${fornitore.id}|${chiaveCodice(riga.codiceFornitore)}` : null
    const daCodiceFornitore = chiaveFornitore ? codiciPresenti.get(chiaveFornitore) : undefined
    if (codiceInterno) {
      const articolo = perCodice.get(codiceInterno.toLowerCase())
      if (!articolo) return sbaglio(`Il codice articolo ${codiceInterno} non c'è in magazzino. Lascialo vuoto per creare un articolo nuovo.`)
      riga.articolo = articolo
      riga.come = 'Per codice articolo'
      if (riga.codiceFornitore && chiaveFornitore) {
        if (!daCodiceFornitore) {
          if (!codici.has(chiaveFornitore))
            codici.set(chiaveFornitore, { bersaglio: articolo.id, fornitoreId: fornitore.id, codice: riga.codiceFornitore })
        } else if (daCodiceFornitore.articolo_id !== articolo.id) {
          const altro = perId.get(daCodiceFornitore.articolo_id)
          avvisi.push(
            `Per ${fornitore.denominazione} il codice ${riga.codiceFornitore} è dell'articolo ${altro?.codice ?? 'diverso'}: il codice fornitore non cambia.`,
          )
        }
      }
    } else if (daCodiceFornitore) {
      const articolo = perId.get(daCodiceFornitore.articolo_id)
      if (!articolo) return sbaglio('Articolo del codice fornitore non trovato.')
      riga.articolo = articolo
      riga.come = 'Per codice fornitore'
    } else {
      if (!riga.descrizione) return sbaglio('Articolo nuovo senza descrizione: scrivi la descrizione o il codice articolo.')
      const chiaveNuovo = chiaveFornitore ?? `${fornitore.id}|d|${normale(riga.descrizione)}`
      if (!nuovi.has(chiaveNuovo)) {
        nuovi.set(chiaveNuovo, {
          chiave: chiaveNuovo,
          descrizione: riga.descrizione,
          unita: riga.unita,
          fornitoreId: fornitore.id,
          codiceFornitore: riga.codiceFornitore,
          documento: documento ?? `bolla ${numeroBolla} del ${dataInTesto(data)}`,
        })
        if (riga.codiceFornitore && chiaveFornitore)
          codici.set(chiaveFornitore, { bersaglio: chiaveNuovo, fornitoreId: fornitore.id, codice: riga.codiceFornitore })
      }
      riga.nuovo = chiaveNuovo
      riga.come = 'Articolo nuovo'
    }
    if (riga.articolo && riga.articolo.tipo !== 'materiale') return sbaglio(`L'articolo ${riga.articolo.codice} è una lavorazione: non arriva con le bolle.`)

    if (quantita <= 0) {
      riga.esito = 'saltata'
      avvisi.push(quantita < 0 ? 'Reso: non si carica.' : 'Quantità zero: non si carica.')
      return
    }
    if (riga.costo === 0) avvisi.push("Costo zero (omaggio?): si carica la quantità, il costo dell'articolo non cambia.")
    riga.esito = bolla.giaCaricata ? 'solo-costo' : 'carica'
  })

  // Costi: per ogni articolo vale il documento più recente e, dentro quel documento, il prezzo più alto.
  const perBersaglio = new Map<string, RigaCarico[]>()
  for (const r of righe) {
    if (r.errore || r.esito === 'saltata' || r.costo <= 0) continue
    const bersaglio = r.articolo?.id ?? r.nuovo
    if (!bersaglio) continue
    perBersaglio.set(bersaglio, [...(perBersaglio.get(bersaglio) ?? []), r])
  }
  const costi: CostoCarico[] = []
  for (const [bersaglio, elenco] of perBersaglio) {
    const documentoDi = (r: RigaCarico) => {
      const bolla = bolle.get(r.chiaveBolla)
      return bolla?.documento ?? r.chiaveBolla
    }
    const dataDocumento = new Map<string, string>()
    for (const r of elenco) {
      const d = documentoDi(r)
      const data = bolle.get(r.chiaveBolla)?.data ?? ''
      if (!dataDocumento.has(d) || data > (dataDocumento.get(d) ?? '')) dataDocumento.set(d, data)
    }
    const [documento, data] = [...dataDocumento.entries()].sort((a, b) => b[1].localeCompare(a[1]))[0]
    const dopo = Math.max(...elenco.filter((r) => documentoDi(r) === documento).map((r) => r.costo))
    const articolo = perId.get(bersaglio)
    if (articolo) {
      if (articolo.costo_acquisto !== null && Math.abs(articolo.costo_acquisto - dopo) < 0.00005) continue
      if (articolo.costo_aggiornato_il && articolo.costo_aggiornato_il > data) {
        for (const r of elenco)
          if (!r.avvisi.some((a) => a.startsWith('Costo più recente')))
            r.avvisi.push(`Costo più recente già in magazzino (${dataInTesto(articolo.costo_aggiornato_il)}): non cambia.`)
        continue
      }
      const v = variazione(articolo.costo_acquisto, dopo)
      costi.push({
        bersaglio,
        etichetta: `${articolo.codice} ${articolo.descrizione}`,
        prima: articolo.costo_acquisto,
        dopo,
        data,
        importante: v === null || Math.abs(v) > SOGLIA_VARIAZIONE,
      })
    } else {
      const nuovo = nuovi.get(bersaglio)
      costi.push({ bersaglio, etichetta: `Nuovo: ${nuovo?.descrizione ?? ''}`, prima: null, dopo, data, importante: false })
    }
  }

  return { righe, bolle: [...bolle.values()], nuovi: [...nuovi.values()], costi, codici: [...codici.values()] }
}

// ---------------------------------------------------------------------------
// Scrittura
// ---------------------------------------------------------------------------

export interface RisultatoCarichi {
  bolle: number
  righe: number
  articoliNuovi: { codice: string; descrizione: string }[]
  costi: number
  codici: number
  errori: string[]
}

/**
 * Crea gli articoli nuovi (con il codice automatico), aggiunge i codici fornitore, registra le bolle nuove con le loro
 * righe e aggiorna i costi. `destinazioni` dice per ogni bolla il lavoro scelto, o null per il magazzino.
 */
export async function eseguiCarichi(
  anteprima: AnteprimaCarichi,
  destinazioni: Map<string, string | null>,
  ricaricoPredefinito: number | null,
): Promise<RisultatoCarichi> {
  const risultato: RisultatoCarichi = { bolle: 0, righe: 0, articoliNuovi: [], costi: 0, codici: 0, errori: [] }
  const costoDi = new Map(anteprima.costi.map((c) => [c.bersaglio, c]))

  // 1. Articoli nuovi, uno alla volta per sapere il codice che il database assegna.
  const idDi = new Map<string, string>()
  for (const nuovo of anteprima.nuovi) {
    const costo = costoDi.get(nuovo.chiave)
    const { data, error } = await supabase
      .from('articoli')
      .insert({
        codice: '',
        descrizione: nuovo.descrizione,
        tipo: 'materiale',
        unita_misura: nuovo.unita,
        fornitore_id: nuovo.fornitoreId,
        costo_acquisto: costo?.dopo ?? null,
        costo_aggiornato_il: costo?.data ?? null,
        note: `Creato dal carico di ${nuovo.documento}.`,
      })
      .select('id, codice, descrizione')
      .single()
    if (error) {
      risultato.errori.push(`Articolo "${nuovo.descrizione}" non creato: ${error.message}`)
      continue
    }
    idDi.set(nuovo.chiave, data.id)
    risultato.articoliNuovi.push({ codice: data.codice, descrizione: data.descrizione })
  }
  const articoloDi = (r: RigaCarico) => r.articolo?.id ?? (r.nuovo ? idDi.get(r.nuovo) : undefined)

  // 2. Codici fornitore imparati.
  const codici = anteprima.codici
    .map((c) => ({ articolo_id: idDi.get(c.bersaglio) ?? c.bersaglio, fornitore_id: c.fornitoreId, codice: c.codice }))
    .filter((c) => !anteprima.nuovi.some((n) => n.chiave === c.articolo_id))
  for (const blocco of aBlocchi(codici, 100)) {
    const { error } = await supabase.from('articoli_codici_fornitore').insert(blocco)
    if (!error) {
      risultato.codici += blocco.length
      continue
    }
    for (const c of blocco) {
      const { error: erroreCodice } = await supabase.from('articoli_codici_fornitore').insert(c)
      if (erroreCodice) risultato.errori.push(`Codice fornitore ${c.codice} non aggiunto: ${erroreCodice.message}`)
      else risultato.codici += 1
    }
  }

  // 3. Bolle nuove con le loro righe.
  for (const bolla of anteprima.bolle) {
    if (bolla.giaCaricata) continue
    const righe = anteprima.righe.filter((r) => r.chiaveBolla === bolla.chiave && r.esito === 'carica')
    if (righe.length === 0) continue
    const lavoroId = destinazioni.get(bolla.chiave) ?? null
    const { data, error } = await supabase
      .from('bolle')
      .insert({
        fornitore_id: bolla.fornitoreId,
        numero: bolla.numero,
        data: bolla.data,
        destinazione: lavoroId ? 'lavoro' : 'magazzino',
        lavoro_id: lavoroId,
        note: bolla.documento,
      })
      .select('id')
      .single()
    if (error) {
      risultato.errori.push(
        `Bolla ${bolla.numero} del ${dataInTesto(bolla.data)} di ${bolla.fornitore} non registrata: ${
          error.code === '23505' ? 'è già stata caricata' : error.message
        }`,
      )
      continue
    }
    const daInserire = righe.flatMap((r) => {
      const articoloId = articoloDi(r)
      if (!articoloId) return []
      const ricarico = r.articolo ? r.articolo.ricarico_percentuale : ricaricoPredefinito
      return [
        {
          bolla_id: data.id,
          articolo_id: articoloId,
          descrizione: r.descrizione || r.articolo?.descrizione || '',
          quantita: Math.round(r.quantita * 1000) / 1000,
          costo_unitario: Math.round(r.costo * 10000) / 10000,
          prezzo_vendita_unitario: lavoroId ? prezzoDaRicarico(r.costo, ricarico) : null,
        },
      ]
    })
    const { error: erroreRighe } = await supabase.from('bolle_righe').insert(daInserire)
    if (erroreRighe) {
      await supabase.from('bolle').delete().eq('id', data.id)
      risultato.errori.push(`Righe della bolla ${bolla.numero} non registrate: ${erroreRighe.message}`)
      continue
    }
    risultato.bolle += 1
    risultato.righe += daInserire.length
  }

  // 4. Costi degli articoli già presenti, con la data del documento.
  for (const costo of anteprima.costi) {
    if (idDi.has(costo.bersaglio) || anteprima.nuovi.some((n) => n.chiave === costo.bersaglio)) continue
    const { error } = await supabase
      .from('articoli')
      .update({ costo_acquisto: Math.round(costo.dopo * 10000) / 10000, costo_aggiornato_il: costo.data })
      .eq('id', costo.bersaglio)
    if (error) risultato.errori.push(`Costo di ${costo.etichetta} non aggiornato: ${error.message}`)
    else risultato.costi += 1
  }

  return risultato
}

/** Bolle già registrate tra quelle del file: chiavi "fornitore|numero|data". */
export async function bolleGiaCaricate(file: FileLetto, rigaIntestazioni: number, colonne: Map<CampoCarico, number>): Promise<Set<string>> {
  const i = colonne.get('bolla')
  const numeri = [...new Set(file.righe.slice(rigaIntestazioni + 1).map((r) => (i === undefined ? '' : (r[i] ?? '').trim().replace(/\s+/g, ' '))))]
    .filter(Boolean)
  const chiavi = new Set<string>()
  for (const blocco of aBlocchi(numeri, 100)) {
    const { data, error } = await supabase.from('bolle').select('fornitore_id, numero, data').in('numero', blocco)
    if (error) throw new Error(error.message)
    for (const b of data) chiavi.add(`${b.fornitore_id}|${b.numero.toLowerCase()}|${b.data}`)
  }
  return chiavi
}

/** Lavori per la scelta della destinazione: prima i più recenti. */
export async function caricaLavoriScelta(): Promise<LavoroScelta[]> {
  const { data, error } = await supabase
    .from('lavori')
    .select('id, codice, titolo, stato')
    .order('anno', { ascending: false })
    .order('progressivo', { ascending: false })
  if (error) throw new Error(error.message)
  return data
}

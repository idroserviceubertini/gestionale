import { euro, normalizzaUnita, leggiNumero, numeroInTesto, variazione, type Articolo } from './articoli'
import { aBlocchi, pulisciTesto } from './clienti'
import { chiaveCodice, indiceCodici, type CodiceFornitore } from './codiciFornitore'
import { cercaProduttore, indiceProduttore, riconosciDaProduttore, type CodiceProduttore } from './codiciProduttore'
import { trovaFornitore, type Fornitore } from './fornitori'
import type { FileLetto } from './importClienti'
import { SOGLIA_VARIAZIONE } from './importArticoli'
import { supabase } from './supabase'

// Carico di bolle e fatture da un foglio Excel: è il foglio "Carichi" dell'export del magazzino, compilato a mano o con
// l'IA, e si carica da Magazzino, Carica bolle. Decisione del 5 dicembre 2026: la bolla è l'unica fonte delle quantità,
// la fattura l'unica fonte dei costi, e non si toccano mai.
// - Bolle: ogni riga è una riga di bolla. Ogni bolla (fornitore, numero, data) si carica una volta sola.
// - Fattura: ogni riga è una riga di fattura e aggiorna solo il costo dell'articolo.
// Le righe che l'app non riconosce non creano articoli: vanno nella coda da abbinare (righe_da_abbinare).

export type TipoCarico = 'bolle' | 'fattura'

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
  /** Per quali tipi di carico la colonna deve esserci. */
  obbligatoria?: TipoCarico[]
}

export const COLONNE_CARICHI: ColonnaCarico[] = [
  { campo: 'fornitore', intestazione: 'Fornitore', larghezza: 14, sinonimi: ['fornitore'], obbligatoria: ['bolle', 'fattura'] },
  {
    campo: 'documento',
    intestazione: 'Documento',
    larghezza: 32,
    sinonimi: ['documento', 'fattura', 'riferimento', 'rif'],
    obbligatoria: ['fattura'],
  },
  {
    campo: 'bolla',
    intestazione: 'Bolla n.',
    larghezza: 12,
    sinonimi: ['bollan', 'bolla', 'numerobolla', 'nbolla', 'ddt', 'ddtn', 'numeroddt', 'nddt'],
    obbligatoria: ['bolle'],
  },
  { campo: 'data', intestazione: 'Data bolla', larghezza: 11, sinonimi: ['databolla', 'dataddt', 'data'], obbligatoria: ['bolle', 'fattura'] },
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
  { campo: 'quantita', intestazione: 'Quantità', larghezza: 9, sinonimi: ['quantita', 'qta', 'qt', 'quantitacaricata'], obbligatoria: ['bolle'] },
  {
    campo: 'costo',
    intestazione: 'Costo unitario',
    larghezza: 12,
    sinonimi: ['costounitario', 'costo', 'costonetto', 'prezzounitario', 'prezzo', 'prezzonetto'],
    obbligatoria: ['fattura'],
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
export function trovaColonneCarichi(
  righe: string[][],
  tipo: TipoCarico,
): { riga: number; colonne: Map<CampoCarico, number>; mancanti: string[] } {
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
  const mancanti = COLONNE_CARICHI.filter((c) => c.obbligatoria?.includes(tipo) && !migliore.colonne.has(c.campo)).map(
    (c) => c.intestazione,
  )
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

/**
 * carica: riga di bolla con l'articolo trovato. costo: riga di fattura con l'articolo trovato.
 * da-abbinare: articolo non riconosciuto, va nella coda. gia-caricata: bolla già registrata, la riga non cambia niente.
 */
export type EsitoRigaCarico = 'carica' | 'costo' | 'da-abbinare' | 'gia-caricata' | 'saltata' | 'errore'

export interface RigaCarico {
  numero: number
  esito: EsitoRigaCarico
  errore: string | null
  avvisi: string[]
  fornitoreId: string
  /** Bolle: la bolla della riga. Fattura: vuota. */
  chiaveBolla: string
  documento: string | null
  data: string
  codiceFornitore: string | null
  descrizione: string
  unita: string
  quantita: number | null
  costo: number | null
  articolo: Articolo | null
  /** Come si è trovato l'articolo. */
  come: string
  /** Fattura: la riga dà il costo nuovo dell'articolo (è nella tabella Costi). */
  aggiornaCosto: boolean
  /** Fattura, riga riconosciuta che non cambia il costo: perché. */
  notaCosto: string | null
  /**
   * Riga in confezioni convertita con il fattore del codice fornitore: com'era sul documento. Quantità, costo e unità della
   * riga sono già nell'unità dell'articolo.
   */
  conversione: string | null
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

export interface CostoCarico {
  articoloId: string
  etichetta: string
  prima: number | null
  dopo: number
  data: string
  importante: boolean
}

export interface CodiceDaImparare {
  articoloId: string
  fornitoreId: string
  codice: string
}

/**
 * Acquisto con un codice del fornitore che porta all'articolo: aggiorna descrizione del fornitore, ultimo acquisto e (con
 * la fattura) ultimo costo del codice. Uno per codice: vale il documento più recente e, nello stesso giorno, il prezzo
 * più alto.
 */
export interface AcquistoCodice {
  fornitoreId: string
  codice: string
  descrizione: string
  data: string
  /** Fattura: costo per unità dell'articolo. Bolle: null. */
  costo: number | null
}

/** Riga di fattura non riconosciuta: una sola per codice (o descrizione) e documento, con il prezzo più alto. */
export interface RigaCodaFattura {
  chiave: string
  fornitoreId: string
  documento: string
  data: string
  codiceFornitore: string | null
  descrizione: string
  unita: string
  quantita: number | null
  costo: number
}

export interface AnteprimaCarichi {
  tipo: TipoCarico
  righe: RigaCarico[]
  bolle: BollaCarico[]
  costi: CostoCarico[]
  codici: CodiceDaImparare[]
  coda: RigaCodaFattura[]
  acquisti: AcquistoCodice[]
}

interface ContestoCarichi {
  articoli: Articolo[]
  fornitori: Pick<Fornitore, 'id' | 'denominazione'>[]
  codici: CodiceFornitore[]
  /** Codici produttore: riconoscono un articolo anche con un fornitore nuovo (marca e codice nella riga). */
  produttori: CodiceProduttore[]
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

/**
 * Legge le righe e trova fornitori, articoli e lavori. Per le bolle prepara bolle e righe da caricare; per la fattura
 * i costi che cambiano. In tutti e due i casi elenca i codici fornitore da imparare e le righe da abbinare.
 */
export function preparaCarichi(
  file: FileLetto,
  rigaIntestazioni: number,
  colonne: Map<CampoCarico, number>,
  contesto: ContestoCarichi,
  tipo: TipoCarico,
): AnteprimaCarichi {
  const perCodice = new Map(contesto.articoli.map((a) => [a.codice.toLowerCase(), a]))
  const perId = new Map(contesto.articoli.map((a) => [a.id, a]))
  const codiciPresenti = indiceCodici(contesto.codici)
  const produttori = indiceProduttore(contesto.produttori)
  const bolle = new Map<string, BollaCarico>()
  const codici = new Map<string, CodiceDaImparare>()
  const coda = new Map<string, RigaCodaFattura>()
  const righe: RigaCarico[] = []

  file.righe.slice(rigaIntestazioni + 1).forEach((cella, indice) => {
    const numero = rigaIntestazioni + indice + 2
    const testo = (campo: CampoCarico) => {
      const i = colonne.get(campo)
      return i === undefined ? '' : (cella[i] ?? '').trim()
    }
    if (cella.every((c) => !(c ?? '').trim())) return
    const avvisi: string[] = []
    const riga: RigaCarico = {
      numero,
      esito: 'errore',
      errore: null,
      avvisi,
      fornitoreId: '',
      chiaveBolla: '',
      documento: pulisciTesto(testo('documento')),
      data: '',
      codiceFornitore: pulisciTesto(testo('codice_fornitore')),
      descrizione: pulisciTesto(testo('descrizione')) ?? '',
      unita: normalizzaUnita(testo('unita_misura')) ?? 'pz',
      quantita: null,
      costo: null,
      articolo: null,
      come: '',
      aggiornaCosto: false,
      notaCosto: null,
      conversione: null,
    }
    righe.push(riga)
    const sbaglio = (messaggio: string) => {
      riga.errore = messaggio
    }

    const nomeFornitore = pulisciTesto(testo('fornitore'))
    const fornitore = nomeFornitore ? trovaFornitore(contesto.fornitori, nomeFornitore) : undefined
    if (!nomeFornitore) return sbaglio('Manca il fornitore.')
    if (!fornitore) return sbaglio(`Fornitore "${nomeFornitore}" non trovato: scrivilo come nell'elenco dei fornitori o aggiungilo lì.`)
    riga.fornitoreId = fornitore.id
    const numeroBolla = testo('bolla').replace(/\s+/g, ' ')
    if (tipo === 'bolle' && !numeroBolla) return sbaglio('Manca il numero della bolla.')
    if (tipo === 'fattura' && !riga.documento) return sbaglio('Manca il numero della fattura nella colonna Documento.')
    const dataTesto = testo('data')
    const data = leggiData(dataTesto)
    if (!data) return sbaglio(dataTesto ? `Data non leggibile ("${dataTesto}"): scrivila come 31/10/2026.` : 'Manca la data.')
    riga.data = data

    const testoQuantita = testo('quantita')
    const quantita = testoQuantita ? leggiNumero(testoQuantita, false) : null
    if (tipo === 'bolle' && (quantita === null || Number.isNaN(quantita))) return sbaglio('Quantità mancante o non leggibile.')
    if (quantita !== null && Number.isNaN(quantita)) return sbaglio('Quantità non leggibile.')
    riga.quantita = quantita
    const testoCosto = testo('costo')
    const costo = testoCosto ? leggiNumero(testoCosto, false) : null
    if (tipo === 'fattura' && (costo === null || Number.isNaN(costo))) return sbaglio('Costo unitario mancante o non leggibile.')
    if (costo !== null && Number.isNaN(costo)) return sbaglio('Costo unitario non leggibile.')
    riga.costo = costo

    let bolla: BollaCarico | undefined
    if (tipo === 'bolle') {
      const chiaveBolla = `${fornitore.id}|${numeroBolla.toLowerCase()}|${data}`
      riga.chiaveBolla = chiaveBolla
      const cantiere = pulisciTesto(testo('cantiere'))
      bolla = bolle.get(chiaveBolla)
      if (!bolla) {
        const lavoro = cantiere ? trovaLavoro(contesto.lavori, cantiere) : undefined
        bolla = {
          chiave: chiaveBolla,
          fornitoreId: fornitore.id,
          fornitore: fornitore.denominazione,
          numero: numeroBolla,
          data,
          documento: riga.documento,
          cantiere,
          lavoroId: cantiere ? (lavoro?.id ?? undefined) : null,
          giaCaricata: contesto.bolleCaricate.has(chiaveBolla),
        }
        bolle.set(chiaveBolla, bolla)
      } else if (cantiere && !bolla.cantiere) {
        bolla.cantiere = cantiere
        bolla.lavoroId = trovaLavoro(contesto.lavori, cantiere)?.id ?? undefined
      }
      if (bolla.giaCaricata) {
        riga.esito = 'gia-caricata'
        return
      }
    }

    // L'articolo: per codice interno, altrimenti per codice del fornitore, altrimenti per marca e codice produttore (con un
    // avviso da controllare), altrimenti va abbinato.
    const codiceInterno = testo('codice')
    const chiaveFornitore = riga.codiceFornitore ? `${fornitore.id}|${chiaveCodice(riga.codiceFornitore)}` : null
    const daCodiceFornitore = chiaveFornitore ? codiciPresenti.get(chiaveFornitore) : undefined
    // Codice fornitore imparato da una riga precedente dello stesso file (per codice interno o codice produttore).
    const imparato = !codiceInterno && !daCodiceFornitore && chiaveFornitore ? codici.get(chiaveFornitore) : undefined
    const daProduttore =
      !codiceInterno && !daCodiceFornitore && !imparato
        ? riconosciDaProduttore(cercaProduttore(produttori, riga.codiceFornitore, riga.descrizione))
        : null
    const articoloProduttore = daProduttore ? perId.get(daProduttore.codice.articolo_id) : undefined
    if (codiceInterno) {
      const articolo = perCodice.get(codiceInterno.toLowerCase())
      if (!articolo) return sbaglio(`Il codice articolo ${codiceInterno} non c'è in magazzino. Lascialo vuoto e la riga andrà da abbinare.`)
      riga.articolo = articolo
      riga.come = 'Per codice articolo'
      if (riga.codiceFornitore && chiaveFornitore) {
        if (!daCodiceFornitore) {
          if (!codici.has(chiaveFornitore))
            codici.set(chiaveFornitore, { articoloId: articolo.id, fornitoreId: fornitore.id, codice: riga.codiceFornitore })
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
    } else if (imparato && perId.get(imparato.articoloId)) {
      riga.articolo = perId.get(imparato.articoloId) ?? null
      riga.come = 'Per codice fornitore, imparato da una riga sopra'
    } else if (daProduttore && articoloProduttore) {
      riga.articolo = articoloProduttore
      riga.come = 'Per codice produttore'
      const { marca, codice } = daProduttore.codice
      avvisi.push(
        `Riconosciuto da marca e codice produttore (${marca} ${codice}): controlla che sia l'articolo giusto.` +
          (riga.codiceFornitore ? ` Caricando, l'app impara anche il codice ${riga.codiceFornitore} di ${fornitore.denominazione}.` : ''),
      )
      if (riga.codiceFornitore && chiaveFornitore && !codici.has(chiaveFornitore))
        codici.set(chiaveFornitore, { articoloId: articoloProduttore.id, fornitoreId: fornitore.id, codice: riga.codiceFornitore })
    } else if (!riga.descrizione && !riga.codiceFornitore) {
      return sbaglio('Riga senza codice né descrizione: non si sa che articolo sia.')
    }
    if (riga.articolo && riga.articolo.tipo !== 'materiale') return sbaglio(`L'articolo ${riga.articolo.codice} è una lavorazione: non arriva con bolle e fatture.`)

    // Unità del documento (dopo aver tradotto NR in pz, MT in m, CF in conf...). Se il codice del fornitore della riga porta
    // a questo articolo e dice che il fornitore vende in confezioni (1 sf = 10 pz), la riga si converte: quantità per il
    // fattore, costo diviso per il fattore. Vale quando il documento è nell'unità del fornitore o non la scrive. Se invece
    // l'unità è diversa e non c'è un fattore, la riga si carica così com'è e l'app lo segnala.
    const unitaScritta = normalizzaUnita(testo('unita_misura'))
    const unitaArticolo = riga.articolo ? normalizzaUnita(riga.articolo.unita_misura) : null
    const confezione =
      riga.articolo && daCodiceFornitore?.articolo_id === riga.articolo.id && daCodiceFornitore.fattore && daCodiceFornitore.unita_misura
        ? { unita: normalizzaUnita(daCodiceFornitore.unita_misura) ?? daCodiceFornitore.unita_misura, fattore: daCodiceFornitore.fattore }
        : null
    if (confezione && unitaArticolo && confezione.unita !== unitaArticolo && (!unitaScritta || unitaScritta === confezione.unita)) {
      const sulDocumento = [
        riga.quantita !== null ? `${numeroInTesto(riga.quantita, 0, 3)} ${confezione.unita}` : null,
        riga.costo !== null ? `a ${euro(riga.costo)}` : null,
      ]
        .filter(Boolean)
        .join(' ')
      riga.conversione = `Convertita: sul documento ${sulDocumento} (1 ${confezione.unita} = ${numeroInTesto(confezione.fattore, 0, 4)} ${unitaArticolo}).`
      if (riga.quantita !== null) riga.quantita = Math.round(riga.quantita * confezione.fattore * 1000) / 1000
      if (riga.costo !== null) riga.costo = Math.round((riga.costo / confezione.fattore) * 10000) / 10000
      riga.unita = unitaArticolo
    } else if (unitaScritta && unitaArticolo && unitaScritta !== unitaArticolo) {
      const fattore =
        riga.codiceFornitore && (daCodiceFornitore?.articolo_id === riga.articolo?.id || !daCodiceFornitore)
          ? ` Se il fornitore lo vende sempre in ${unitaScritta}, scrivi sul suo codice nella scheda dell'articolo quanti ${unitaArticolo} ci sono in 1 ${unitaScritta}: dalla volta dopo l'app converte da sola.`
          : ''
      avvisi.push(
        (tipo === 'bolle'
          ? `Unità diversa: sul documento ${unitaScritta}, l'articolo è in ${unitaArticolo}. Controlla la quantità: scrivila in ${unitaArticolo} e cambia l'unità in ${unitaArticolo}.`
          : `Unità diversa: sul documento ${unitaScritta}, l'articolo è in ${unitaArticolo}. Controlla che il costo sia per ${unitaArticolo}.`) + fattore,
      )
    }

    if (tipo === 'bolle') {
      if ((quantita ?? 0) <= 0) {
        riga.esito = 'saltata'
        avvisi.push((quantita ?? 0) < 0 ? 'Reso: non si carica.' : 'Quantità zero: non si carica.')
        return
      }
      if (costo !== null && costo > 0) avvisi.push("Il costo della bolla resta sulla riga: il costo dell'articolo lo aggiorna la fattura.")
      riga.esito = riga.articolo ? 'carica' : 'da-abbinare'
      return
    }

    // Fattura: conta solo il costo.
    if ((quantita ?? 0) < 0 || (costo ?? 0) < 0) {
      riga.esito = 'saltata'
      avvisi.push('Reso o nota di credito: il costo non cambia.')
      return
    }
    if ((costo ?? 0) === 0) {
      riga.esito = 'saltata'
      avvisi.push('Costo zero (omaggio?): il costo non cambia.')
      return
    }
    if (riga.articolo) {
      riga.esito = 'costo'
      return
    }
    riga.esito = 'da-abbinare'
    const chiaveCoda = `${fornitore.id}|${riga.documento}|${riga.codiceFornitore ? chiaveCodice(riga.codiceFornitore) : `d|${normale(riga.descrizione)}`}`
    const gia = coda.get(chiaveCoda)
    if (!gia)
      coda.set(chiaveCoda, {
        chiave: chiaveCoda,
        fornitoreId: fornitore.id,
        documento: riga.documento ?? '',
        data,
        codiceFornitore: riga.codiceFornitore,
        descrizione: riga.descrizione || riga.codiceFornitore || '',
        unita: riga.unita,
        quantita,
        costo: costo ?? 0,
      })
    else if ((costo ?? 0) > gia.costo) gia.costo = costo ?? 0
  })

  // Costi (solo fattura): per ogni articolo vale il documento più recente e, dentro quel documento, il prezzo più alto.
  const costi: CostoCarico[] = []
  if (tipo === 'fattura') {
    const perArticolo = new Map<string, RigaCarico[]>()
    for (const r of righe) {
      if (r.esito !== 'costo' || !r.articolo) continue
      perArticolo.set(r.articolo.id, [...(perArticolo.get(r.articolo.id) ?? []), r])
    }
    for (const [articoloId, elenco] of perArticolo) {
      const dataDocumento = new Map<string, string>()
      for (const r of elenco) {
        const d = r.documento ?? ''
        if (!dataDocumento.has(d) || r.data > (dataDocumento.get(d) ?? '')) dataDocumento.set(d, r.data)
      }
      const [documento, data] = [...dataDocumento.entries()].sort((a, b) => b[1].localeCompare(a[1]))[0]
      const dopo = Math.max(...elenco.filter((r) => (r.documento ?? '') === documento).map((r) => r.costo ?? 0))
      const articolo = perId.get(articoloId)
      if (!articolo) continue
      if (articolo.costo_acquisto !== null && Math.abs(articolo.costo_acquisto - dopo) < 0.00005) {
        for (const r of elenco) r.notaCosto = 'In magazzino il costo è già questo.'
        continue
      }
      if (articolo.costo_aggiornato_il && articolo.costo_aggiornato_il > data) {
        for (const r of elenco)
          if (!r.avvisi.some((a) => a.startsWith('Costo più recente')))
            r.avvisi.push(`Costo più recente già in magazzino (${dataInTesto(articolo.costo_aggiornato_il)}): non cambia.`)
        continue
      }
      // La riga che dà il costo: la prima del documento più recente con il prezzo più alto. Le altre lo dicono.
      const daCosto = elenco.find((r) => (r.documento ?? '') === documento && (r.costo ?? 0) === dopo)
      for (const r of elenco)
        if (r === daCosto) r.aggiornaCosto = true
        else r.notaCosto = 'Il costo nuovo lo dà un\'altra riga dello stesso articolo (documento più recente o prezzo più alto).'
      const v = variazione(articolo.costo_acquisto, dopo)
      costi.push({
        articoloId,
        etichetta: `${articolo.codice} ${articolo.descrizione}`,
        prima: articolo.costo_acquisto,
        dopo,
        data,
        importante: v === null || Math.abs(v) > SOGLIA_VARIAZIONE,
      })
    }
  }

  // Acquisti per i codici del fornitore che portano all'articolo della riga (già noti o imparati adesso).
  const acquisti = new Map<string, AcquistoCodice>()
  for (const r of righe) {
    if ((r.esito !== 'carica' && r.esito !== 'costo') || !r.articolo || !r.codiceFornitore) continue
    const chiave = `${r.fornitoreId}|${chiaveCodice(r.codiceFornitore)}`
    const noto = codiciPresenti.get(chiave)
    const suo = noto ? noto.articolo_id === r.articolo.id : codici.get(chiave)?.articoloId === r.articolo.id
    if (!suo) continue
    const costo = tipo === 'fattura' ? r.costo : null
    const gia = acquisti.get(chiave)
    if (!gia || r.data > gia.data)
      acquisti.set(chiave, { fornitoreId: r.fornitoreId, codice: r.codiceFornitore, descrizione: r.descrizione, data: r.data, costo })
    else if (r.data === gia.data && costo !== null && (gia.costo === null || costo > gia.costo)) gia.costo = costo
  }

  return {
    tipo,
    righe,
    bolle: [...bolle.values()],
    costi,
    codici: [...codici.values()],
    coda: [...coda.values()],
    acquisti: [...acquisti.values()],
  }
}

// ---------------------------------------------------------------------------
// Scrittura
// ---------------------------------------------------------------------------

export interface RisultatoCarichi {
  bolle: number
  righe: number
  coda: number
  costi: number
  codici: number
}

const arrotonda = (valore: number | null, decimali: number) =>
  valore === null ? null : Math.round(valore * 10 ** decimali) / 10 ** decimali

/**
 * Registra tutto in un colpo solo con la funzione registra_carichi del database: codici fornitore imparati, bolle nuove
 * con le loro righe (quelle non riconosciute senza articolo e nella coda), costi, righe di fattura da abbinare e ultimo
 * acquisto dei codici fornitore. Se
 * qualcosa non va non resta scritto niente. `destinazioni` dice per ogni bolla il lavoro scelto, o null per il magazzino.
 */
export async function eseguiCarichi(anteprima: AnteprimaCarichi, destinazioni: Map<string, string | null>): Promise<RisultatoCarichi> {
  const bolle = anteprima.bolle.flatMap((bolla) => {
    if (bolla.giaCaricata) return []
    const righe = anteprima.righe.filter((r) => r.chiaveBolla === bolla.chiave && (r.esito === 'carica' || r.esito === 'da-abbinare'))
    if (righe.length === 0) return []
    return [
      {
        fornitore_id: bolla.fornitoreId,
        numero: bolla.numero,
        data: bolla.data,
        lavoro_id: destinazioni.get(bolla.chiave) ?? null,
        note: bolla.documento,
        righe: righe.map((r) => ({
          articolo_id: r.esito === 'carica' ? (r.articolo?.id ?? null) : null,
          codice_fornitore: r.codiceFornitore,
          descrizione: r.descrizione || r.articolo?.descrizione || r.codiceFornitore || '',
          unita_misura: r.unita,
          quantita: arrotonda(r.quantita, 3),
          costo: r.costo !== null && r.costo > 0 ? arrotonda(r.costo, 4) : null,
        })),
      },
    ]
  })
  const dati = {
    codici: anteprima.codici.map((c) => ({ articolo_id: c.articoloId, fornitore_id: c.fornitoreId, codice: c.codice })),
    bolle,
    costi: anteprima.costi.map((c) => ({ articolo_id: c.articoloId, costo: arrotonda(c.dopo, 4), data: c.data })),
    coda: anteprima.coda.map((c) => ({
      fornitore_id: c.fornitoreId,
      documento: c.documento,
      data: c.data,
      codice_fornitore: c.codiceFornitore,
      descrizione: c.descrizione,
      unita_misura: c.unita,
      quantita: arrotonda(c.quantita, 3),
      costo: arrotonda(c.costo, 4),
    })),
    acquisti: anteprima.acquisti.map((a) => ({
      fornitore_id: a.fornitoreId,
      codice: a.codice,
      descrizione: a.descrizione || null,
      data: a.data,
      costo: arrotonda(a.costo, 4),
    })),
  }
  const { data, error } = await supabase.rpc('registra_carichi', { dati })
  if (error)
    throw new Error(
      error.code === '23505'
        ? 'una delle bolle è già stata caricata nel frattempo. Non è stato scritto niente: ricarica il file.'
        : `${error.message}. Non è stato scritto niente.`,
    )
  return data as unknown as RisultatoCarichi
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

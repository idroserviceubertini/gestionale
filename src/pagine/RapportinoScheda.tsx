import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { CampoArticolo, type ArticoloScelto } from '../componenti/CampoArticolo'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { PannelloFoto } from '../componenti/PannelloFoto'
import { SceltaBolla } from '../componenti/SceltaBolla'
import { Gruppo } from '../componenti/Modulo'
import { SceltaCliente } from '../componenti/SceltaCliente'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaArticoli, leggiNumero, normalizzaUnita, numeroInTesto, oggiInItalia, type Articolo } from '../lib/articoli'
import {
  bollaNelTesto,
  bollaSicura,
  bolleCorrispondenti,
  caricaBolleRecenti,
  caricaRigheBolle,
  caricaUsoBolle,
  SENZA_NUMERO,
  testoBolla,
  type BollaBreve,
  type RigaBolla,
  type UsoBolla,
} from '../lib/bolleCantiere'
import { normalizzaComune, pulisciTesto } from '../lib/clienti'
import { formattaData, formattaDataOra, formattaEuro } from '../lib/formato'
import {
  caricaLavori,
  etichettaModalita,
  etichettaStato,
  etichettaTipo,
  STATI,
  statoIniziale,
  TIPI,
  type LavoroElenco,
} from '../lib/lavori'
import {
  attendiLettura,
  avviaLettura,
  etichettaModello,
  indicizzaArticoli,
  indirizziFoto,
  letturaDi,
  MODELLI_LETTURA,
  orarioLetto,
  personaDaNome,
  proponiArticoli,
  statoLettura,
  type LetturaIa,
} from '../lib/letturaRapportino'
import { caricaPersonale, mostraSoprannome, nomeCognome, salvaSoprannomi, type PersonaConSoprannomi } from '../lib/personale'
import {
  caricaRapportino,
  cercaLavori,
  eliminaRapportino,
  leggiOre,
  nomeGiaNoto,
  numeroCampo,
  oreDaOrari,
  proponiLavori,
  salvaRapportino,
  STATI_DAL_MODULO,
  testoOre,
  TIPI_RAPPORTINO,
  type DatiRapportino,
  type LavoroDelRapportino,
  type Orari,
  type RapportinoCompleto,
} from '../lib/rapportini'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'
import { useClienti } from '../lib/useClienti'
import { useImpostazioni } from '../lib/useImpostazioni'

// ---------------------------------------------------------------------------
// Il modulo: stessi campi e stesso ordine del rapportino cartaceo (progetto/modulo-rapportino.html)
// ---------------------------------------------------------------------------

let contatore = 0
const nuovaChiave = () => `riga-${++contatore}`

interface RigaSquadra extends Orari {
  chiave: string
  personale_id: string
  /** Nome scritto sul foglio, quando la riga arriva dalla lettura delle foto: si può ricordare come soprannome. */
  scritto: string
  /** Tariffa già registrata; vuota sulle righe nuove, che prendono quella delle impostazioni. */
  tariffa: number | null
}

interface RigaMateriale {
  chiave: string
  articolo: ArticoloScelto | null
  descrizione: string
  quantita: string
  unita: string
  prezzo: string
  /** Fornitore indicato sul foglio con una freccia: il materiale arriva con una sua bolla. */
  fornitore: string
  /** Riga arrivata dalla lettura delle foto: si propongono gli articoli che somigliano. */
  letta: boolean
  /** Bolla da cui viene il materiale ("vedi bolla" sul foglio): la quantità esce dal magazzino verso il lavoro. */
  bolla: BollaBreve | null
  /** Numero della bolla come scritto sul foglio (o SENZA_NUMERO), anche finché non è collegata. */
  bollaScritta: string
}

interface RigaExtra extends RigaMateriale {
  ore: string
  operai: string
  tariffa: number | null
}

interface Modulo {
  data: string
  tipo: string
  cliente: string
  via: string
  comune: string
  descrizione: string
  extraScritti: string
  statoLavoro: string
  note: string
  lavoro: LavoroDelRapportino | null
  squadra: RigaSquadra[]
  materiali: RigaMateriale[]
  extra: RigaExtra[]
}

function rigaSquadra(orari?: Orari): RigaSquadra {
  return {
    chiave: nuovaChiave(),
    personale_id: '',
    scritto: '',
    entrata: orari?.entrata ?? '',
    inizio_pausa: orari?.inizio_pausa ?? '',
    fine_pausa: orari?.fine_pausa ?? '',
    uscita: orari?.uscita ?? '',
    tariffa: null,
  }
}

const rigaMateriale = (): RigaMateriale => ({
  chiave: nuovaChiave(),
  articolo: null,
  descrizione: '',
  quantita: '',
  unita: '',
  prezzo: '',
  fornitore: '',
  letta: false,
  bolla: null,
  bollaScritta: '',
})

const rigaExtra = (): RigaExtra => ({ ...rigaMateriale(), ore: '', operai: '', tariffa: null })

function moduloNuovo(data: string, lavoro: LavoroDelRapportino | null): Modulo {
  return {
    data,
    tipo: 'privato',
    cliente: lavoro?.cliente?.denominazione ?? '',
    via: lavoro?.indirizzo ?? '',
    comune: lavoro?.comune ?? '',
    descrizione: '',
    extraScritti: '',
    statoLavoro: '',
    note: '',
    lavoro,
    squadra: [rigaSquadra(), rigaSquadra()],
    materiali: [rigaMateriale()],
    extra: [],
  }
}

const ora = (t: string | null) => (t ? t.slice(0, 5) : '')

function daRapportino(r: RapportinoCompleto): Modulo {
  const squadra = r.ore.map((o) => ({
    chiave: nuovaChiave(),
    personale_id: o.personale_id,
    scritto: '',
    entrata: ora(o.entrata),
    inizio_pausa: ora(o.inizio_pausa),
    fine_pausa: ora(o.fine_pausa),
    uscita: ora(o.uscita),
    tariffa: o.tariffa_oraria,
  }))
  return {
    data: r.data ?? '',
    tipo: r.tipo,
    cliente: r.cliente_scritto ?? '',
    via: r.indirizzo_scritto ?? '',
    comune: r.comune_scritto ?? '',
    descrizione: r.descrizione ?? '',
    extraScritti: r.extra_scritti ?? '',
    statoLavoro: r.stato_lavoro ?? '',
    note: r.note ?? '',
    lavoro: r.lavoro,
    squadra: squadra.length > 0 ? squadra : [rigaSquadra()],
    materiali: r.materiali.map((m) => ({
      chiave: nuovaChiave(),
      articolo: m.articolo_id ? { id: m.articolo_id, codice: m.articolo?.codice ?? '' } : null,
      descrizione: m.descrizione,
      quantita: numeroCampo(m.quantita),
      unita: m.unita_misura ?? '',
      prezzo: numeroCampo(m.prezzo_unitario, 4),
      fornitore: '',
      letta: false,
      bolla: m.bolla
        ? { id: m.bolla.id, numero: m.bolla.numero, data: m.bolla.data, fornitore: m.bolla.fornitore?.denominazione ?? '', lavoroId: m.bolla.lavoro_id }
        : null,
      bollaScritta: m.bolla_scritta ?? '',
    })),
    extra: r.extra.map((e) => ({
      chiave: nuovaChiave(),
      articolo: e.articolo_id ? { id: e.articolo_id, codice: e.articolo?.codice ?? '' } : null,
      descrizione: e.descrizione,
      quantita: numeroCampo(e.quantita),
      unita: e.unita_misura ?? '',
      prezzo: numeroCampo(e.prezzo_unitario, 4),
      fornitore: '',
      letta: false,
      bolla: null,
      bollaScritta: '',
      ore: numeroCampo(e.ore, 2),
      operai: e.operai ? String(e.operai) : '',
      tariffa: e.tariffa_oraria,
    })),
  }
}

function daElenco(l: LavoroElenco): LavoroDelRapportino {
  return {
    id: l.id,
    codice: l.codice ?? '',
    titolo: l.titolo,
    tipo: l.tipo,
    stato: l.stato,
    modalita: l.modalita,
    indirizzo: l.indirizzo,
    comune: l.comune,
    nomi_rapportini: l.nomi_rapportini,
    cliente: l.cliente ? { id: l.cliente.id, denominazione: l.cliente.denominazione } : null,
  }
}

// ---------------------------------------------------------------------------
// Dalla lettura delle foto al modulo, con i punti da controllare
// ---------------------------------------------------------------------------

/**
 * Un punto da controllare sulla foto. `chiave` dice quale campo evidenziare: il nome del campo del modulo (data, cliente,
 * descrizione...), oppure "squadra:<riga>", "squadra:<riga>:<campo>", "materiali:<riga>", "extra:<riga>", "foto".
 */
interface Segnalazione {
  chiave: string
  dove: string
  testo: string
}

const CAMPI_ORARIO = ['entrata', 'inizio_pausa', 'fine_pausa', 'uscita'] as const
const NOMI_CAMPI: Record<string, { chiave: string; dove: string }> = {
  data: { chiave: 'data', dove: 'Data' },
  tipo: { chiave: 'tipo', dove: 'Tipo' },
  cliente: { chiave: 'cliente', dove: 'Cliente' },
  via: { chiave: 'via', dove: 'Via' },
  comune: { chiave: 'comune', dove: 'Comune' },
  lavoro_svolto: { chiave: 'descrizione', dove: 'Lavoro svolto' },
  extra_scritti: { chiave: 'extraScritti', dove: 'Extra sul fronte' },
  stato_lavoro: { chiave: 'statoLavoro', dove: 'Stato del lavoro' },
  note: { chiave: 'note', dove: 'Note' },
}
const NOMI_ORARI: Record<string, string> = {
  operaio: 'operaio',
  entrata: 'entrata',
  inizio_pausa: 'inizio pausa',
  fine_pausa: 'fine pausa',
  uscita: 'uscita',
}

function daLettura(r: RapportinoCompleto, lettura: LetturaIa, persone: PersonaConSoprannomi[]): { modulo: Modulo; segnalati: Segnalazione[] } {
  const d = lettura.dati
  const segnalati: Segnalazione[] = []
  const tipoValido = TIPI_RAPPORTINO.some((t) => t.valore === d.tipo)
  const statoValido = STATI_DAL_MODULO.some((t) => t.valore === d.stato_lavoro)

  const squadra: RigaSquadra[] = d.squadra.map((s, i) => {
    const persona = personaDaNome(s.operaio, persone)
    const riga: RigaSquadra = {
      chiave: nuovaChiave(),
      personale_id: persona?.id ?? '',
      scritto: s.operaio.trim(),
      entrata: orarioLetto(s.entrata),
      inizio_pausa: orarioLetto(s.inizio_pausa),
      fine_pausa: orarioLetto(s.fine_pausa),
      uscita: orarioLetto(s.uscita),
      tariffa: null,
    }
    if (!persona) {
      segnalati.push({
        chiave: `squadra:${riga.chiave}:operaio`,
        dove: `Squadra, riga ${i + 1}`,
        testo: s.operaio.trim()
          ? `"${s.operaio.trim()}" non corrisponde a un solo soprannome o nome del personale: scegli la persona.`
          : 'Operaio non letto: sceglilo guardando la foto.',
      })
    }
    for (const campo of CAMPI_ORARIO) {
      if (s[campo].trim() && !riga[campo]) {
        segnalati.push({
          chiave: `squadra:${riga.chiave}:${campo}`,
          dove: `Squadra, riga ${i + 1}, ${NOMI_ORARI[campo]}`,
          testo: `"${s[campo]}" non è un orario: scrivilo guardando la foto.`,
        })
      }
    }
    return riga
  })

  const materiali: RigaMateriale[] = d.materiali.map((m, i) => {
    // "Vedi bolla 5092": il numero si ricorda a parte e la descrizione resta il materiale, per trovare l'articolo.
    const citata = bollaNelTesto(m.descrizione)
    const riga: RigaMateriale = {
      ...rigaMateriale(),
      descrizione: citata?.resto || m.descrizione.trim(),
      quantita: numeroCampo(m.quantita),
      unita: m.unita.trim(),
      fornitore: m.fornitore.trim(),
      letta: true,
      bollaScritta: citata?.numero ?? '',
    }
    const dove = `Materiali, riga ${i + 1}`
    if (citata && !citata.resto) {
      segnalati.push({
        chiave: `materiali:${riga.chiave}`,
        dove,
        testo: `Sul foglio c'è solo "vedi bolla${citata.numero === SENZA_NUMERO ? '' : ` ${citata.numero}`}": collega la bolla e usa Prendi le righe della bolla, poi correggi le quantità usate.`,
      })
    } else if (citata) {
      segnalati.push({
        chiave: `materiali:${riga.chiave}`,
        dove,
        testo: `Viene dalla bolla ${citata.numero === SENZA_NUMERO ? 'senza numero' : citata.numero}: controlla che sia collegata quella giusta e scegli l'articolo.`,
      })
    } else if (riga.fornitore) {
      segnalati.push({
        chiave: `materiali:${riga.chiave}`,
        dove,
        testo: `Arriva con una bolla di ${riga.fornitore}: collega la bolla, così il materiale esce dal magazzino verso il lavoro.`,
      })
    }
    return riga
  })

  const primaRigaExtra = d.extra_scritti.split('\n')[0]?.trim() ?? ''
  const extra: RigaExtra[] = d.extra.map((e, i) => {
    const daFronte = !e.materiale.trim() && d.extra.length === 1 && primaRigaExtra !== ''
    const riga: RigaExtra = {
      ...rigaExtra(),
      descrizione: e.materiale.trim() || (daFronte ? primaRigaExtra : ''),
      quantita: numeroCampo(e.quantita),
      unita: e.unita.trim(),
      ore: numeroCampo(e.ore, 2),
      operai: e.operai ? String(e.operai) : '',
      letta: true,
    }
    if (daFronte) {
      segnalati.push({
        chiave: `extra:${riga.chiave}`,
        dove: `Extra, riga ${i + 1}`,
        testo: 'Sul retro manca il materiale: come descrizione ho messo l\'extra scritto sul fronte.',
      })
    }
    return riga
  })

  // I dubbi di Claude, con il campo a cui si riferiscono.
  for (const dubbio of d.dubbi) {
    const parti = dubbio.campo.split('.')
    const n = Number(parti[1]) - 1
    let chiave = 'foto'
    let dove = 'Foto'
    if (NOMI_CAMPI[parti[0]]) {
      ;({ chiave, dove } = NOMI_CAMPI[parti[0]])
    } else if (parti[0] === 'squadra' && squadra[n]) {
      const campo = parti[2] && NOMI_ORARI[parti[2]] ? parti[2] : ''
      chiave = campo ? `squadra:${squadra[n].chiave}:${campo}` : `squadra:${squadra[n].chiave}`
      dove = `Squadra, riga ${n + 1}${campo ? `, ${NOMI_ORARI[campo]}` : ''}`
    } else if (parti[0] === 'materiali' && materiali[n]) {
      chiave = `materiali:${materiali[n].chiave}`
      dove = `Materiali, riga ${n + 1}`
    } else if (parti[0] === 'extra' && extra[n]) {
      chiave = `extra:${extra[n].chiave}`
      dove = `Extra, riga ${n + 1}`
    } else if (parti[0] === 'foto' && parti[1]) {
      dove = `Foto ${parti[1]}`
    }
    segnalati.push({ chiave, dove, testo: dubbio.testo })
  }

  const data = /^\d{4}-\d{2}-\d{2}$/.test(d.data) ? d.data : (r.data ?? '')
  if (!data) segnalati.push({ chiave: 'data', dove: 'Data', testo: `Data non letta${d.data_scritta ? ` (sul foglio: "${d.data_scritta}")` : ''}: scrivila.` })

  // Nell'ordine del modulo, come si controlla il foglio: dall'alto del fronte al fondo del retro.
  const sezioni = ['data', 'tipo', 'cliente', 'via', 'comune', 'squadra', 'descrizione', 'extraScritti', 'statoLavoro', 'note', 'materiali', 'extra', 'foto']
  const righe: Record<string, { chiave: string }[]> = { squadra, materiali, extra }
  const posizione = (x: Segnalazione) => {
    const [sezione, riga, campo] = x.chiave.split(':')
    const n = righe[sezione]?.findIndex((y) => y.chiave === riga) ?? 0
    const c = campo ? (CAMPI_ORARIO as readonly string[]).indexOf(campo) + 2 : 0
    return sezioni.indexOf(sezione) * 10000 + Math.max(0, n) * 10 + c
  }
  segnalati.sort((a, b) => posizione(a) - posizione(b))

  return {
    segnalati,
    modulo: {
      data,
      tipo: tipoValido ? d.tipo : d.cliente.trim().toLowerCase() === 'magazzino' ? 'magazzino' : r.tipo,
      cliente: d.cliente.trim(),
      via: d.via.trim(),
      comune: d.comune.trim(),
      descrizione: d.lavoro_svolto.trim(),
      extraScritti: d.extra_scritti.trim(),
      statoLavoro: statoValido ? d.stato_lavoro : '',
      note: d.note.trim(),
      lavoro: r.lavoro,
      squadra: squadra.length > 0 ? squadra : [rigaSquadra()],
      materiali: materiali.length > 0 ? materiali : [rigaMateriale()],
      extra,
    },
  }
}

/** Il rapportino si compila dalla lettura finché è da verificare e non ha ancora righe salvate. */
function daCompilareConLettura(r: RapportinoCompleto): LetturaIa | null {
  if (r.stato !== 'da_verificare' || r.ore.length > 0 || r.materiali.length > 0 || r.extra.length > 0) return null
  return letturaDi(r.lettura_ia)
}

const squadraVuota = (r: RigaSquadra) => !r.personale_id && !r.entrata && !r.inizio_pausa && !r.fine_pausa && !r.uscita
const materialeVuoto = (r: RigaMateriale) => !r.descrizione.trim() && !r.quantita.trim() && !r.prezzo.trim()

/**
 * Collega da sole le bolle scritte sul foglio quando il numero corrisponde a una sola bolla caricata (o a una sola
 * consegnata nel cantiere del rapportino). Le altre restano da collegare, con le proposte.
 */
function collegaBolleLette(materiali: RigaMateriale[], bolle: BollaBreve[], lavoroId: string | null): RigaMateriale[] {
  return materiali.map((r) => {
    if (r.bolla || !r.bollaScritta || r.bollaScritta === SENZA_NUMERO) return r
    const b = bollaSicura(r.bollaScritta, bolle, lavoroId)
    return b ? { ...r, bolla: b } : r
  })
}

/** Quantità di un articolo arrivata con la bolla e già usata su altri rapportini. */
function contiBolla(righe: RigaBolla[] | undefined, usi: UsoBolla[], bollaId: string, articoloId: string) {
  const arrivati = (righe ?? []).filter((x) => x.articoloId === articoloId).reduce((s, x) => s + x.quantita, 0)
  const altrove = usi.filter((u) => u.bollaId === bollaId && u.articoloId === articoloId).reduce((s, u) => s + u.quantita, 0)
  return { arrivati, altrove }
}
const extraVuoto = (r: RigaExtra) => materialeVuoto(r) && !r.ore.trim() && !r.operai.trim()

/** Numero scritto in un campo: null se vuoto, NaN se non è un numero. */
function numero(testo: string): number | null {
  return leggiNumero(testo, false)
}

/** Importo di una riga di extra: quantità per prezzo più ore per operai per tariffa, come lo calcola il database. */
function importoExtra(r: RigaExtra, tariffa: number | null): number {
  const q = numero(r.quantita)
  const p = numero(r.prezzo)
  const h = leggiOre(r.ore)
  const o = numero(r.operai)
  const materiale = q !== null && p !== null && Number.isFinite(q) && Number.isFinite(p) ? q * p : 0
  const t = r.tariffa ?? tariffa ?? 0
  const lavoro = h !== null && Number.isFinite(h) ? h * (o !== null && Number.isFinite(o) ? o : 1) * t : 0
  return Math.round((materiale + lavoro) * 100) / 100
}

/** Dal modulo ai dati per salva_rapportino, con gli errori che impediscono di salvare. */
function prepara(
  m: Modulo,
  id: string | null,
  scelte: { ricordaNome: boolean; aggiornaStato: boolean },
): { dati: DatiRapportino | null; errori: string[] } {
  const errori: string[] = []
  const magazzino = m.tipo === 'magazzino'
  if (!m.data) errori.push('Indica la data del rapportino.')
  if (!magazzino && !m.lavoro) errori.push('Scegli il cantiere o l\'intervento, o creane uno nuovo.')

  const ore: DatiRapportino['ore'] = []
  const persone = new Set<string>()
  m.squadra.forEach((r, i) => {
    if (squadraVuota(r)) return
    const riga = `Squadra, riga ${i + 1}:`
    if (!r.personale_id) errori.push(`${riga} scegli l'operaio.`)
    else if (persone.has(r.personale_id)) errori.push(`${riga} l'operaio è già in un'altra riga. Una riga per operaio, con la sua pausa.`)
    persone.add(r.personale_id)
    const calcolo = oreDaOrari(r)
    if (calcolo.errore) errori.push(`${riga} ${calcolo.errore}`)
    ore.push({
      personale_id: r.personale_id,
      entrata: r.entrata,
      inizio_pausa: r.inizio_pausa || null,
      fine_pausa: r.fine_pausa || null,
      uscita: r.uscita,
      tariffa_oraria: magazzino ? null : r.tariffa,
    })
  })
  if (ore.length === 0) errori.push('Scrivi almeno un operaio della squadra con i suoi orari.')

  const materiali: DatiRapportino['materiali'] = []
  const extra: DatiRapportino['extra'] = []
  if (!magazzino) {
    m.materiali.forEach((r, i) => {
      if (materialeVuoto(r)) return
      const riga = `Materiali, riga ${i + 1}:`
      const q = numero(r.quantita)
      const p = numero(r.prezzo)
      if (!r.descrizione.trim()) errori.push(`${riga} scrivi il materiale.`)
      if (q === null || !Number.isFinite(q) || q <= 0) errori.push(`${riga} la quantità deve essere un numero maggiore di zero.`)
      if (p !== null && (!Number.isFinite(p) || p < 0)) errori.push(`${riga} il prezzo deve essere un numero, per esempio 12,50.`)
      materiali.push({
        articolo_id: r.articolo?.id ?? null,
        descrizione: r.descrizione.replace(/\s+/g, ' ').trim(),
        quantita: q ?? 0,
        unita_misura: normalizzaUnita(r.unita),
        prezzo_unitario: p !== null && Number.isFinite(p) ? p : null,
        bolla_id: r.bolla?.id ?? null,
        bolla_scritta: r.bollaScritta.trim() || null,
      })
    })
    m.extra.forEach((r, i) => {
      if (extraVuoto(r)) return
      const riga = `Extra, riga ${i + 1}:`
      const q = numero(r.quantita)
      const p = numero(r.prezzo)
      const h = leggiOre(r.ore)
      const o = numero(r.operai)
      if (!r.descrizione.trim()) errori.push(`${riga} scrivi il materiale o il lavoro.`)
      if (q !== null && (!Number.isFinite(q) || q <= 0)) errori.push(`${riga} la quantità deve essere un numero maggiore di zero.`)
      if (p !== null && (!Number.isFinite(p) || p < 0)) errori.push(`${riga} il prezzo deve essere un numero, per esempio 12,50.`)
      if (h !== null && (!Number.isFinite(h) || h <= 0 || h > 24)) errori.push(`${riga} le ore devono essere un numero, per esempio 4 o 2,5.`)
      if (o !== null && (!Number.isFinite(o) || o < 1 || !Number.isInteger(o))) errori.push(`${riga} il numero di operai deve essere 1, 2, 3...`)
      if (q === null && h === null) errori.push(`${riga} indica la quantità o le ore.`)
      extra.push({
        articolo_id: r.articolo?.id ?? null,
        descrizione: r.descrizione.replace(/\s+/g, ' ').trim(),
        quantita: q !== null && Number.isFinite(q) ? q : null,
        unita_misura: normalizzaUnita(r.unita),
        prezzo_unitario: p !== null && Number.isFinite(p) ? p : null,
        ore: h !== null && Number.isFinite(h) ? Math.round(h * 100) / 100 : null,
        operai: h !== null && o !== null && Number.isFinite(o) ? o : null,
        tariffa_oraria: h !== null ? r.tariffa : null,
      })
    })
  }

  if (errori.length > 0) return { dati: null, errori }
  const lavoro = magazzino ? null : m.lavoro
  return {
    errori,
    dati: {
      id,
      data: m.data,
      tipo: m.tipo,
      lavoro_id: lavoro?.id ?? null,
      cliente_scritto: m.cliente,
      indirizzo_scritto: m.via,
      comune_scritto: m.comune,
      descrizione: m.descrizione,
      extra_scritti: magazzino ? '' : m.extraScritti,
      stato_lavoro: magazzino ? null : m.statoLavoro || null,
      note: m.note,
      ore,
      materiali,
      extra,
      ricorda_nome: lavoro && scelte.ricordaNome && !nomeGiaNoto(m.cliente, lavoro) ? m.cliente : null,
      aggiorna_stato_lavoro: Boolean(lavoro && scelte.aggiornaStato && proponiStato(m.statoLavoro, lavoro)),
    },
  }
}

/** La data di `giorni` giorni fa, in Italia, come AAAA-MM-GG. */
function giorniFa(giorni: number): string {
  const d = new Date(`${oggiInItalia()}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - giorni)
  return d.toISOString().slice(0, 10)
}

/** Lo stato scritto dal tecnico si propone solo se è diverso e il lavoro non è già fatturato o incassato. */
function proponiStato(scritto: string, lavoro: LavoroDelRapportino): boolean {
  return Boolean(scritto) && scritto !== lavoro.stato && !['fatturato', 'incassato'].includes(lavoro.stato)
}

function etichettaPersona(p: PersonaConSoprannomi): string {
  const soprannomi = p.soprannomi.map(mostraSoprannome).join(', ')
  return soprannomi ? `${soprannomi} (${nomeCognome(p)})` : nomeCognome(p)
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; rapportino: RapportinoCompleto | null }
  | { stato: 'errore'; messaggio: string }

type Esito = { tipo: 'ok' | 'errore'; testo: string; righe?: string[]; link?: string } | null

// ---------------------------------------------------------------------------
// La schermata
// ---------------------------------------------------------------------------

export function RapportinoScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const [parametri] = useSearchParams()
  const naviga = useNavigate()
  const posizione = useLocation()
  // Dopo un salvataggio la pagina riceve l'esito da mostrare (rapportino salvato, ed eventualmente cosa manca).
  const statoArrivato = posizione.state as { salvato?: boolean; esito?: Esito } | null
  const esitoArrivato: Esito = statoArrivato?.esito ?? (statoArrivato?.salvato ? { tipo: 'ok', testo: 'Rapportino salvato.' } : null)
  const lavoroIniziale = parametri.get('lavoro')
  const dataIniziale = parametri.get('data') ?? ''

  const impostazioni = useImpostazioni()
  const tariffa = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.tariffa_oraria : null

  const [lettura, setLettura] = useState<Lettura>(nuovo ? { stato: 'pronto', rapportino: null } : { stato: 'caricamento' })
  const [persone, setPersone] = useState<PersonaConSoprannomi[] | null>(null)
  const [lavori, setLavori] = useState<LavoroElenco[] | null>(null)
  const [articoli, setArticoli] = useState<Articolo[] | null>(null)
  const [bolle, setBolle] = useState<BollaBreve[] | null>(null)
  // Righe delle bolle collegate e quanto ne usano gli altri rapportini, per i controlli e per riempire le righe.
  const [datiBolle, setDatiBolle] = useState<{ righe: Map<string, RigaBolla[]>; usi: UsoBolla[] }>({ righe: new Map(), usi: [] })
  const [sceltaBolla, setSceltaBolla] = useState<string | null>(null)
  /** Righe dei materiali spuntate per collegarle tutte insieme alla stessa bolla. */
  const [righeScelte, setRigheScelte] = useState<Set<string>>(new Set())
  const [sceltaBollaInsieme, setSceltaBollaInsieme] = useState(false)
  const [nienteDallaBolla, setNienteDallaBolla] = useState<string | null>(null)
  const [modulo, setModulo] = useState<Modulo>(() => moduloNuovo(dataIniziale || oggiInItalia(), null))
  const [iniziale, setIniziale] = useState<Modulo>(modulo)
  const [ricordaNome, setRicordaNome] = useState(true)
  const [aggiornaStato, setAggiornaStato] = useState(true)
  const [cercaLavoro, setCercaLavoro] = useState('')
  const [creaLavoro, setCreaLavoro] = useState(false)
  const [doppioni, setDoppioni] = useState<{ id: string; numero: number }[]>([])
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(esitoArrivato)
  // Foto e lettura con l'IA
  const [fotoUrl, setFotoUrl] = useState<string[]>([])
  const [segnalati, setSegnalati] = useState<Segnalazione[]>([])
  const [nonRicordare, setNonRicordare] = useState<Set<string>>(new Set())
  const [modelloRilettura, setModelloRilettura] = useState('')
  // rileggendo: la scheda aspetta la fine di una lettura (avviata qui o già in corso quando si è aperto il rapportino).
  const [rileggendo, setRileggendo] = useState(false)
  const [erroreLettura, setErroreLettura] = useState('')
  // Lettura finita mentre il modulo aveva correzioni non salvate: si mostra solo su richiesta.
  const [letturaArrivata, setLetturaArrivata] = useState<RapportinoCompleto | null>(null)
  const rilettoQui = useRef(false)
  const modificatoRef = useRef(false)

  /** Mostra un rapportino: dalla lettura delle foto se è da verificare e non ha ancora righe, altrimenti com'è salvato. */
  async function mostra(r: RapportinoCompleto) {
    const daLeggere = daCompilareConLettura(r)
    let m = daRapportino(r)
    let punti: Segnalazione[] = []
    if (daLeggere) {
      const tutte = await caricaPersonale()
      ;({ modulo: m, segnalati: punti } = daLettura(r, daLeggere, tutte))
      if (m.materiali.some((x) => x.bollaScritta)) {
        const elenco = await caricaBolleRecenti().catch(() => [])
        m = { ...m, materiali: collegaBolleLette(m.materiali, elenco, m.lavoro?.id ?? null) }
      }
    }
    setLettura({ stato: 'pronto', rapportino: r })
    setModulo(m)
    setIniziale(m)
    setSegnalati(punti)
    setNonRicordare(new Set())
    setLetturaArrivata(null)
  }

  useEffect(() => {
    caricaPersonale().then(setPersone, (e: Error) => setEsito({ tipo: 'errore', testo: `Impossibile leggere il personale: ${e.message}` }))
    caricaLavori().then(setLavori, (e: Error) => setEsito({ tipo: 'errore', testo: `Impossibile leggere i lavori: ${e.message}` }))
    caricaArticoli().then(setArticoli, () => setArticoli([]))
    caricaBolleRecenti().then(setBolle, () => setBolle([]))
  }, [])

  // Rapportino nuovo: si riparte vuoto, con la data e il lavoro indicati nell'indirizzo (per esempio dalla scheda del lavoro).
  useEffect(() => {
    setRicordaNome(true)
    setAggiornaStato(true)
    setCercaLavoro('')
    setCreaLavoro(false)
    setEsito(esitoArrivato)
    setErroreLettura('')
    setLetturaArrivata(null)
    setModelloRilettura('')
    if (nuovo) {
      setSegnalati([])
      setLettura({ stato: 'pronto', rapportino: null })
      const vuoto = moduloNuovo(dataIniziale || oggiInItalia(), null)
      setModulo(vuoto)
      setIniziale(vuoto)
      return
    }
    let attivo = true
    setLettura({ stato: 'caricamento' })
    caricaRapportino(id)
      .then(async (r) => {
        if (!attivo) return
        if (!r) return setLettura({ stato: 'errore', messaggio: 'Rapportino non trovato.' })
        await mostra(r)
      })
      .catch((e: Error) => attivo && setLettura({ stato: 'errore', messaggio: e.message }))
    return () => {
      attivo = false
    }
    // posizione.key cambia a ogni navigazione, anche verso lo stesso indirizzo (Salva e inserisci il prossimo).
  }, [id, nuovo, dataIniziale, posizione.key])

  // Le foto si vedono con indirizzi temporanei, chiesti all'archivio quando cambia il rapportino.
  const percorsiFoto = lettura.stato === 'pronto' ? (lettura.rapportino?.foto ?? []) : []
  const chiaveFoto = percorsiFoto.join('|')
  useEffect(() => {
    if (!chiaveFoto) {
      setFotoUrl([])
      return
    }
    let attivo = true
    indirizziFoto(chiaveFoto.split('|')).then(
      (u) => attivo && setFotoUrl(u),
      () => attivo && setFotoUrl([]),
    )
    return () => {
      attivo = false
    }
  }, [chiaveFoto])

  // Dalla scheda di un lavoro: il rapportino nuovo parte con quel lavoro già scelto.
  useEffect(() => {
    if (!nuovo || !lavoroIniziale || !lavori) return
    const l = lavori.find((x) => x.id === lavoroIniziale)
    if (!l) return
    const m = moduloNuovo(dataIniziale || oggiInItalia(), daElenco(l))
    setModulo(m)
    setIniziale(m)
  }, [nuovo, lavoroIniziale, lavori, dataIniziale])

  // Un altro rapportino dello stesso giorno per lo stesso lavoro è spesso il secondo foglio dei materiali.
  const lavoroId = modulo.tipo === 'magazzino' ? null : (modulo.lavoro?.id ?? null)
  useEffect(() => {
    if (!lavoroId || !modulo.data) {
      setDoppioni([])
      return
    }
    let attivo = true
    let richiesta = supabase.from('rapportini').select('id, numero').eq('lavoro_id', lavoroId).eq('data', modulo.data)
    if (id) richiesta = richiesta.neq('id', id)
    richiesta.then(({ data }) => attivo && setDoppioni(data ?? []))
    return () => {
      attivo = false
    }
  }, [lavoroId, modulo.data, id])

  // Bolle collegate alle righe: si leggono le loro righe e gli usi sugli altri rapportini.
  const idBolle = [...new Set(modulo.materiali.map((r) => r.bolla?.id).filter((x): x is string => Boolean(x)))].sort().join(',')
  useEffect(() => {
    if (!idBolle) {
      setDatiBolle({ righe: new Map(), usi: [] })
      return
    }
    let attivo = true
    const ids = idBolle.split(',')
    Promise.all([caricaRigheBolle(ids), caricaUsoBolle(ids, id ?? null)]).then(
      ([righe, usi]) => attivo && setDatiBolle({ righe, usi }),
      () => attivo && setDatiBolle({ righe: new Map(), usi: [] }),
    )
    return () => {
      attivo = false
    }
  }, [idBolle, id])

  const modificato = JSON.stringify(modulo) !== JSON.stringify(iniziale)
  modificatoRef.current = modificato
  useAvvisoUscita(modificato)

  // Lettura in corso sul server (appena caricato dal telefono o riletto da qui): la scheda controlla ogni pochi secondi
  // e, quando Claude ha finito, mostra i dati letti. Se nel frattempo il modulo è stato corretto, chiede prima di sostituirlo.
  const idInLettura =
    lettura.stato === 'pronto' && lettura.rapportino && statoLettura(lettura.rapportino) === 'in_corso' ? lettura.rapportino.id : null
  useEffect(() => {
    if (!idInLettura) return
    let attivo = true
    setRileggendo(true)
    attendiLettura(idInLettura)
      .then(async (fine) => {
        const aggiornato = await caricaRapportino(idInLettura)
        if (!attivo || !aggiornato) return
        const forza = rilettoQui.current
        rilettoQui.current = false
        if (fine === 'fatta' && (forza || !modificatoRef.current)) {
          await mostra(aggiornato)
          setEsito({ tipo: 'ok', testo: 'Rapportino letto dalle foto. Controlla i campi confrontandoli con la foto, poi salvalo.' })
          return
        }
        // Errore, interruzione o modulo già corretto: si aggiorna solo lo stato della lettura, il modulo resta com'è.
        setLettura({ stato: 'pronto', rapportino: aggiornato })
        if (fine === 'fatta') setLetturaArrivata(aggiornato)
      })
      .catch((e: Error) => attivo && setErroreLettura(`Impossibile sapere se la lettura è finita: ${e.message}`))
      .finally(() => attivo && setRileggendo(false))
    return () => {
      attivo = false
      setRileggendo(false)
    }
  }, [idInLettura])

  const magazzino = modulo.tipo === 'magazzino'

  const proposte = useMemo(
    () => (lavori && !modulo.lavoro ? proponiLavori(lavori, { cliente: modulo.cliente, via: modulo.via, comune: modulo.comune }) : []),
    [lavori, modulo.lavoro, modulo.cliente, modulo.via, modulo.comune],
  )
  const trovati = useMemo(() => (lavori ? cercaLavori(lavori, cercaLavoro) : []), [lavori, cercaLavoro])

  // Articoli che somigliano ai materiali letti dalle foto, finché non se ne sceglie uno.
  const indiceArticoli = useMemo(() => (articoli ? indicizzaArticoli(articoli) : null), [articoli])
  const chiaveProposte = modulo.materiali.map((r) => (r.letta && !r.articolo ? `${r.chiave}=${r.descrizione}` : '')).join('|')
  const proposteArticoli = useMemo(() => {
    const mappa = new Map<string, Articolo[]>()
    if (!indiceArticoli) return mappa
    for (const parte of chiaveProposte.split('|')) {
      if (!parte) continue
      const [chiave, descrizione] = [parte.slice(0, parte.indexOf('=')), parte.slice(parte.indexOf('=') + 1)]
      const trovati = proponiArticoli(descrizione, indiceArticoli, 3)
      if (trovati.length > 0) mappa.set(chiave, trovati)
    }
    return mappa
  }, [indiceArticoli, chiaveProposte])

  /** Un campo toccato a mano si considera controllato: la sua segnalazione sparisce. */
  function controllato(...chiavi: string[]) {
    setSegnalati((attuali) => (attuali.some((x) => chiavi.includes(x.chiave)) ? attuali.filter((x) => !chiavi.includes(x.chiave)) : attuali))
  }

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    controllato(campo)
    setEsito(null)
  }

  function cambiaRiga<K extends 'squadra' | 'materiali' | 'extra'>(elenco: K, chiave: string, modifiche: Partial<Modulo[K][number]>) {
    setModulo((m) => ({ ...m, [elenco]: (m[elenco] as Modulo[K][number][]).map((r) => (r.chiave === chiave ? { ...r, ...modifiche } : r)) }))
    const campi = Object.keys(modifiche).map((k) => `${elenco}:${chiave}:${k === 'personale_id' ? 'operaio' : k}`)
    controllato(`${elenco}:${chiave}`, ...campi)
    setEsito(null)
  }

  function togliRiga(elenco: 'squadra' | 'materiali' | 'extra', chiave: string) {
    setModulo((m) => ({ ...m, [elenco]: (m[elenco] as { chiave: string }[]).filter((r) => r.chiave !== chiave) }))
    setSegnalati((attuali) => attuali.filter((x) => !x.chiave.startsWith(`${elenco}:${chiave}`)))
    if (elenco === 'materiali') spuntaRiga(chiave, false)
  }

  /** Classe per evidenziare un campo da controllare sulla foto (anche una riga intera, con il prefisso). */
  function daControllare(chiave: string, ancheDentro = false): string {
    return segnalati.some((x) => x.chiave === chiave || (ancheDentro && x.chiave.startsWith(`${chiave}:`))) ? ' da-controllare' : ''
  }

  // Soprannomi da ricordare: il nome letto sul foglio, se l'ufficio ha scelto una persona che non lo ha ancora.
  function soprannomeNuovo(r: RigaSquadra): { persona: PersonaConSoprannomi; soprannome: string } | null {
    const soprannome = r.scritto.replace(/\s+/g, ' ').trim().toLowerCase()
    if (!soprannome || !r.personale_id) return null
    const persona = (persone ?? []).find((p) => p.id === r.personale_id)
    // Già riconosciuto dai soprannomi o dal nome: non c'è niente da ricordare.
    if (!persona || persona.soprannomi.includes(soprannome) || personaDaNome(r.scritto, [persona])) return null
    return { persona, soprannome }
  }

  async function ricordaSoprannomi(): Promise<string[]> {
    const problemi: string[] = []
    const fatti = new Set<string>()
    for (const r of modulo.squadra) {
      const nuovo = soprannomeNuovo(r)
      if (!nuovo || nonRicordare.has(r.chiave) || fatti.has(nuovo.soprannome)) continue
      fatti.add(nuovo.soprannome)
      try {
        await salvaSoprannomi(nuovo.persona.id, [...nuovo.persona.soprannomi, nuovo.soprannome], nuovo.persona.soprannomi)
      } catch (e) {
        problemi.push(`Soprannome "${nuovo.soprannome}" non ricordato: ${(e as Error).message}`)
      }
    }
    if (fatti.size > 0) caricaPersonale().then(setPersone, () => undefined)
    return problemi
  }

  async function rileggi(r: RapportinoCompleto) {
    if (modificato && !window.confirm('Rileggendo le foto si perdono le correzioni non salvate. Continuare?')) return
    setEsito(null)
    setErroreLettura('')
    setLetturaArrivata(null)
    setRileggendo(true)
    try {
      await avviaLettura(r.id, modelloRilettura || undefined)
      // La lettura continua sul server: la scheda la segue da sola (vedi idInLettura) e mostra i dati quando finisce.
      rilettoQui.current = true
      setLettura({
        stato: 'pronto',
        rapportino: { ...r, lettura_stato: 'in_corso', lettura_errore: null, lettura_iniziata_il: new Date().toISOString() },
      })
    } catch (e) {
      setErroreLettura(`Lettura non partita: ${(e as Error).message}`)
      setRileggendo(false)
    }
  }

  function mostraLetturaArrivata() {
    if (!letturaArrivata) return
    if (modificato && !window.confirm('Mostrando i dati letti si perdono le correzioni non salvate. Continuare?')) return
    void mostra(letturaArrivata)
  }

  function aggiungiOperaio() {
    // La riga nuova riprende gli orari dell'ultima: di solito la squadra entra ed esce insieme.
    setModulo((m) => ({ ...m, squadra: [...m.squadra, rigaSquadra(m.squadra[m.squadra.length - 1])] }))
  }

  /**
   * Cambiare il testo di una riga legata a un articolo vuol dire cercarne un altro: si tolgono l'articolo e il suo prezzo,
   * così la ricerca riparte. "togli" invece stacca l'articolo e lascia descrizione e prezzo.
   */
  function scriviDescrizione(elenco: 'materiali' | 'extra', r: { chiave: string; articolo: ArticoloScelto | null }, testo: string) {
    cambiaRiga(elenco, r.chiave, r.articolo ? { descrizione: testo, articolo: null, prezzo: '' } : { descrizione: testo })
  }

  function scegliArticolo(elenco: 'materiali' | 'extra', chiave: string, a: Articolo | null) {
    if (!a) return cambiaRiga(elenco, chiave, { articolo: null })
    cambiaRiga(elenco, chiave, {
      articolo: { id: a.id, codice: a.codice },
      descrizione: a.descrizione,
      unita: a.unita_misura,
      prezzo: numeroCampo(a.prezzo_vendita, 4),
    })
  }

  function scegliBolla(chiave: string, b: BollaBreve | null) {
    cambiaRiga('materiali', chiave, { bolla: b })
    if (b) setSceltaBolla(null)
  }

  function spuntaRiga(chiave: string, spuntata: boolean) {
    setRigheScelte((attuali) => {
      const nuove = new Set(attuali)
      if (spuntata) nuove.add(chiave)
      else nuove.delete(chiave)
      return nuove
    })
  }

  /** Collega (o scollega, con null) alla stessa bolla tutte le righe spuntate. */
  function scegliBollaInsieme(b: BollaBreve | null) {
    setModulo((m) => ({ ...m, materiali: m.materiali.map((x) => (righeScelte.has(x.chiave) ? { ...x, bolla: b } : x)) }))
    if (b) {
      setSceltaBollaInsieme(false)
      setRigheScelte(new Set())
    }
  }

  /**
   * Al posto di una riga "vedi bolla" senza articolo mette le righe della bolla, con la quantità che resta dopo gli altri
   * rapportini. Si saltano gli articoli già sul rapportino con la stessa bolla. Le quantità poi si correggono a mano.
   */
  function prendiRigheBolla(r: RigaMateriale) {
    const b = r.bolla
    const righe = b ? datiBolle.righe.get(b.id) : undefined
    if (!b || !righe) return
    const presenti = new Set(
      modulo.materiali.filter((x) => x.chiave !== r.chiave && x.bolla?.id === b.id && x.articolo).map((x) => x.articolo?.id),
    )
    const fatti = new Set<string>()
    const nuove: RigaMateriale[] = []
    for (const x of righe) {
      if (x.articoloId && (presenti.has(x.articoloId) || fatti.has(x.articoloId))) continue
      const a = x.articoloId ? (articoli ?? []).find((y) => y.id === x.articoloId) : undefined
      let quantita = x.quantita
      if (x.articoloId) {
        fatti.add(x.articoloId)
        const { arrivati, altrove } = contiBolla(righe, datiBolle.usi, b.id, x.articoloId)
        quantita = Math.round((arrivati - altrove) * 1000) / 1000
        if (quantita <= 0) continue
      }
      nuove.push({
        ...rigaMateriale(),
        articolo: a ? { id: a.id, codice: a.codice } : null,
        descrizione: a?.descrizione ?? x.descrizione,
        quantita: numeroCampo(quantita),
        unita: a?.unita_misura ?? '',
        prezzo: a ? numeroCampo(a.prezzo_vendita, 4) : '',
        bolla: b,
        bollaScritta: r.bollaScritta,
      })
    }
    if (nuove.length === 0) {
      setNienteDallaBolla(r.chiave)
      return
    }
    setNienteDallaBolla(null)
    setModulo((m) => ({ ...m, materiali: m.materiali.flatMap((x) => (x.chiave === r.chiave ? nuove : [x])) }))
    // Le righe nuove restano evidenziate finché non si toccano: le quantità sono quelle della bolla, non quelle usate.
    const prima = modulo.materiali.findIndex((x) => x.chiave === r.chiave)
    setSegnalati((attuali) => [
      ...attuali.filter((x) => !x.chiave.startsWith(`materiali:${r.chiave}`)),
      ...nuove.map((x, i) => ({
        chiave: `materiali:${x.chiave}`,
        dove: `Materiali, riga ${prima + i + 1}`,
        testo: `Dalla bolla ${b.numero}: correggi la quantità con quella usata scritta sul foglio, o togli la riga.`,
      })),
    ])
  }

  /** Controlli di una riga collegata a una bolla: articolo scelto, presente nella bolla, quantità non oltre l'arrivato. */
  function avvisiBolla(r: RigaMateriale): string[] {
    const b = r.bolla
    if (!b) return []
    if (!r.articolo) return ['Scegli l\'articolo del magazzino: senza articolo la quantità non esce dal magazzino.']
    const righe = datiBolle.righe.get(b.id)
    if (!righe) return []
    const { arrivati, altrove } = contiBolla(righe, datiBolle.usi, b.id, r.articolo.id)
    if (arrivati === 0) return ['L\'articolo non è tra le righe della bolla: controlla la bolla o l\'articolo.']
    const qui = modulo.materiali
      .filter((x) => x.bolla?.id === b.id && x.articolo?.id === r.articolo?.id)
      .reduce((s, x) => s + (numero(x.quantita) ?? 0), 0)
    if (Number.isFinite(qui) && altrove + qui > arrivati + 0.0005) {
      return [
        `Con la bolla ne sono arrivati ${numeroInTesto(arrivati, 0, 3)}: con questo rapportino ne risultano usati ${numeroInTesto(altrove + qui, 0, 3)}${altrove > 0 ? ` (${numeroInTesto(altrove, 0, 3)} su altri rapportini)` : ''}. Controlla le quantità.`,
      ]
    }
    return []
  }

  function scegliLavoro(l: LavoroElenco | null) {
    setModulo((m) => ({
      ...m,
      lavoro: l ? daElenco(l) : null,
      // Se sul foglio mancano via e comune, si prendono dal lavoro: servono per riconoscerlo la volta dopo.
      via: l && !m.via.trim() ? (l.indirizzo ?? '') : m.via,
      comune: l && !m.comune.trim() ? (l.comune ?? '') : m.comune,
    }))
    setCercaLavoro('')
    setCreaLavoro(false)
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>, poiNuovo = false) {
    evento.preventDefault()
    const { dati, errori } = prepara(modulo, id ?? null, { ricordaNome, aggiornaStato })
    if (!dati) return setEsito({ tipo: 'errore', testo: 'Il rapportino non è salvato. Da sistemare:', righe: errori })
    setInCorso(true)
    setEsito(null)
    try {
      const salvatoId = await salvaRapportino(dati)
      const problemiSoprannomi = await ricordaSoprannomi()
      setIniziale(modulo)
      if (poiNuovo) {
        // Si riparte vuoti con la stessa data, anche se l'indirizzo della pagina non cambia.
        const vuoto = moduloNuovo(modulo.data, null)
        setModulo(vuoto)
        setIniziale(vuoto)
        setRicordaNome(true)
        setAggiornaStato(true)
        setCercaLavoro('')
        setCreaLavoro(false)
        // Cosa manca nel rapportino appena salvato: il modulo ora è vuoto e non lo mostrerebbe più.
        const mancanze: string[] = []
        const senzaPrezzoSalvati = modulo.tipo === 'magazzino' ? 0 : modulo.materiali.filter((r) => !materialeVuoto(r) && !r.prezzo.trim()).length
        if (senzaPrezzoSalvati > 0) {
          mancanze.push(`${senzaPrezzoSalvati === 1 ? 'Un materiale è' : `${senzaPrezzoSalvati} materiali sono`} senza prezzo.`)
        }
        if (modulo.tipo !== 'magazzino' && !modulo.descrizione.trim()) mancanze.push('Manca il lavoro svolto.')
        const esitoSalvato: Esito = {
          tipo: 'ok',
          testo: mancanze.length > 0 ? 'Rapportino salvato, ma da completare:' : 'Rapportino salvato. Ora puoi inserire il prossimo.',
          righe: mancanze,
          link: mancanze.length > 0 ? `/rapportini/${salvatoId}` : undefined,
        }
        setEsito(esitoSalvato)
        naviga(`/rapportini/nuovo?data=${modulo.data}`, { replace: true, state: { esito: esitoSalvato } })
        window.scrollTo(0, 0)
        return
      }
      if (nuovo) {
        window.scrollTo(0, 0)
        naviga(`/rapportini/${salvatoId}`, { replace: true, state: { salvato: true } })
        return
      }
      const eraDaVerificare = lettura.stato === 'pronto' && lettura.rapportino?.stato === 'da_verificare'
      const r = await caricaRapportino(salvatoId)
      if (r) await mostra(r)
      setEsito(
        problemiSoprannomi.length > 0
          ? { tipo: 'errore', testo: `Rapportino salvato, ma: ${problemiSoprannomi.join(' ')}` }
          : { tipo: 'ok', testo: eraDaVerificare ? 'Rapportino verificato e salvato.' : 'Modifiche salvate.' },
      )
      window.scrollTo(0, 0)
    } catch (e) {
      setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${(e as Error).message}` })
    } finally {
      setInCorso(false)
    }
  }

  async function elimina(r: RapportinoCompleto) {
    const conferma = window.confirm(
      `Eliminare il rapportino n. ${r.numero}${r.data ? ` del ${formattaData(r.data)}` : ''}? Si eliminano anche le sue ore, i materiali e gli extra. L'operazione non si annulla.`,
    )
    if (!conferma) return
    setInCorso(true)
    try {
      await eliminaRapportino(r.id)
      setIniziale(modulo)
      naviga('/rapportini', { replace: true })
    } catch (e) {
      setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${(e as Error).message}` })
      setInCorso(false)
    }
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Rapportino" guida="uso/07-rapportini" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/rapportini">Torna ai rapportini</Link>
        </p>
      </>
    )
  }

  const rapportino = lettura.rapportino
  const daVerificare = rapportino?.stato === 'da_verificare'
  const lavoro = magazzino ? null : modulo.lavoro
  const aPreventivo = lavoro?.modalita === 'a_corpo'

  // Conti del rapportino, come li farà il database.
  const oreRighe = modulo.squadra.map((r) => (squadraVuota(r) ? null : oreDaOrari(r)))
  const oreTotali = oreRighe.reduce((s, c) => s + (c?.ore ?? 0), 0)
  const valoreOre = magazzino
    ? 0
    : modulo.squadra.reduce((s, r, i) => s + Math.round((oreRighe[i]?.ore ?? 0) * (r.tariffa ?? tariffa ?? 0) * 100) / 100, 0)
  const importoMateriale = (r: RigaMateriale) => {
    const q = numero(r.quantita)
    const p = numero(r.prezzo)
    return q !== null && p !== null && Number.isFinite(q) && Number.isFinite(p) ? Math.round(q * p * 100) / 100 : null
  }
  const valoreMateriali = magazzino ? 0 : modulo.materiali.reduce((s, r) => s + (importoMateriale(r) ?? 0), 0)
  const senzaPrezzo = magazzino ? 0 : modulo.materiali.filter((r) => !materialeVuoto(r) && !r.prezzo.trim()).length
  const valoreExtra = magazzino ? 0 : modulo.extra.reduce((s, r) => s + (extraVuoto(r) ? 0 : importoExtra(r, tariffa)), 0)
  const nelFuturo = modulo.data > oggiInItalia()

  // Cose da controllare: si vedono in cima e accanto ai pulsanti, così dopo il salvataggio si sa subito cosa manca.
  const avvisi: { chiave: string; testo: ReactNode }[] = []
  if (rapportino?.stato === 'fatturato') {
    avvisi.push({
      chiave: 'fatturato',
      testo: (
        <>
          Il rapportino è bloccato perché le sue ore e i suoi materiali sono già in una fattura
          {rapportino.fattura_id && (
            <>
              {' '}
              (<Link to={`/da-fatturare/fatture/${rapportino.fattura_id}`}>apri la fattura</Link>)
            </>
          )}
          : non si può modificare né eliminare. Per correggerlo apri la fattura, togli la spunta Blocca i rapportini già
          fatturati (o anticipa il giorno) e salva; dopo la correzione rimetti la spunta.
        </>
      ),
    })
  }
  if (nelFuturo) avvisi.push({ chiave: 'futuro', testo: 'La data è nel futuro: controlla che sia giusta.' })
  if (doppioni.length > 0) {
    avvisi.push({
      chiave: 'doppioni',
      testo: (
        <>
          Per questo lavoro e questo giorno c'è già{' '}
          {doppioni.map((d, i) => (
            <span key={d.id}>
              {i > 0 && ', '}
              <Link to={`/rapportini/${d.id}`}>il rapportino n. {d.numero}</Link>
            </span>
          ))}
          . Se questo è il secondo foglio dei materiali, aggiungi le righe a quello invece di salvarne uno nuovo.
        </>
      ),
    })
  }
  if (senzaPrezzo > 0) {
    avvisi.push({
      chiave: 'prezzo',
      testo: `${senzaPrezzo === 1 ? 'Un materiale è' : `${senzaPrezzo} materiali sono`} senza prezzo (il campo è evidenziato in arancione): si può salvare, ma il costo non entra nei conti del lavoro finché non scrivi il prezzo.`,
    })
  }
  const daCollegare = magazzino ? 0 : modulo.materiali.filter((r) => !materialeVuoto(r) && r.bollaScritta && !r.bolla).length
  if (daCollegare > 0) {
    avvisi.push({
      chiave: 'bolle',
      testo: `${daCollegare === 1 ? 'Una riga viene' : `${daCollegare} righe vengono`} da una bolla non ancora collegata: collegala con il pulsante Bolla della riga, altrimenti il magazzino non scala ${daCollegare === 1 ? 'quella quantità' : 'quelle quantità'}. Se la bolla non è ancora caricata si può salvare e collegarla dopo.`,
    })
  }
  const senzaArticolo = magazzino ? 0 : modulo.materiali.filter((r) => r.bolla && !r.articolo && !materialeVuoto(r)).length
  if (senzaArticolo > 0) {
    avvisi.push({
      chiave: 'bolle-articolo',
      testo: `${senzaArticolo === 1 ? 'Una riga presa da una bolla è' : `${senzaArticolo} righe prese da una bolla sono`} senza articolo del magazzino: la quantità non esce dal magazzino.`,
    })
  }
  if (!nuovo && !magazzino && !modulo.descrizione.trim()) avvisi.push({ chiave: 'descrizione', testo: 'Manca il lavoro svolto.' })
  const letturaSalvata = rapportino ? letturaDi(rapportino.lettura_ia) : null
  if (letturaSalvata && modulo.data && modulo.data < giorniFa(60)) {
    avvisi.push({ chiave: 'vecchia', testo: 'La data è di più di due mesi fa: controlla sulla foto che sia giusta.' })
  }
  if (aPreventivo && modulo.materiali.some((r) => !materialeVuoto(r))) {
    avvisi.push({
      chiave: 'preventivo',
      testo:
        'Il lavoro è a preventivo: i materiali restano registrati ma non si fatturano, si fattura il preventivo più gli extra. ' +
        'Quello che non era previsto va negli Extra.',
    })
  }
  const riquadroAvvisi = avvisi.length > 0 && (
    <div className="messaggio messaggio--avviso avvisi">
      {avvisi.map((a) => (
        <p key={a.chiave}>{a.testo}</p>
      ))}
    </div>
  )

  const personeScelte = (persone ?? []).filter((p) => p.attivo || modulo.squadra.some((r) => r.personale_id === p.id))

  const riquadroSegnalati = segnalati.length > 0 && (
    <div className="messaggio messaggio--avviso avvisi" role="status">
      <p className="forte">
        Da controllare sulla foto: {segnalati.length === 1 ? '1 punto' : `${segnalati.length} punti`}. I campi sono evidenziati e
        l'evidenza sparisce quando li correggi.
      </p>
      <ul>
        {segnalati.map((x, i) => (
          <li key={`${x.chiave}-${i}`}>
            <strong>{x.dove}</strong>: {x.testo}
          </li>
        ))}
      </ul>
      <p className="testo-tenue">I campi senza evidenza Claude li ha letti con sicurezza: basta un'occhiata veloce alla foto.</p>
    </div>
  )

  const faseLettura = rapportino ? statoLettura(rapportino) : null
  const letturaInCorso = rileggendo || faseLettura === 'in_corso'
  const daRiprovare = !letturaInCorso && (faseLettura === 'errore' || faseLettura === 'interrotta')
  const pannelloLettura = rapportino && rapportino.foto.length > 0 && (
    <section className="lettura-ia scheda">
      {letturaInCorso ? (
        <p>
          <strong>Claude sta leggendo il rapportino.</strong> Di solito serve meno di un minuto: i dati letti compaiono qui da soli.
          Intanto puoi aprire un altro rapportino.
        </p>
      ) : letturaSalvata ? (
        <p>
          Letto da <strong>{etichettaModello(letturaSalvata.modello)}</strong> il {formattaDataOra(letturaSalvata.letto_il)}:{' '}
          {letturaSalvata.foto === 1 ? '1 foto' : `${letturaSalvata.foto} foto`}, {letturaSalvata.secondi.toLocaleString('it-IT')}{' '}
          secondi, costo stimato {letturaSalvata.costo_usd.toLocaleString('it-IT', { maximumFractionDigits: 3 })} dollari.
        </p>
      ) : (
        !daRiprovare && <p>Le foto non sono ancora state lette: puoi farle leggere a Claude o compilare a mano guardandole.</p>
      )}
      {daRiprovare && (
        <p className="messaggio messaggio--errore" role="alert">
          {faseLettura === 'interrotta'
            ? 'La lettura si è interrotta prima della fine. Riprova; se succede ancora, compila a mano guardando le foto.'
            : `Lettura non riuscita: ${rapportino.lettura_errore ?? 'errore sconosciuto'}`}
        </p>
      )}
      {letturaArrivata && (
        <div className="messaggio messaggio--avviso">
          <p>Claude ha finito di leggere le foto, ma il modulo ha correzioni non salvate: per ora resta com'è.</p>
          <button type="button" className="pulsante pulsante--secondario" onClick={mostraLetturaArrivata}>
            Mostra i dati letti
          </button>
        </div>
      )}
      {rapportino.stato === 'da_verificare' && (
        <div className="lettura-ia__azioni">
          <label className="campo">
            <span>Modello</span>
            <select value={modelloRilettura} onChange={(e) => setModelloRilettura(e.target.value)} disabled={letturaInCorso}>
              <option value="">Quello delle Impostazioni</option>
              {MODELLI_LETTURA.map((m) => (
                <option key={m.valore} value={m.valore}>
                  {m.etichetta}, {m.nota}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={letturaInCorso || inCorso}
            onClick={() => void rileggi(rapportino)}
          >
            {letturaInCorso ? 'Lettura in corso' : daRiprovare ? 'Riprova la lettura' : letturaSalvata ? 'Rileggi le foto' : 'Leggi le foto'}
          </button>
        </div>
      )}
      {erroreLettura && (
        <p className="messaggio messaggio--errore" role="alert">
          {erroreLettura}
        </p>
      )}
    </section>
  )


  return (
    <>
      <p className="briciole">
        <Link to="/rapportini">Rapportini</Link>
      </p>
      <IntestazionePagina
        titolo={rapportino ? `Rapportino n. ${rapportino.numero}` : 'Nuovo rapportino'}
        sopra={rapportino?.data ? formattaData(rapportino.data) : undefined}
        guida="uso/07-rapportini"
      >
        {rapportino && (
          <button type="button" className="pulsante pulsante--secondario" disabled={inCorso} onClick={() => void elimina(rapportino)}>
            Elimina
          </button>
        )}
      </IntestazionePagina>

      <div className={fotoUrl.length > 0 ? 'con-foto' : undefined}>
      {fotoUrl.length > 0 && <PannelloFoto indirizzi={fotoUrl} di="del rapportino" />}
      <div className={fotoUrl.length > 0 ? 'con-foto__modulo' : undefined}>
      {pannelloLettura}
      {esito?.tipo === 'ok' &&
        (esito.righe && esito.righe.length > 0 ? (
          <div className="messaggio messaggio--avviso" role="status">
            <p>{esito.testo}</p>
            <ul>
              {esito.righe.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            {esito.link && (
              <p>
                <Link to={esito.link}>Apri il rapportino salvato</Link> per completarlo, oppure inserisci il prossimo.
              </p>
            )}
          </div>
        ) : (
          <p className="messaggio messaggio--ok" role="status">
            {esito.testo} {avvisi.length === 0 ? 'Non manca niente.' : 'Controlla qui sotto cosa manca.'}
          </p>
        ))}
      {riquadroSegnalati}
      {riquadroAvvisi}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <h2 className="titolo-facciata">Fronte</h2>

        <Gruppo titolo="Data e cliente">
          <label className={`campo${daControllare('data')}`}>
            <span>
              Data <span className="obbligatorio">(obbligatoria)</span>
            </span>
            <input type="date" value={modulo.data} onChange={(e) => cambia('data', e.target.value)} />
          </label>
          <fieldset className={`campo campo--doppio scelta-in-linea${daControllare('tipo')}`}>
            <legend>Tipo</legend>
            <div>
              {TIPI_RAPPORTINO.map((t) => (
                <label key={t.valore} className="spunta">
                  <input type="radio" name="tipo" checked={modulo.tipo === t.valore} onChange={() => cambia('tipo', t.valore)} />
                  {t.etichetta}
                </label>
              ))}
            </div>
          </fieldset>
          <label className={`campo campo--largo${daControllare('cliente')}`}>
            <span>Cliente, come scritto sul foglio</span>
            <input
              value={modulo.cliente}
              placeholder={magazzino ? 'Magazzino' : 'Per esempio Caporalini'}
              onChange={(e) => cambia('cliente', e.target.value)}
            />
          </label>
          {!magazzino && (
            <>
              <label className={`campo${daControllare('via')}`}>
                <span>Via e numero civico</span>
                <input value={modulo.via} onChange={(e) => cambia('via', e.target.value)} />
              </label>
              <label className={`campo${daControllare('comune')}`}>
                <span>Comune</span>
                <input value={modulo.comune} onChange={(e) => cambia('comune', e.target.value)} />
              </label>
            </>
          )}
        </Gruppo>

        {magazzino ? (
          <p className="messaggio messaggio--avviso">
            Rapportino di magazzino: le ore vanno alle persone come attività interna, non si fatturano e non vanno su nessun
            lavoro. Materiali ed extra non si scrivono.
          </p>
        ) : (
          <Gruppo titolo="Cantiere o intervento">
            {lavoro ? (
              <div className="campo campo--largo">
                <div className="scelta-cliente__scelto">
                  <span>
                    <Link to={`/lavori/${lavoro.id}`} target="_blank" rel="noopener" className="forte">
                      {lavoro.codice} {lavoro.titolo}
                    </Link>
                    <span className="sotto">
                      {etichettaTipo(lavoro.tipo)}, {etichettaStato(lavoro.stato).toLowerCase()},{' '}
                      {etichettaModalita(lavoro.modalita).toLowerCase()}
                      {lavoro.cliente && `. Cliente: ${lavoro.cliente.denominazione}`}
                      {(lavoro.indirizzo || lavoro.comune) && `. ${[lavoro.indirizzo, lavoro.comune].filter(Boolean).join(', ')}`}
                    </span>
                  </span>
                  <span className="scelta-cliente__azioni">
                    <button type="button" className="pulsante pulsante--secondario" onClick={() => cambia('lavoro', null)}>
                      Cambia
                    </button>
                  </span>
                </div>
                {!nomeGiaNoto(modulo.cliente, lavoro) && (
                  <label className="spunta">
                    <input type="checkbox" checked={ricordaNome} onChange={(e) => setRicordaNome(e.target.checked)} />
                    Ricorda "{modulo.cliente.trim()}" tra i nomi di questo lavoro, così la prossima volta lo propongo da solo
                  </label>
                )}
              </div>
            ) : creaLavoro ? (
              <NuovoLavoro
                modulo={modulo}
                onCreato={(l) => {
                  setLavori((attuali) => [l, ...(attuali ?? [])])
                  scegliLavoro(l)
                }}
                onAnnulla={() => setCreaLavoro(false)}
              />
            ) : (
              <div className="campo campo--largo">
                {lavori === null && <Caricamento />}
                {proposte.length > 0 && (
                  <>
                    <span>Proposti dal cliente e dalla via scritti sul foglio</span>
                    <ElencoLavori lavori={proposte} onScegli={scegliLavoro} />
                  </>
                )}
                {lavori && proposte.length === 0 && (
                  <p className="testo-tenue">
                    {modulo.cliente.trim() || modulo.via.trim()
                      ? 'Nessun lavoro somiglia al cliente o alla via scritti: cercalo qui sotto o creane uno nuovo.'
                      : 'Scrivi il cliente e la via del foglio: ti propongo i lavori che somigliano. Oppure cercalo qui sotto.'}
                  </p>
                )}
                <label className="campo">
                  <span>Cerca un lavoro</span>
                  <input
                    type="search"
                    value={cercaLavoro}
                    placeholder="Numero, titolo, cliente, via o comune"
                    onChange={(e) => setCercaLavoro(e.target.value)}
                  />
                </label>
                {cercaLavoro.trim() && trovati.length === 0 && <p className="scelta-cliente__vuoto">Nessun lavoro trovato.</p>}
                {trovati.length > 0 && <ElencoLavori lavori={trovati} onScegli={scegliLavoro} />}
                <button type="button" className="pulsante pulsante--secondario" onClick={() => setCreaLavoro(true)}>
                  Crea un lavoro nuovo
                </button>
              </div>
            )}
          </Gruppo>
        )}

        <Gruppo titolo="Squadra">
          <div className="campo--largo tabella-scorrevole">
            <table className="tabella tabella--compatta tabella-modulo">
              <thead>
                <tr>
                  <th>Operaio</th>
                  <th>Entrata</th>
                  <th>Inizio pausa</th>
                  <th>Fine pausa</th>
                  <th>Uscita</th>
                  <th className="numero">Ore</th>
                  <th>
                    <span className="nascosto">Azioni</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {modulo.squadra.map((r, i) => {
                  const calcolo = oreRighe[i]
                  const nuovoSoprannome = soprannomeNuovo(r)
                  return (
                    <tr key={r.chiave} className={daControllare(`squadra:${r.chiave}`).trim() || undefined}>
                      <td className={`colonna-persona${daControllare(`squadra:${r.chiave}:operaio`)}`}>
                        <select
                          aria-label={`Operaio, riga ${i + 1}`}
                          value={r.personale_id}
                          onChange={(e) => cambiaRiga('squadra', r.chiave, { personale_id: e.target.value })}
                        >
                          <option value="">{persone ? 'Scegli' : 'Caricamento'}</option>
                          {personeScelte.map((p) => (
                            <option key={p.id} value={p.id}>
                              {etichettaPersona(p)}
                            </option>
                          ))}
                        </select>
                        {r.scritto && <span className="sotto">Sul foglio: {r.scritto}</span>}
                        {nuovoSoprannome && (
                          <label className="spunta spunta--piccola">
                            <input
                              type="checkbox"
                              checked={!nonRicordare.has(r.chiave)}
                              onChange={(e) =>
                                setNonRicordare((attuali) => {
                                  const nuovi = new Set(attuali)
                                  if (e.target.checked) nuovi.delete(r.chiave)
                                  else nuovi.add(r.chiave)
                                  return nuovi
                                })
                              }
                            />
                            Ricorda "{nuovoSoprannome.soprannome}" come soprannome
                          </label>
                        )}
                      </td>
                      {(['entrata', 'inizio_pausa', 'fine_pausa', 'uscita'] as const).map((campo) => (
                        <td key={campo} className={`colonna-ora${daControllare(`squadra:${r.chiave}:${campo}`)}`}>
                          <input
                            type="time"
                            aria-label={`${campo.replace('_', ' ')}, riga ${i + 1}`}
                            value={r[campo]}
                            onChange={(e) => cambiaRiga('squadra', r.chiave, { [campo]: e.target.value })}
                          />
                        </td>
                      ))}
                      <td className="numero non-a-capo">
                        {calcolo?.ore !== null && calcolo?.ore !== undefined ? (
                          testoOre(calcolo.ore)
                        ) : calcolo && (r.entrata || r.uscita) ? (
                          <span className="sotto sotto--avviso" title={calcolo.errore ?? undefined}>
                            Da controllare
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <button type="button" className="collegamento" onClick={() => togliRiga('squadra', r.chiave)}>
                          Togli
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5} className="forte">
                    Ore della squadra
                  </td>
                  <td className="numero forte non-a-capo">{testoOre(oreTotali)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="campo--largo">
            <button type="button" className="pulsante pulsante--secondario" onClick={aggiungiOperaio}>
              Aggiungi operaio
            </button>
            <small className="campo__aiuto"> La riga nuova riprende gli orari di quella sopra. Pausa facoltativa.</small>
          </div>
        </Gruppo>

        <Gruppo titolo="Lavoro svolto">
          <label className={`campo campo--largo${daControllare('descrizione')}`}>
            <span>Lavoro svolto</span>
            <textarea rows={4} value={modulo.descrizione} onChange={(e) => cambia('descrizione', e.target.value)} />
          </label>
          {!magazzino && (
            <label className={`campo campo--largo${daControllare('extraScritti')}`}>
              <span>Extra: solo la descrizione</span>
              <textarea
                rows={2}
                value={modulo.extraScritti}
                onChange={(e) => cambia('extraScritti', e.target.value)}
                placeholder="Per esempio: spostato il radiatore del bagno"
              />
              <small className="campo__aiuto">
                Qui va solo cosa è stato fatto in più, a parole, come sul fronte del foglio. Quantità, ore, operai e prezzi si scrivono
                nella tabella Extra, sul retro: è quella che entra nei conti.
              </small>
            </label>
          )}
        </Gruppo>

        {!magazzino && (
          <Gruppo titolo="Stato del lavoro dopo oggi">
            <fieldset className={`campo campo--largo scelta-in-linea${daControllare('statoLavoro')}`}>
              <legend className="nascosto">Stato del lavoro dopo oggi</legend>
              <div>
                {STATI_DAL_MODULO.map((s) => (
                  <label key={s.valore} className="spunta">
                    <input
                      type="radio"
                      name="stato-lavoro"
                      checked={modulo.statoLavoro === s.valore}
                      onChange={() => cambia('statoLavoro', s.valore)}
                    />
                    {s.etichetta}
                  </label>
                ))}
                <label className="spunta">
                  <input type="radio" name="stato-lavoro" checked={modulo.statoLavoro === ''} onChange={() => cambia('statoLavoro', '')} />
                  Non segnato
                </label>
              </div>
            </fieldset>
            {lavoro && modulo.statoLavoro && proponiStato(modulo.statoLavoro, lavoro) && (
              <label className="spunta campo--largo">
                <input type="checkbox" checked={aggiornaStato} onChange={(e) => setAggiornaStato(e.target.checked)} />
                Salvando, porta il lavoro {lavoro.codice} da "{etichettaStato(lavoro.stato)}" a "{etichettaStato(modulo.statoLavoro)}"
              </label>
            )}
            {lavoro && modulo.statoLavoro && ['fatturato', 'incassato'].includes(lavoro.stato) && (
              <p className="campo--largo testo-tenue">Il lavoro è già {etichettaStato(lavoro.stato).toLowerCase()}: il suo stato non cambia.</p>
            )}
          </Gruppo>
        )}

        <Gruppo titolo="Note">
          <label className={`campo campo--largo${daControllare('note')}`}>
            <span>Note</span>
            <textarea rows={3} value={modulo.note} onChange={(e) => cambia('note', e.target.value)} />
          </label>
        </Gruppo>

        {!magazzino && (
          <>
            <h2 className="titolo-facciata">Retro</h2>

            <Gruppo titolo="Materiali">
              <p className="campo--largo campo__spiegazione">
                Scrivi il materiale come sul foglio e scegli l'articolo del magazzino tra quelli proposti: prende il prezzo di
                vendita. Se non c'è, resta una voce libera con il prezzo scritto a mano. Se i materiali continuano su un secondo
                foglio con la stessa data e lo stesso cliente, aggiungili qui: è lo stesso rapportino.
              </p>
              <p className="campo--largo campo__spiegazione">
                Materiale arrivato in cantiere con una bolla ("vedi bolla" sul foglio): collega la riga alla bolla caricata con
                il pulsante Bolla. Quando salvi, quella quantità esce dal magazzino verso il lavoro e nel conto del lavoro conta
                questa riga. Per collegare più righe alla stessa bolla, spuntale a sinistra e premi Collega le righe scelte a una bolla.
              </p>
              {righeScelte.size > 0 && (
                <div className="campo--largo barra-scelte">
                  <span className="forte">{righeScelte.size === 1 ? '1 riga scelta' : `${righeScelte.size} righe scelte`}</span>
                  <button type="button" className="pulsante pulsante--secondario" onClick={() => setSceltaBollaInsieme((x) => !x)}>
                    Collega le righe scelte a una bolla
                  </button>
                  <button type="button" className="collegamento" onClick={() => (setRigheScelte(new Set()), setSceltaBollaInsieme(false))}>
                    Togli la scelta
                  </button>
                </div>
              )}
              {righeScelte.size > 0 && sceltaBollaInsieme && (
                <div className="campo--largo">
                  <SceltaBolla
                    bolle={bolle}
                    lavoroId={lavoroId}
                    scritta={modulo.materiali.find((x) => righeScelte.has(x.chiave) && x.bollaScritta)?.bollaScritta ?? ''}
                    fornitore={modulo.materiali.find((x) => righeScelte.has(x.chiave) && x.fornitore)?.fornitore ?? ''}
                    attuale={null}
                    onScegli={scegliBollaInsieme}
                    onScritta={(t) =>
                      setModulo((m) => ({ ...m, materiali: m.materiali.map((x) => (righeScelte.has(x.chiave) ? { ...x, bollaScritta: t } : x)) }))
                    }
                    onChiudi={() => setSceltaBollaInsieme(false)}
                  />
                </div>
              )}
              <div className="campo--largo tabella-scorrevole">
                <table className="tabella tabella--compatta tabella-modulo">
                  <thead>
                    <tr>
                      <th className="colonna-spunta">
                        <input
                          type="checkbox"
                          aria-label="Scegli tutte le righe dei materiali"
                          checked={righeScelte.size > 0 && modulo.materiali.every((x) => materialeVuoto(x) || righeScelte.has(x.chiave))}
                          onChange={(e) =>
                            setRigheScelte(
                              e.target.checked ? new Set(modulo.materiali.filter((x) => !materialeVuoto(x)).map((x) => x.chiave)) : new Set(),
                            )
                          }
                        />
                      </th>
                      <th>Materiale</th>
                      <th>Quantità</th>
                      <th>Unità</th>
                      <th>Prezzo unitario</th>
                      <th className="numero">Importo</th>
                      <th>
                        <span className="nascosto">Azioni</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {modulo.materiali.map((r, i) => {
                      const importo = importoMateriale(r)
                      const proposti = r.articolo ? [] : (proposteArticoli.get(r.chiave) ?? [])
                      const bolleProposte =
                        r.bolla || !bolle
                          ? []
                          : r.bollaScritta && r.bollaScritta !== SENZA_NUMERO
                            ? bolleCorrispondenti(r.bollaScritta, bolle, lavoroId).slice(0, 3)
                            : r.fornitore || r.bollaScritta
                              ? bolle
                                  .filter(
                                    (b) =>
                                      lavoroId !== null &&
                                      b.lavoroId === lavoroId &&
                                      (!r.fornitore || b.fornitore.toLowerCase().includes(r.fornitore.toLowerCase())),
                                  )
                                  .slice(0, 3)
                              : []
                      const avvisiRiga = avvisiBolla(r)
                      // Riempire dalla bolla ha senso sulla riga "vedi bolla" senza materiale scritto.
                      const soloBolla = !r.descrizione.trim() || bollaNelTesto(r.descrizione)?.resto === ''
                      const puoRiempire = Boolean(r.bolla && !r.articolo && soloBolla && (datiBolle.righe.get(r.bolla.id)?.length ?? 0) > 0)
                      return (
                        <Fragment key={r.chiave}>
                        <tr className={daControllare(`materiali:${r.chiave}`).trim() || undefined}>
                          <td className="colonna-spunta">
                            <input
                              type="checkbox"
                              aria-label={`Scegli la riga ${i + 1}`}
                              checked={righeScelte.has(r.chiave)}
                              onChange={(e) => spuntaRiga(r.chiave, e.target.checked)}
                            />
                          </td>
                          <td className="colonna-descrizione">
                            <CampoArticolo
                              etichetta={`Materiale, riga ${i + 1}`}
                              articoli={articoli}
                              descrizione={r.descrizione}
                              articolo={r.articolo}
                              onDescrizione={(v) => scriviDescrizione('materiali', r, v)}
                              onScegli={(a) => scegliArticolo('materiali', r.chiave, a)}
                            />
                            {r.bolla && (
                              <span className="sotto riga-bolla">
                                Dalla bolla {testoBolla(r.bolla)} del {formattaData(r.bolla.data)}
                                {r.bolla.lavoroId !== null && lavoroId !== null && r.bolla.lavoroId !== lavoroId && ', consegnata in un altro cantiere'}
                                {r.bolla.lavoroId === null && ', consegnata in magazzino'}
                              </span>
                            )}
                            {avvisiRiga.map((t) => (
                              <span key={t} className="sotto sotto--avviso">
                                {t}
                              </span>
                            ))}
                            {puoRiempire && (
                              <span className="proposte-articolo">
                                <button type="button" className="proposta-articolo" onClick={() => prendiRigheBolla(r)}>
                                  Prendi le righe della bolla
                                </button>
                                {nienteDallaBolla === r.chiave && (
                                  <span className="sotto sotto--avviso">Nessuna riga da aggiungere: sono già qui o usate su altri rapportini.</span>
                                )}
                              </span>
                            )}
                            {!r.bolla && (r.bollaScritta || r.fornitore) && (
                              <span className="sotto sotto--avviso">
                                {r.bollaScritta
                                  ? `Bolla ${r.bollaScritta === SENZA_NUMERO ? 'senza numero' : r.bollaScritta} da collegare`
                                  : `Con una bolla di ${r.fornitore}: collegala`}
                              </span>
                            )}
                            {bolleProposte.length > 0 && (
                              <span className="proposte-articolo">
                                <span className="sotto">Bolla:</span>
                                {bolleProposte.map((b) => (
                                  <button
                                    key={b.id}
                                    type="button"
                                    className="proposta-articolo"
                                    title={`Del ${formattaData(b.data)}${b.lavoroId === lavoroId && lavoroId ? ', consegnata in questo cantiere' : ''}`}
                                    onClick={() => scegliBolla(r.chiave, b)}
                                  >
                                    {testoBolla(b)}, {formattaData(b.data)}
                                  </button>
                                ))}
                              </span>
                            )}
                            {proposti.length > 0 && (
                              <span className="proposte-articolo">
                                <span className="sotto">Forse:</span>
                                {proposti.map((a) => (
                                  <button
                                    key={a.id}
                                    type="button"
                                    className="proposta-articolo"
                                    title={`${a.codice}${a.marca ? `, ${a.marca}` : ''}, ${a.unita_misura}`}
                                    onClick={() => scegliArticolo('materiali', r.chiave, a)}
                                  >
                                    {a.descrizione}
                                  </button>
                                ))}
                              </span>
                            )}
                          </td>
                          <td className="colonna-numero">
                            <input
                              inputMode="decimal"
                              aria-label={`Quantità, riga ${i + 1}`}
                              value={r.quantita}
                              onChange={(e) => cambiaRiga('materiali', r.chiave, { quantita: e.target.value })}
                            />
                          </td>
                          <td className="colonna-unita">
                            <input
                              aria-label={`Unità, riga ${i + 1}`}
                              value={r.unita}
                              placeholder="pz"
                              onChange={(e) => cambiaRiga('materiali', r.chiave, { unita: e.target.value })}
                            />
                          </td>
                          <td className="colonna-numero">
                            <input
                              inputMode="decimal"
                              aria-label={`Prezzo unitario, riga ${i + 1}`}
                              className={!materialeVuoto(r) && !r.prezzo.trim() ? 'input-mancante' : undefined}
                              value={r.prezzo}
                              placeholder={materialeVuoto(r) ? '' : 'Da scrivere'}
                              onChange={(e) => cambiaRiga('materiali', r.chiave, { prezzo: e.target.value })}
                            />
                          </td>
                          <td className="numero non-a-capo">{importo !== null ? formattaEuro(importo) : ''}</td>
                          <td className="azioni-riga">
                            <button
                              type="button"
                              className="collegamento"
                              aria-expanded={sceltaBolla === r.chiave}
                              onClick={() => setSceltaBolla((x) => (x === r.chiave ? null : r.chiave))}
                            >
                              Bolla
                            </button>
                            <button type="button" className="collegamento" onClick={() => togliRiga('materiali', r.chiave)}>
                              Togli
                            </button>
                          </td>
                        </tr>
                        {sceltaBolla === r.chiave && (
                          <tr className="riga-scelta-bolla">
                            <td colSpan={7}>
                              <SceltaBolla
                                bolle={bolle}
                                lavoroId={lavoroId}
                                scritta={r.bollaScritta}
                                fornitore={r.fornitore}
                                attuale={r.bolla}
                                onScegli={(b) => scegliBolla(r.chiave, b)}
                                onScritta={(t) => cambiaRiga('materiali', r.chiave, { bollaScritta: t })}
                                onChiudi={() => setSceltaBolla(null)}
                              />
                            </td>
                          </tr>
                        )}
                        </Fragment>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={5} className="forte">
                        Totale materiali
                      </td>
                      <td className="numero forte non-a-capo">{formattaEuro(valoreMateriali)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="campo--largo">
                <button
                  type="button"
                  className="pulsante pulsante--secondario"
                  onClick={() => setModulo((m) => ({ ...m, materiali: [...m.materiali, rigaMateriale()] }))}
                >
                  Aggiungi materiale
                </button>
              </div>
            </Gruppo>

            <Gruppo titolo="Extra fuori preventivo">
              <p className="campo--largo campo__spiegazione">
                Una riga per ogni extra: il materiale con quantità e prezzo, il lavoro con le ore e il numero di operai (4 ore
                per 2 operai sono 8 ore a {tariffa !== null ? formattaEuro(tariffa) : 'tariffa oraria'}). Vanno sul lavoro e si
                fatturano anche se il lavoro è a preventivo.
              </p>
              {modulo.extra.length > 0 && (
                <div className="campo--largo tabella-scorrevole">
                  <table className="tabella tabella--compatta tabella-modulo">
                    <thead>
                      <tr>
                        <th>Materiale o lavoro</th>
                        <th>Quantità</th>
                        <th>Unità</th>
                        <th>Prezzo unitario</th>
                        <th>Ore</th>
                        <th>Nr. di operai</th>
                        <th className="numero">Importo</th>
                        <th>
                          <span className="nascosto">Azioni</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {modulo.extra.map((r, i) => (
                        <tr key={r.chiave} className={daControllare(`extra:${r.chiave}`).trim() || undefined}>
                          <td className="colonna-descrizione">
                            <CampoArticolo
                              etichetta={`Extra, riga ${i + 1}`}
                              articoli={articoli}
                              descrizione={r.descrizione}
                              articolo={r.articolo}
                              onDescrizione={(v) => scriviDescrizione('extra', r, v)}
                              onScegli={(a) => scegliArticolo('extra', r.chiave, a)}
                            />
                          </td>
                          <td className="colonna-numero">
                            <input
                              inputMode="decimal"
                              aria-label={`Quantità dell'extra, riga ${i + 1}`}
                              value={r.quantita}
                              onChange={(e) => cambiaRiga('extra', r.chiave, { quantita: e.target.value })}
                            />
                          </td>
                          <td className="colonna-unita">
                            <input
                              aria-label={`Unità dell'extra, riga ${i + 1}`}
                              value={r.unita}
                              onChange={(e) => cambiaRiga('extra', r.chiave, { unita: e.target.value })}
                            />
                          </td>
                          <td className="colonna-numero">
                            <input
                              inputMode="decimal"
                              aria-label={`Prezzo dell'extra, riga ${i + 1}`}
                              value={r.prezzo}
                              onChange={(e) => cambiaRiga('extra', r.chiave, { prezzo: e.target.value })}
                            />
                          </td>
                          <td className="colonna-numero">
                            <input
                              inputMode="decimal"
                              aria-label={`Ore dell'extra, riga ${i + 1}`}
                              value={r.ore}
                              onChange={(e) => cambiaRiga('extra', r.chiave, { ore: e.target.value })}
                            />
                          </td>
                          <td className="colonna-unita">
                            <input
                              inputMode="numeric"
                              aria-label={`Operai dell'extra, riga ${i + 1}`}
                              value={r.operai}
                              placeholder={r.ore.trim() ? '1' : ''}
                              onChange={(e) => cambiaRiga('extra', r.chiave, { operai: e.target.value })}
                            />
                          </td>
                          <td className="numero non-a-capo">{extraVuoto(r) ? '' : formattaEuro(importoExtra(r, tariffa))}</td>
                          <td>
                            <button type="button" className="collegamento" onClick={() => togliRiga('extra', r.chiave)}>
                              Togli
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={6} className="forte">
                          Totale extra
                        </td>
                        <td className="numero forte non-a-capo">{formattaEuro(valoreExtra)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
              <div className="campo--largo">
                <button
                  type="button"
                  className="pulsante pulsante--secondario"
                  onClick={() => setModulo((m) => ({ ...m, extra: [...m.extra, rigaExtra()] }))}
                >
                  Aggiungi extra
                </button>
              </div>
            </Gruppo>
          </>
        )}

        <section className="campo--largo">
          <h3>Conti del rapportino</h3>
          <div className="cifre">
            <div className="cifra">
              <span className="cifra__etichetta">Ore</span>
              <span className="cifra__valore">{testoOre(oreTotali)}</span>
              {!magazzino && <span className="cifra__nota">{formattaEuro(valoreOre)}</span>}
              {magazzino && <span className="cifra__nota">Attività interna</span>}
            </div>
            {!magazzino && (
              <>
                <div className="cifra">
                  <span className="cifra__etichetta">Materiali</span>
                  <span className="cifra__valore">{formattaEuro(valoreMateriali)}</span>
                </div>
                <div className="cifra">
                  <span className="cifra__etichetta">Extra</span>
                  <span className="cifra__valore">{formattaEuro(valoreExtra)}</span>
                </div>
                <div className="cifra cifra--forte">
                  <span className="cifra__etichetta">{aPreventivo ? 'Si fattura in più' : 'Totale'}</span>
                  <span className="cifra__valore">{formattaEuro(aPreventivo ? valoreExtra : valoreOre + valoreMateriali + valoreExtra)}</span>
                  <span className="cifra__nota">{aPreventivo ? 'Solo gli extra: il lavoro è a preventivo' : 'Ore, materiali ed extra'}</span>
                </div>
              </>
            )}
          </div>
          {!magazzino && (
            <p className="testo-tenue">
              Importi IVA esclusa. Le ore valgono la tariffa oraria delle Impostazioni
              {tariffa !== null && ` (${formattaEuro(tariffa)})`}; sulle righe già salvate resta la tariffa di allora.
            </p>
          )}
        </section>

        {esito?.tipo === 'errore' && (
          <div className="messaggio messaggio--errore" role="alert">
            {esito.righe && esito.righe.length > 0 ? (
              <>
                <p>{esito.testo}</p>
                <ul>
                  {esito.righe.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </>
            ) : (
              esito.testo
            )}
          </div>
        )}
        {riquadroAvvisi}

        <div className="modulo-cliente__azioni">
          <button
            type="submit"
            className="pulsante pulsante--primario"
            disabled={inCorso || rileggendo || (!nuovo && !modificato && !daVerificare)}
          >
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva il rapportino' : daVerificare ? 'Conferma e salva' : 'Salva le modifiche'}
          </button>
          {nuovo && (
            <button
              type="button"
              className="pulsante pulsante--secondario"
              disabled={inCorso}
              onClick={(e) => void salva(e as unknown as FormEvent<HTMLFormElement>, true)}
            >
              Salva e inserisci il prossimo
            </button>
          )}
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/rapportini" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {rapportino && (
          <p className="testo-tenue">
            Creato il {formattaDataOra(rapportino.creato_il)}, ultima modifica il {formattaDataOra(rapportino.aggiornato_il)}.
          </p>
        )}
      </form>
      </div>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Lavori proposti o trovati, e creazione di un lavoro dal rapportino
// ---------------------------------------------------------------------------

function ElencoLavori({ lavori, onScegli }: { lavori: LavoroElenco[]; onScegli: (l: LavoroElenco) => void }) {
  return (
    <ul className="scelta-cliente__risultati">
      {lavori.map((l) => (
        <li key={l.id}>
          <button type="button" onClick={() => onScegli(l)}>
            <span className="forte">
              {l.codice} {l.titolo}
            </span>
            <span className="sotto">
              {l.cliente?.denominazione ?? 'Senza cliente'}
              {(l.indirizzo || l.comune) && `, ${[l.indirizzo, l.comune].filter(Boolean).join(', ')}`}. {etichettaTipo(l.tipo)},{' '}
              {etichettaStato(l.stato).toLowerCase()}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Dal rapportino nasce il lavoro se non esiste: il cantiere parte in corso, l'intervento chiuso, salvo lo stato scritto. */
function NuovoLavoro({
  modulo,
  onCreato,
  onAnnulla,
}: {
  modulo: Modulo
  onCreato: (l: LavoroElenco) => void
  onAnnulla: () => void
}) {
  const clienti = useClienti()
  const [tipo, setTipo] = useState('intervento')
  const [statoScelto, setStatoScelto] = useState('')
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [titolo, setTitolo] = useState(() => (modulo.descrizione.split('\n')[0] ?? '').trim().slice(0, 80))
  const [via, setVia] = useState(modulo.via)
  const [comune, setComune] = useState(modulo.comune)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState('')

  const stato = statoScelto || modulo.statoLavoro || statoIniziale(tipo, 'rapportino')

  async function crea() {
    const nome = pulisciTesto(titolo)
    if (!clienteId) return setErrore('Scegli il cliente, cioè chi paga il lavoro.')
    if (!nome) return setErrore('Scrivi un titolo, per esempio "Sostituzione caldaia".')
    if (!normalizzaComune(comune)) return setErrore('Scrivi il comune dei lavori: è obbligatorio per ogni cantiere e intervento.')
    setInCorso(true)
    setErrore('')
    const chiuso = ['chiuso', 'fatturato', 'incassato'].includes(stato)
    const { data, error } = await supabase
      .from('lavori')
      .insert({
        tipo,
        titolo: nome,
        cliente_id: clienteId,
        stato,
        indirizzo: pulisciTesto(via),
        comune: normalizzaComune(comune),
        data_inizio: modulo.data || null,
        data_fine: chiuso ? modulo.data || null : null,
        nomi_rapportini: pulisciTesto(modulo.cliente) ? [pulisciTesto(modulo.cliente) as string] : [],
      })
      .select('*, cliente:clienti(id, denominazione, archiviato)')
      .single()
    setInCorso(false)
    if (error) return setErrore(`Lavoro non creato: ${error.message}`)
    onCreato({ ...(data as unknown as LavoroElenco), certificazioni: [] })
  }

  return (
    <div className="campo campo--largo pannello-nuovo-lavoro">
      <span className="forte">Lavoro nuovo</span>
      <div className="gruppo__campi">
        <label className="campo">
          <span>Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {TIPI.map((t) => (
              <option key={t.valore} value={t.valore}>
                {t.etichetta}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Stato</span>
          <select value={stato} onChange={(e) => setStatoScelto(e.target.value)}>
            {STATI.map((s) => (
              <option key={s.valore} value={s.valore}>
                {s.etichetta}
              </option>
            ))}
          </select>
        </label>
        <SceltaCliente etichetta="Cliente" obbligatorio="chi paga" clienti={clienti} valore={clienteId} onChange={setClienteId} />
        <label className="campo campo--largo">
          <span>Titolo</span>
          <input value={titolo} placeholder="Sostituzione caldaia" onChange={(e) => setTitolo(e.target.value)} />
        </label>
        <label className="campo">
          <span>Via e numero civico</span>
          <input value={via} onChange={(e) => setVia(e.target.value)} />
        </label>
        <label className="campo">
          <span>
            Comune<span className="obbligatorio"> (obbligatorio)</span>
          </span>
          <input value={comune} required onChange={(e) => setComune(e.target.value)} />
        </label>
      </div>
      <small className="campo__aiuto">
        Il lavoro si crea subito, anche se poi non salvi il rapportino. Il nome scritto sul foglio diventa uno dei suoi nomi sui
        rapportini.
      </small>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}
      <div className="azioni">
        <button type="button" className="pulsante pulsante--primario" disabled={inCorso} onClick={() => void crea()}>
          {inCorso ? 'Creazione in corso' : 'Crea e usa questo lavoro'}
        </button>
        <button type="button" className="pulsante pulsante--secondario" onClick={onAnnulla}>
          Annulla
        </button>
      </div>
    </div>
  )
}

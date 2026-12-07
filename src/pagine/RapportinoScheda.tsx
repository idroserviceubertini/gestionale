import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { CampoArticolo, type ArticoloScelto } from '../componenti/CampoArticolo'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Gruppo } from '../componenti/Modulo'
import { SceltaCliente } from '../componenti/SceltaCliente'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaArticoli, leggiNumero, normalizzaUnita, oggiInItalia, type Articolo } from '../lib/articoli'
import { caricaClienti, normalizzaComune, pulisciTesto, type Cliente } from '../lib/clienti'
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
import { caricaPersonale, mostraSoprannome, nomeCognome, type PersonaConSoprannomi } from '../lib/personale'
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
import { useImpostazioni } from '../lib/useImpostazioni'

// ---------------------------------------------------------------------------
// Il modulo: stessi campi e stesso ordine del rapportino cartaceo (progetto/modulo-rapportino.html)
// ---------------------------------------------------------------------------

let contatore = 0
const nuovaChiave = () => `riga-${++contatore}`

interface RigaSquadra extends Orari {
  chiave: string
  personale_id: string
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
    entrata: orari?.entrata ?? '',
    inizio_pausa: orari?.inizio_pausa ?? '',
    fine_pausa: orari?.fine_pausa ?? '',
    uscita: orari?.uscita ?? '',
    tariffa: null,
  }
}

const rigaMateriale = (): RigaMateriale => ({ chiave: nuovaChiave(), articolo: null, descrizione: '', quantita: '', unita: '', prezzo: '' })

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
    })),
    extra: r.extra.map((e) => ({
      chiave: nuovaChiave(),
      articolo: e.articolo_id ? { id: e.articolo_id, codice: e.articolo?.codice ?? '' } : null,
      descrizione: e.descrizione,
      quantita: numeroCampo(e.quantita),
      unita: e.unita_misura ?? '',
      prezzo: numeroCampo(e.prezzo_unitario, 4),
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

const squadraVuota = (r: RigaSquadra) => !r.personale_id && !r.entrata && !r.inizio_pausa && !r.fine_pausa && !r.uscita
const materialeVuoto = (r: RigaMateriale) => !r.descrizione.trim() && !r.quantita.trim() && !r.prezzo.trim()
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
  const [modulo, setModulo] = useState<Modulo>(() => moduloNuovo(dataIniziale || oggiInItalia(), null))
  const [iniziale, setIniziale] = useState<Modulo>(modulo)
  const [ricordaNome, setRicordaNome] = useState(true)
  const [aggiornaStato, setAggiornaStato] = useState(true)
  const [cercaLavoro, setCercaLavoro] = useState('')
  const [creaLavoro, setCreaLavoro] = useState(false)
  const [doppioni, setDoppioni] = useState<{ id: string; numero: number }[]>([])
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(esitoArrivato)

  useEffect(() => {
    caricaPersonale().then(setPersone, (e: Error) => setEsito({ tipo: 'errore', testo: `Impossibile leggere il personale: ${e.message}` }))
    caricaLavori().then(setLavori, (e: Error) => setEsito({ tipo: 'errore', testo: `Impossibile leggere i lavori: ${e.message}` }))
    caricaArticoli().then(setArticoli, () => setArticoli([]))
  }, [])

  // Rapportino nuovo: si riparte vuoto, con la data e il lavoro indicati nell'indirizzo (per esempio dalla scheda del lavoro).
  useEffect(() => {
    setRicordaNome(true)
    setAggiornaStato(true)
    setCercaLavoro('')
    setCreaLavoro(false)
    setEsito(esitoArrivato)
    if (nuovo) {
      setLettura({ stato: 'pronto', rapportino: null })
      const vuoto = moduloNuovo(dataIniziale || oggiInItalia(), null)
      setModulo(vuoto)
      setIniziale(vuoto)
      return
    }
    let attivo = true
    setLettura({ stato: 'caricamento' })
    caricaRapportino(id).then(
      (r) => {
        if (!attivo) return
        if (!r) return setLettura({ stato: 'errore', messaggio: 'Rapportino non trovato.' })
        const m = daRapportino(r)
        setLettura({ stato: 'pronto', rapportino: r })
        setModulo(m)
        setIniziale(m)
      },
      (e: Error) => attivo && setLettura({ stato: 'errore', messaggio: e.message }),
    )
    return () => {
      attivo = false
    }
    // posizione.key cambia a ogni navigazione, anche verso lo stesso indirizzo (Salva e inserisci il prossimo).
  }, [id, nuovo, dataIniziale, posizione.key])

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

  const modificato = JSON.stringify(modulo) !== JSON.stringify(iniziale)
  useAvvisoUscita(modificato)

  const magazzino = modulo.tipo === 'magazzino'

  const proposte = useMemo(
    () => (lavori && !modulo.lavoro ? proponiLavori(lavori, { cliente: modulo.cliente, via: modulo.via, comune: modulo.comune }) : []),
    [lavori, modulo.lavoro, modulo.cliente, modulo.via, modulo.comune],
  )
  const trovati = useMemo(() => (lavori ? cercaLavori(lavori, cercaLavoro) : []), [lavori, cercaLavoro])

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  function cambiaRiga<K extends 'squadra' | 'materiali' | 'extra'>(elenco: K, chiave: string, modifiche: Partial<Modulo[K][number]>) {
    setModulo((m) => ({ ...m, [elenco]: (m[elenco] as Modulo[K][number][]).map((r) => (r.chiave === chiave ? { ...r, ...modifiche } : r)) }))
    setEsito(null)
  }

  function togliRiga(elenco: 'squadra' | 'materiali' | 'extra', chiave: string) {
    setModulo((m) => ({ ...m, [elenco]: (m[elenco] as { chiave: string }[]).filter((r) => r.chiave !== chiave) }))
  }

  function aggiungiOperaio() {
    // La riga nuova riprende gli orari dell'ultima: di solito la squadra entra ed esce insieme.
    setModulo((m) => ({ ...m, squadra: [...m.squadra, rigaSquadra(m.squadra[m.squadra.length - 1])] }))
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
      const r = await caricaRapportino(salvatoId)
      if (r) {
        const m = daRapportino(r)
        setLettura({ stato: 'pronto', rapportino: r })
        setModulo(m)
        setIniziale(m)
      }
      setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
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
      testo: `${senzaPrezzo === 1 ? 'Un materiale è' : `${senzaPrezzo} materiali sono`} senza prezzo: si può salvare, ma ${senzaPrezzo === 1 ? 'resta' : 'restano'} fuori dai conti finché non lo scrivi.`,
    })
  }
  if (!nuovo && !magazzino && !modulo.descrizione.trim()) avvisi.push({ chiave: 'descrizione', testo: 'Manca il lavoro svolto.' })
  const riquadroAvvisi = avvisi.length > 0 && (
    <div className="messaggio messaggio--avviso avvisi">
      {avvisi.map((a) => (
        <p key={a.chiave}>{a.testo}</p>
      ))}
    </div>
  )

  const personeScelte = (persone ?? []).filter((p) => p.attivo || modulo.squadra.some((r) => r.personale_id === p.id))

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
      {riquadroAvvisi}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <h2 className="titolo-facciata">Fronte</h2>

        <Gruppo titolo="Data e cliente">
          <label className="campo">
            <span>
              Data <span className="obbligatorio">(obbligatoria)</span>
            </span>
            <input type="date" value={modulo.data} onChange={(e) => cambia('data', e.target.value)} />
          </label>
          <fieldset className="campo campo--doppio scelta-in-linea">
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
          <label className="campo campo--largo">
            <span>Cliente, come scritto sul foglio</span>
            <input
              value={modulo.cliente}
              placeholder={magazzino ? 'Magazzino' : 'Per esempio Caporalini'}
              onChange={(e) => cambia('cliente', e.target.value)}
            />
          </label>
          {!magazzino && (
            <>
              <label className="campo">
                <span>Via e numero civico</span>
                <input value={modulo.via} onChange={(e) => cambia('via', e.target.value)} />
              </label>
              <label className="campo">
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
                  return (
                    <tr key={r.chiave}>
                      <td className="colonna-persona">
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
                      </td>
                      {(['entrata', 'inizio_pausa', 'fine_pausa', 'uscita'] as const).map((campo) => (
                        <td key={campo} className="colonna-ora">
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
          <label className="campo campo--largo">
            <span>Lavoro svolto</span>
            <textarea rows={4} value={modulo.descrizione} onChange={(e) => cambia('descrizione', e.target.value)} />
          </label>
          {!magazzino && (
            <label className="campo campo--largo">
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
            <fieldset className="campo campo--largo scelta-in-linea">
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
          <label className="campo campo--largo">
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
              <div className="campo--largo tabella-scorrevole">
                <table className="tabella tabella--compatta tabella-modulo">
                  <thead>
                    <tr>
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
                      return (
                        <tr key={r.chiave}>
                          <td className="colonna-descrizione">
                            <CampoArticolo
                              etichetta={`Materiale, riga ${i + 1}`}
                              articoli={articoli}
                              descrizione={r.descrizione}
                              articolo={r.articolo}
                              onDescrizione={(v) => cambiaRiga('materiali', r.chiave, { descrizione: v })}
                              onScegli={(a) => scegliArticolo('materiali', r.chiave, a)}
                            />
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
                              value={r.prezzo}
                              placeholder={materialeVuoto(r) ? '' : 'Da scrivere'}
                              onChange={(e) => cambiaRiga('materiali', r.chiave, { prezzo: e.target.value })}
                            />
                          </td>
                          <td className="numero non-a-capo">{importo !== null ? formattaEuro(importo) : ''}</td>
                          <td>
                            <button type="button" className="collegamento" onClick={() => togliRiga('materiali', r.chiave)}>
                              Togli
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4} className="forte">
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
                        <tr key={r.chiave}>
                          <td className="colonna-descrizione">
                            <CampoArticolo
                              etichetta={`Extra, riga ${i + 1}`}
                              articoli={articoli}
                              descrizione={r.descrizione}
                              articolo={r.articolo}
                              onDescrizione={(v) => cambiaRiga('extra', r.chiave, { descrizione: v })}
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
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva il rapportino' : 'Salva le modifiche'}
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
  const [clienti, setClienti] = useState<Cliente[] | null>(null)
  const [tipo, setTipo] = useState('intervento')
  const [statoScelto, setStatoScelto] = useState('')
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [titolo, setTitolo] = useState(() => (modulo.descrizione.split('\n')[0] ?? '').trim().slice(0, 80))
  const [via, setVia] = useState(modulo.via)
  const [comune, setComune] = useState(modulo.comune)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState('')

  useEffect(() => {
    caricaClienti().then(setClienti, () => setClienti([]))
  }, [])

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

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Gruppo } from '../componenti/Modulo'
import { PannelloFoto } from '../componenti/PannelloFoto'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaArticoli, numeroInTesto, type Articolo } from '../lib/articoli'
import { caricaCodiciFornitore, type CodiceFornitore } from '../lib/codiciFornitore'
import { caricaCodiciProduttore, type CodiceProduttore } from '../lib/codiciProduttore'
import { formattaDataOra } from '../lib/formato'
import { caricaFornitori, trovaFornitore, type FornitoreElenco } from '../lib/fornitori'
import {
  eseguiCarichi,
  preparaCarichi,
  trovaColonneCarichi,
  trovaLavoro,
  type RigaCarico,
  type RisultatoCarichi,
} from '../lib/importCarichi'
import {
  avviaLetturaBolla,
  bollaRegistrata,
  caricaBollaFoto,
  ETICHETTE_CAMPI_BOLLA,
  foglioDaBolla,
  letturaBollaDi,
  rigaDelDubbio,
  righeDaLettura,
  scartaBollaFoto,
  scritteCantiere,
  segnaCaricata,
  statoLetturaBolla,
  type BollaFoto,
  type LetturaBolla,
  type RigaBolla,
} from '../lib/letturaBolla'
import { etichettaModello, indirizziFoto, MODELLI_LETTURA } from '../lib/letturaRapportino'
import { caricaLavori, etichettaStato, etichettaTipo, STATI_APERTI, type LavoroElenco } from '../lib/lavori'
import { lavoriDaScritte } from '../lib/rapportini'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

const MAGAZZINO = 'magazzino'

interface Dati {
  articoli: Articolo[]
  fornitori: FornitoreElenco[]
  codici: CodiceFornitore[]
  produttori: CodiceProduttore[]
  lavori: LavoroElenco[]
}

interface Modulo {
  fornitoreId: string
  numero: string
  data: string
  /** "magazzino", l'id del lavoro, o vuoto finché non si sceglie. */
  destinazione: string
  righe: RigaBolla[]
}

const MODULO_VUOTO: Modulo = { fornitoreId: '', numero: '', data: '', destinazione: MAGAZZINO, righe: [] }

let contatore = 0
const rigaVuota = (): RigaBolla => ({
  chiave: `n${++contatore}`,
  codice: '',
  descrizione: '',
  unita: '',
  quantita: '',
  stampata: null,
  letta: null,
})

/** Il fornitore della bolla: quello che Claude ha riconosciuto nell'elenco, poi la partita IVA, poi il nome letto. */
function fornitoreLetto(lettura: LetturaBolla, fornitori: FornitoreElenco[]): string {
  const d = lettura.dati
  const attivi = fornitori.filter((f) => f.attivo)
  const piva = d.partita_iva.replace(/\D/g, '')
  const trovato =
    (d.fornitore_in_elenco && trovaFornitore(attivi, d.fornitore_in_elenco)) ||
    (piva.length === 11 && attivi.find((f) => (f.partita_iva ?? '').replace(/\D/g, '') === piva)) ||
    (d.fornitore && trovaFornitore(attivi, d.fornitore)) ||
    undefined
  return trovato ? trovato.id : ''
}

/**
 * Il modulo compilato dalla lettura di Claude. La destinazione: il lavoro aperto nominato senza dubbi (codice o titolo) in una
 * delle scritte sul cantiere; se ci sono scritte ma nessun lavoro sicuro resta da scegliere; senza scritte, il magazzino.
 */
function moduloDaLettura(lettura: LetturaBolla, dati: Dati): Modulo {
  const d = lettura.dati
  const aperti = dati.lavori.filter((l) => STATI_APERTI.includes(l.stato))
  const scritte = scritteCantiere(d)
  const lavoro = scritte.map((s) => trovaLavoro(aperti, s.testo)).find(Boolean)
  return {
    fornitoreId: fornitoreLetto(lettura, dati.fornitori),
    numero: d.numero.trim(),
    data: /^\d{4}-\d{2}-\d{2}$/.test(d.data) ? d.data : '',
    destinazione: lavoro ? lavoro.id : scritte.length > 0 ? '' : MAGAZZINO,
    righe: righeDaLettura(d),
  }
}

/**
 * Verifica di una bolla letta dalle foto: foto accanto, fornitore, numero, data, destinazione e righe come lette da Claude,
 * correggibili. L'esito di ogni riga si vede subito (riconosciuta dal codice del fornitore, da abbinare, saltata). Con
 * Carica la bolla si registra come quelle del foglio Carichi: le righe riconosciute entrano in giacenza o sul lavoro, le
 * altre vanno in Da abbinare.
 */
export function BollaScheda() {
  const { id = '' } = useParams()
  const naviga = useNavigate()
  const [bolla, setBolla] = useState<BollaFoto | null | undefined>(undefined)
  const [dati, setDati] = useState<Dati | null>(null)
  const [errore, setErrore] = useState('')
  const [fotoUrl, setFotoUrl] = useState<string[]>([])
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  /** Da quale lettura viene il modulo: quando ne arriva una nuova e il modulo non è stato toccato, si ricompila. */
  const [letturaUsata, setLetturaUsata] = useState<string | null>(null)
  const [modificato, setModificato] = useState(false)
  const [giaRegistrata, setGiaRegistrata] = useState<{ chiave: string; id: string } | null>(null)
  const [modelloRilettura, setModelloRilettura] = useState('')
  const [rileggendo, setRileggendo] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [risultato, setRisultato] = useState<RisultatoCarichi | null>(null)
  const [versione, setVersione] = useState(0)
  const [ricaricando, setRicaricando] = useState(false)

  useAvvisoUscita(modificato && !risultato)

  // La bolla, e una volta sola articoli, fornitori, codici e lavori.
  useEffect(() => {
    let attivo = true
    caricaBollaFoto(id).then(
      (b) => attivo && setBolla(b),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [id, versione])

  useEffect(() => {
    let attivo = true
    Promise.all([caricaArticoli(), caricaFornitori(), caricaCodiciFornitore(), caricaCodiciProduttore(), caricaLavori()]).then(
      ([articoli, fornitori, codici, produttori, lavori]) => attivo && setDati({ articoli, fornitori, codici, produttori, lavori }),
      (e: Error) => attivo && setErrore(`Impossibile leggere il magazzino: ${e.message}`),
    )
    return () => {
      attivo = false
    }
  }, [])

  const chiaveFoto = (bolla?.foto ?? []).join('|')
  useEffect(() => {
    let attivo = true
    if (!chiaveFoto) {
      setFotoUrl([])
      return
    }
    indirizziFoto(chiaveFoto.split('|'), 'bolle').then(
      (u) => attivo && setFotoUrl(u),
      () => attivo && setFotoUrl([]),
    )
    return () => {
      attivo = false
    }
  }, [chiaveFoto])

  const lettura = bolla ? letturaBollaDi(bolla.lettura_ia) : null
  const fase = bolla ? statoLetturaBolla(bolla) : null
  const letturaInCorso = rileggendo || fase === 'in_corso'
  const daRiprovare = !letturaInCorso && (fase === 'errore' || fase === 'interrotta')

  // Il modulo si compila dalla lettura; se ne arriva una nuova e il modulo è già stato corretto, si chiede prima.
  const letturaNuova = Boolean(lettura && dati && lettura.letto_il !== letturaUsata)
  useEffect(() => {
    if (!lettura || !dati || lettura.letto_il === letturaUsata || modificato) return
    setModulo(moduloDaLettura(lettura, dati))
    setLetturaUsata(lettura.letto_il)
  }, [lettura, dati, letturaUsata, modificato])

  function usaLettura() {
    if (!lettura || !dati) return
    setModulo(moduloDaLettura(lettura, dati))
    setLetturaUsata(lettura.letto_il)
    setModificato(false)
  }

  // Mentre Claude legge si ricontrolla la bolla ogni 5 secondi.
  useEffect(() => {
    if (!letturaInCorso) return
    const timer = window.setInterval(() => setVersione((v) => v + 1), 5000)
    return () => window.clearInterval(timer)
  }, [letturaInCorso])
  useEffect(() => {
    if (rileggendo && fase !== 'in_corso') setRileggendo(false)
  }, [rileggendo, fase])

  const fornitore = dati?.fornitori.find((f) => f.id === modulo.fornitoreId)
  const chiaveBolla = fornitore && modulo.numero.trim() && modulo.data ? `${fornitore.id}|${modulo.numero.trim().replace(/\s+/g, ' ').toLowerCase()}|${modulo.data}` : ''

  // La stessa bolla è già stata caricata? Si controlla quando cambiano fornitore, numero o data.
  useEffect(() => {
    let attivo = true
    if (!chiaveBolla) {
      setGiaRegistrata(null)
      return
    }
    const [fornitoreId, , data] = chiaveBolla.split('|')
    const timer = window.setTimeout(() => {
      bollaRegistrata(fornitoreId, modulo.numero, data).then(
        (b) => attivo && setGiaRegistrata(b ? { chiave: chiaveBolla, id: b.id } : null),
        () => attivo && setGiaRegistrata(null),
      )
    }, 400)
    return () => {
      attivo = false
      window.clearTimeout(timer)
    }
  }, [chiaveBolla])

  // L'anteprima del carico, con le stesse regole del foglio Carichi.
  const anteprima = useMemo(() => {
    if (!dati || !fornitore || !modulo.numero.trim() || !modulo.data || modulo.righe.length === 0) return null
    const file = foglioDaBolla({ fornitore: fornitore.denominazione, numero: modulo.numero.trim(), data: modulo.data }, modulo.righe)
    const { riga, colonne } = trovaColonneCarichi(file.righe, 'bolle')
    const caricate = new Set(giaRegistrata && giaRegistrata.chiave === chiaveBolla ? [chiaveBolla] : [])
    return preparaCarichi(
      file,
      riga,
      colonne,
      {
        articoli: dati.articoli,
        fornitori: dati.fornitori,
        codici: dati.codici,
        produttori: dati.produttori,
        lavori: dati.lavori,
        bolleCaricate: caricate,
      },
      'bolle',
    )
  }, [dati, fornitore, modulo, giaRegistrata, chiaveBolla])

  // Le scritte della bolla che possono indicare il cantiere e i lavori che ci somigliano.
  const letturaIa = bolla?.lettura_ia
  const scritte = useMemo(() => {
    const l = letturaBollaDi(letturaIa)
    return l ? scritteCantiere(l.dati) : []
  }, [letturaIa])
  const proposte = useMemo(
    () => (dati && scritte.length > 0 ? lavoriDaScritte(dati.lavori, scritte.map((s) => s.testo)) : []),
    [dati, scritte],
  )

  const esiti = new Map<string, RigaCarico>()
  if (anteprima) modulo.righe.forEach((r, i) => anteprima.righe[i] && esiti.set(r.chiave, anteprima.righe[i]))
  const conteggi = {
    carica: anteprima?.righe.filter((r) => r.esito === 'carica').length ?? 0,
    daAbbinare: anteprima?.righe.filter((r) => r.esito === 'da-abbinare').length ?? 0,
    saltate: anteprima?.righe.filter((r) => r.esito === 'saltata').length ?? 0,
    errori: anteprima?.righe.filter((r) => r.esito === 'errore').length ?? 0,
    unitaDiverse: anteprima?.righe.filter((r) => r.esito === 'carica' && r.avvisi.some((a) => a.startsWith('Unità diversa'))).length ?? 0,
  }

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setModificato(true)
  }
  function cambiaRiga(chiave: string, modifica: Partial<RigaBolla>) {
    cambia(
      'righe',
      modulo.righe.map((r) => (r.chiave === chiave ? { ...r, ...modifica } : r)),
    )
  }

  /** Dopo aver creato un lavoro in un'altra scheda: si rileggono solo i lavori, il modulo resta com'è. */
  async function ricaricaLavori() {
    setRicaricando(true)
    try {
      const lavori = await caricaLavori()
      setDati((d) => (d ? { ...d, lavori } : d))
    } catch (e) {
      setErrore(`Impossibile leggere i lavori: ${(e as Error).message}`)
    }
    setRicaricando(false)
  }

  async function rileggi() {
    if (!bolla) return
    if (modificato && !window.confirm('Rileggendo le foto si perdono le correzioni fatte. Continuare?')) return
    setErrore('')
    setRileggendo(true)
    try {
      await avviaLetturaBolla(bolla.id, modelloRilettura || undefined)
      setModificato(false)
      setLetturaUsata(null)
      setVersione((v) => v + 1)
    } catch (e) {
      setErrore(`Lettura non avviata: ${(e as Error).message}`)
      setRileggendo(false)
    }
  }

  async function carica() {
    if (!bolla || !anteprima || !fornitore) return
    const bollaCarico = anteprima.bolle[0]
    if (!bollaCarico) return
    setErrore('')
    setInCorso(true)
    try {
      const destinazione = modulo.destinazione === MAGAZZINO ? null : modulo.destinazione
      const esito = await eseguiCarichi(anteprima, new Map([[bollaCarico.chiave, destinazione]]))
      const registrata = await bollaRegistrata(fornitore.id, bollaCarico.numero, bollaCarico.data)
      if (registrata) await segnaCaricata(bolla.id, registrata.id)
      setRisultato(esito)
      setModificato(false)
      window.scrollTo({ top: 0 })
    } catch (e) {
      setErrore(`Bolla non caricata: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  async function togliDaVerificare() {
    if (!bolla || !giaRegistrata) return
    setInCorso(true)
    try {
      await segnaCaricata(bolla.id, giaRegistrata.id)
      naviga('/magazzino/bolle')
    } catch (e) {
      setErrore((e as Error).message)
      setInCorso(false)
    }
  }

  async function scarta() {
    if (!bolla) return
    if (!window.confirm('Scartare questa bolla? Foto e lettura si eliminano e in magazzino non entra niente.')) return
    setInCorso(true)
    try {
      await scartaBollaFoto(bolla)
      setModificato(false)
      naviga('/magazzino/bolle')
    } catch (e) {
      setErrore(`Bolla non scartata: ${(e as Error).message}`)
      setInCorso(false)
    }
  }

  const briciole = (
    <p className="briciole">
      <Link to="/magazzino/bolle">Bolle da foto</Link>
    </p>
  )

  if (bolla === undefined && !errore) return <Caricamento />
  if (bolla === null || (bolla === undefined && errore)) {
    return (
      <>
        {briciole}
        <IntestazionePagina titolo="Bolla da foto" guida="uso/06-magazzino" />
        <p className="messaggio messaggio--errore" role="alert">
          {errore || 'Bolla non trovata: forse è stata scartata.'}
        </p>
      </>
    )
  }
  if (!bolla) return null

  const dubbi = lettura?.dati.dubbi ?? []
  const dubbiGenerali = dubbi.filter((d) => rigaDelDubbio(d.campo) === null)
  const dubbiRiga = (r: RigaBolla) => (r.letta === null ? [] : dubbi.filter((d) => rigaDelDubbio(d.campo) === r.letta))
  const campoDubbio = (campo: string) => (dubbi.some((d) => d.campo.trim() === campo) ? ' da-controllare' : '')
  const giaCaricataQui = Boolean(giaRegistrata && giaRegistrata.chiave === chiaveBolla)
  const lavoriAperti = (dati?.lavori ?? []).filter((l) => STATI_APERTI.includes(l.stato) || l.id === modulo.destinazione)
  const manca = [
    !modulo.fornitoreId && 'il fornitore',
    !modulo.numero.trim() && 'il numero',
    !modulo.data && 'la data',
    !modulo.destinazione && 'dove è stata consegnata',
    modulo.righe.length === 0 && 'almeno una riga',
  ].filter(Boolean) as string[]
  const pronta = bolla.stato === 'da_verificare' && !risultato && manca.length === 0 && anteprima !== null && !giaCaricataQui
  const puoCaricare = pronta && conteggi.errori === 0 && conteggi.carica + conteggi.daAbbinare > 0

  return (
    <>
      {briciole}
      <IntestazionePagina
        titolo={modulo.numero ? `Bolla n. ${modulo.numero}` : 'Bolla da foto'}
        sopra={fornitore?.denominazione ?? lettura?.dati.fornitore ?? undefined}
        guida="uso/06-magazzino"
      >
        {bolla.stato === 'da_verificare' && !risultato && (
          <button type="button" className="pulsante pulsante--secondario" disabled={inCorso} onClick={() => void scarta()}>
            Scarta
          </button>
        )}
      </IntestazionePagina>

      <div className={fotoUrl.length > 0 ? 'con-foto' : undefined}>
        {fotoUrl.length > 0 && <PannelloFoto indirizzi={fotoUrl} di="della bolla" />}
        <div className={fotoUrl.length > 0 ? 'con-foto__modulo' : undefined}>
          {errore && (
            <p className="messaggio messaggio--errore" role="alert">
              {errore}
            </p>
          )}

          {(risultato || bolla.stato === 'caricata') && (
            <section className="scheda">
              <h2>Bolla caricata</h2>
              {risultato ? (
                <p>
                  Righe caricate in magazzino: <strong>{risultato.righe - risultato.coda}</strong>.
                  {modulo.destinazione !== MAGAZZINO &&
                    ' Consegnata in cantiere: il materiale va al lavoro quando un rapportino dice che viene da questa bolla.'}
                  Righe da abbinare: <strong>{risultato.coda}</strong>. Codici fornitore imparati: <strong>{risultato.codici}</strong>.
                </p>
              ) : (
                <p>
                  Questa bolla è già stata caricata{bolla.caricata_il ? ` il ${formattaDataOra(bolla.caricata_il)}` : ''}.
                  {bolla.bolla_id && (
                    <>
                      {' '}
                      Righe e rapportini sono nella <Link to={`/magazzino/bolle-caricate/${bolla.bolla_id}`}>scheda della bolla caricata</Link>.
                    </>
                  )}
                </p>
              )}
              {risultato && risultato.coda > 0 && (
                <p>
                  Le righe da abbinare entrano in giacenza o sul cantiere quando le abbini in{' '}
                  <Link to="/magazzino/da-abbinare">Da abbinare</Link>.
                </p>
              )}
              <div className="azioni">
                {risultato && risultato.coda > 0 && (
                  <Link to="/magazzino/da-abbinare" className="pulsante pulsante--primario">
                    Abbina le righe
                  </Link>
                )}
                <Link to="/magazzino/bolle" className={`pulsante ${risultato && risultato.coda > 0 ? 'pulsante--secondario' : 'pulsante--primario'}`}>
                  Torna alle bolle da verificare
                </Link>
              </div>
            </section>
          )}

          {bolla.stato === 'da_verificare' && !risultato && (
            <section className="lettura-ia scheda">
              {letturaInCorso ? (
                <p>
                  <strong>Claude sta leggendo la bolla.</strong> Di solito serve meno di un minuto: i dati letti compaiono qui da soli.
                </p>
              ) : lettura ? (
                <p>
                  Letta da <strong>{etichettaModello(lettura.modello)}</strong> il {formattaDataOra(lettura.letto_il)}:{' '}
                  {lettura.foto === 1 ? '1 foto' : `${lettura.foto} foto`}, {lettura.secondi.toLocaleString('it-IT')} secondi, costo
                  stimato {lettura.costo_usd.toLocaleString('it-IT', { maximumFractionDigits: 3 })} dollari.
                </p>
              ) : (
                !daRiprovare && <p>Le foto non sono ancora state lette: puoi farle leggere a Claude o scrivere le righe a mano.</p>
              )}
              {daRiprovare && (
                <p className="messaggio messaggio--errore" role="alert">
                  {fase === 'interrotta'
                    ? 'La lettura si è interrotta prima della fine. Riprova; se succede ancora, scrivi le righe a mano guardando le foto.'
                    : `Lettura non riuscita: ${bolla.lettura_errore ?? 'errore sconosciuto'}`}
                </p>
              )}
              {letturaNuova && modificato && (
                <div className="messaggio messaggio--avviso">
                  <p>Claude ha finito una nuova lettura, ma hai già corretto la bolla: per ora resta com'è.</p>
                  <button type="button" className="pulsante pulsante--secondario" onClick={usaLettura}>
                    Mostra i dati letti
                  </button>
                </div>
              )}
              <div className="lettura-ia__azioni">
                <label className="campo">
                  <span>Modello</span>
                  <select value={modelloRilettura} onChange={(e) => setModelloRilettura(e.target.value)} disabled={letturaInCorso}>
                    <option value="">Quello delle Impostazioni</option>
                    {MODELLI_LETTURA.map((m) => (
                      <option key={m.valore} value={m.valore}>
                        {m.etichetta}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="pulsante pulsante--secondario" disabled={letturaInCorso || inCorso} onClick={() => void rileggi()}>
                  {letturaInCorso ? 'Lettura in corso' : daRiprovare ? 'Riprova la lettura' : lettura ? 'Rileggi le foto' : 'Leggi le foto'}
                </button>
              </div>
            </section>
          )}

          {bolla.stato === 'da_verificare' && !risultato && !dati && !errore && <Caricamento />}

          {bolla.stato === 'da_verificare' && !risultato && dati && (
            <>
              {(dubbiGenerali.length > 0 || (lettura?.dati.saltate.length ?? 0) > 0) && (
                <div className="messaggio messaggio--avviso">
                  {dubbiGenerali.length > 0 && (
                    <>
                      <p>
                        <strong>Da controllare sulla foto:</strong>
                      </p>
                      <ul>
                        {dubbiGenerali.map((d) => (
                          <li key={`${d.campo}|${d.testo}`}>
                            {ETICHETTE_CAMPI_BOLLA[d.campo.trim()] ?? (d.campo.startsWith('foto.') ? `Foto ${d.campo.slice(5)}` : d.campo)}:{' '}
                            {d.testo}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {lettura && lettura.dati.saltate.length > 0 && (
                    <p>Righe che Claude non ha trascritto perché non sono merce: {lettura.dati.saltate.join('; ')}.</p>
                  )}
                </div>
              )}

              <form
                className="scheda modulo-cliente"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  void carica()
                }}
              >
                <Gruppo titolo="Bolla">
                  <label className={`campo campo--largo${campoDubbio('fornitore')}${modulo.fornitoreId ? '' : ' da-controllare'}`}>
                    <span>
                      Fornitore <span className="obbligatorio">(obbligatorio)</span>
                    </span>
                    <select value={modulo.fornitoreId} onChange={(e) => cambia('fornitoreId', e.target.value)}>
                      <option value="">Scegli</option>
                      {dati.fornitori
                        .filter((f) => f.attivo || f.id === modulo.fornitoreId)
                        .map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.denominazione}
                          </option>
                        ))}
                    </select>
                    {lettura && !modulo.fornitoreId && (
                      <span className="sotto sotto--avviso">
                        Sulla bolla: {lettura.dati.fornitore || 'non letto'}
                        {lettura.dati.partita_iva && `, P.IVA ${lettura.dati.partita_iva}`}. Se non è nell'elenco,{' '}
                        <Link to="/magazzino/fornitori/nuovo" target="_blank">
                          aggiungilo
                        </Link>{' '}
                        e poi ricarica questa pagina.
                      </span>
                    )}
                  </label>
                  <label className={`campo${campoDubbio('numero')}`}>
                    <span>
                      Numero <span className="obbligatorio">(obbligatorio)</span>
                    </span>
                    <input value={modulo.numero} onChange={(e) => cambia('numero', e.target.value)} />
                  </label>
                  <label className={`campo${campoDubbio('data')}${lettura && !modulo.data ? ' da-controllare' : ''}`}>
                    <span>
                      Data <span className="obbligatorio">(obbligatoria)</span>
                    </span>
                    <input type="date" value={modulo.data} onChange={(e) => cambia('data', e.target.value)} />
                    {lettura?.dati.data_scritta && <span className="sotto">Sulla bolla: {lettura.dati.data_scritta}</span>}
                  </label>
                  <label className={`campo campo--largo${campoDubbio('destinazione') || campoDubbio('riferimento')}${modulo.destinazione ? '' : ' da-controllare'}`}>
                    <span>Consegnata in</span>
                    <select value={modulo.destinazione} onChange={(e) => cambia('destinazione', e.target.value)}>
                      <option value="">Scegli</option>
                      <option value={MAGAZZINO}>Magazzino</option>
                      {lavoriAperti.map((l) => (
                        <option key={l.id} value={l.id}>
                          {[l.codice, l.titolo].filter(Boolean).join(' ')}
                        </option>
                      ))}
                    </select>
                    {scritte.length > 0 && !modulo.destinazione && (
                      <span className="sotto sotto--avviso">
                        Sulla bolla ci sono scritte che possono indicare un cantiere: guarda i lavori proposti qui sotto.
                      </span>
                    )}
                    <span className="sotto testo-tenue">
                      Ogni bolla carica il magazzino. Se è consegnata in cantiere scegli il lavoro: è un'indicazione, il
                      materiale va al lavoro quando il rapportino dice che viene da questa bolla ("vedi bolla").
                    </span>
                  </label>
                  {scritte.length > 0 && (
                    <div className="campo campo--largo riferimenti-cantiere">
                      <span>Sulla bolla, per il cantiere</span>
                      <ul className="riferimenti-cantiere__scritte">
                        {scritte.map((s) => (
                          <li key={`${s.testo}|${s.dove}`}>
                            <strong>{s.testo}</strong>
                            {s.dove && <span className="testo-tenue"> ({s.dove})</span>}
                          </li>
                        ))}
                      </ul>
                      {proposte.length > 0 ? (
                        <>
                          <span>Lavori che somigliano: tocca quello giusto per sceglierlo</span>
                          <ul className="scelta-cliente__risultati">
                            {proposte.map(({ lavoro: l, scritte: da }) => {
                              const scelto = modulo.destinazione === l.id
                              return (
                                <li key={l.id}>
                                  <button
                                    type="button"
                                    className={scelto ? 'scelto' : undefined}
                                    aria-pressed={scelto}
                                    onClick={() => cambia('destinazione', l.id)}
                                  >
                                    <span className="forte">
                                      {l.codice} {l.titolo}
                                      {scelto && ' (scelto)'}
                                    </span>
                                    <span className="sotto">
                                      {l.cliente?.denominazione ?? 'Senza cliente'}
                                      {(l.indirizzo || l.comune) && `, ${[l.indirizzo, l.comune].filter(Boolean).join(', ')}`}.{' '}
                                      {etichettaTipo(l.tipo)}, {etichettaStato(l.stato).toLowerCase()}.
                                      {scritte.length > 1 && ` Somiglia a: ${da.join('; ')}.`}
                                    </span>
                                  </button>
                                </li>
                              )
                            })}
                          </ul>
                        </>
                      ) : (
                        <p className="testo-tenue">
                          Nessun lavoro somiglia a queste scritte: scegli il cantiere dall'elenco, oppure Magazzino.
                        </p>
                      )}
                      <p className="testo-tenue">
                        Il lavoro non c'è ancora?{' '}
                        <Link to="/lavori/nuovo" target="_blank" rel="noopener">
                          Crealo in un'altra scheda
                        </Link>
                        , poi aggiorna i lavori: le correzioni fatte qui restano.
                      </p>
                      <button type="button" className="pulsante pulsante--secondario" disabled={ricaricando} onClick={() => void ricaricaLavori()}>
                        {ricaricando ? 'Aggiorno i lavori' : 'Aggiorna i lavori'}
                      </button>
                    </div>
                  )}
                </Gruppo>

                <Gruppo titolo="Righe">
                  <p className="campo--largo campo__spiegazione">
                    Controlla codici e quantità sulla foto. Le righe con il codice del fornitore già noto si caricano sull'articolo; le
                    altre vanno in Da abbinare, dove scegli l'articolo una volta e la volta dopo l'app lo riconosce da sola.
                  </p>
                  <div className="campo--largo tabella-scorrevole">
                    <table className="tabella tabella--compatta tabella-modulo">
                      <thead>
                        <tr>
                          <th>Codice fornitore</th>
                          <th>Descrizione e articolo</th>
                          <th>Quantità</th>
                          <th>Unità</th>
                          <th>
                            <span className="nascosto">Azioni</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {modulo.righe.map((r, i) => {
                          const esito = esiti.get(r.chiave)
                          const dubbiQui = dubbiRiga(r)
                          const unitaDiversa = esito?.esito === 'carica' && esito.avvisi.some((a) => a.startsWith('Unità diversa'))
                          const daProduttore = esito?.esito === 'carica' && esito.come === 'Per codice produttore'
                          const segnalata = dubbiQui.length > 0 || r.stampata !== null || !r.quantita.trim() || unitaDiversa || daProduttore
                          return (
                            <tr key={r.chiave} className={segnalata ? 'da-controllare' : undefined}>
                              <td className="colonna-codice">
                                <input
                                  aria-label={`Codice fornitore, riga ${i + 1}`}
                                  value={r.codice}
                                  onChange={(e) => cambiaRiga(r.chiave, { codice: e.target.value })}
                                />
                              </td>
                              <td className="colonna-descrizione colonna-descrizione--stretta">
                                <input
                                  aria-label={`Descrizione, riga ${i + 1}`}
                                  value={r.descrizione}
                                  onChange={(e) => cambiaRiga(r.chiave, { descrizione: e.target.value })}
                                />
                                <EsitoRiga esito={esito} />
                                {r.stampata !== null && (
                                  <span className="sotto sotto--avviso">
                                    Corretta a penna: stampata {String(r.stampata).replace('.', ',')}
                                  </span>
                                )}
                                {dubbiQui.map((d) => (
                                  <span key={d.testo} className="sotto sotto--avviso">
                                    {d.testo}
                                  </span>
                                ))}
                              </td>
                              <td className="colonna-numero">
                                <input
                                  inputMode="decimal"
                                  aria-label={`Quantità, riga ${i + 1}`}
                                  value={r.quantita}
                                  onChange={(e) => cambiaRiga(r.chiave, { quantita: e.target.value })}
                                />
                              </td>
                              <td className="colonna-unita">
                                <input
                                  aria-label={`Unità, riga ${i + 1}`}
                                  value={r.unita}
                                  placeholder="pz"
                                  onChange={(e) => cambiaRiga(r.chiave, { unita: e.target.value })}
                                />
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="collegamento"
                                  onClick={() =>
                                    cambia(
                                      'righe',
                                      modulo.righe.filter((x) => x.chiave !== r.chiave),
                                    )
                                  }
                                >
                                  Togli
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="campo--largo">
                    <button type="button" className="pulsante pulsante--secondario" onClick={() => cambia('righe', [...modulo.righe, rigaVuota()])}>
                      Aggiungi una riga
                    </button>
                  </div>
                </Gruppo>

                {anteprima && (
                  <p className="campo--largo">
                    <strong>{conteggi.carica}</strong> {conteggi.carica === 1 ? 'riga riconosciuta' : 'righe riconosciute'},{' '}
                    <strong>{conteggi.daAbbinare}</strong> da abbinare
                    {conteggi.saltate > 0 && `, ${conteggi.saltate} ${conteggi.saltate === 1 ? 'saltata' : 'saltate'}`}
                    {conteggi.errori > 0 && `, ${conteggi.errori} con errori`}
                    {conteggi.unitaDiverse > 0 &&
                      `, ${conteggi.unitaDiverse === 1 ? '1 con l\'unità diversa da quella dell\'articolo' : `${conteggi.unitaDiverse} con l'unità diversa da quella dell'articolo`}`}
                    .
                  </p>
                )}
                {giaCaricataQui && (
                  <div className="messaggio messaggio--avviso">
                    <p>
                      Una bolla con questo fornitore, numero e data è già stata caricata: non si carica due volte. Se è proprio questa,
                      toglila dalle bolle da verificare; altrimenti correggi numero o data.
                    </p>
                    <button type="button" className="pulsante pulsante--secondario" disabled={inCorso} onClick={() => void togliDaVerificare()}>
                      Togli dalle bolle da verificare
                    </button>
                  </div>
                )}
                {manca.length > 0 && <p className="messaggio messaggio--avviso">Per caricare manca {manca.join(', ')}.</p>}
                {pronta && conteggi.errori > 0 && (
                  <p className="messaggio messaggio--avviso">Correggi le righe con errori (per esempio la quantità) per caricare la bolla.</p>
                )}
                <div className="modulo-cliente__azioni">
                  <button type="submit" className="pulsante pulsante--primario" disabled={!puoCaricare || inCorso || letturaInCorso}>
                    {inCorso ? 'Carico in corso' : 'Carica la bolla'}
                  </button>
                  {lettura && modificato && (
                    <button type="button" className="pulsante pulsante--secondario" disabled={inCorso} onClick={usaLettura}>
                      Riparti dalla lettura
                    </button>
                  )}
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </>
  )
}

/** Sotto la descrizione: cosa succede alla riga caricando la bolla. */
function EsitoRiga({ esito }: { esito: RigaCarico | undefined }) {
  if (!esito) return <span className="sotto testo-tenue">Completa fornitore, numero e data per vedere l'esito</span>
  switch (esito.esito) {
    case 'carica':
      return (
        <>
          <span className="sotto">
            <span className="etichetta etichetta--ok">Si carica</span>{' '}
            {esito.articolo && (
              <>
                {esito.articolo.descrizione} <span className="codice">({esito.articolo.codice})</span>
              </>
            )}
          </span>
          {esito.conversione && esito.quantita !== null && (
            <span className="sotto">
              Si carica come {numeroInTesto(esito.quantita, 0, 3)} {esito.unita}. {esito.conversione}
            </span>
          )}
          {esito.avvisi.map((a) => (
            <span key={a} className="sotto sotto--avviso">
              {a}
            </span>
          ))}
        </>
      )
    case 'da-abbinare':
      return (
        <span className="sotto">
          <span className="etichetta etichetta--attesa">Da abbinare</span>
        </span>
      )
    case 'saltata':
      return (
        <span className="sotto">
          <span className="etichetta">Non si carica</span> {esito.avvisi[0] ?? ''}
        </span>
      )
    case 'gia-caricata':
      return (
        <span className="sotto">
          <span className="etichetta">Bolla già caricata</span>
        </span>
      )
    default:
      return (
        <span className="sotto">
          <span className="etichetta etichetta--errore">{esito.errore}</span>
        </span>
      )
  }
}

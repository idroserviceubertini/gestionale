import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useStampaEtichette } from '../componenti/Etichette'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Campo, Gruppo } from '../componenti/Modulo'
import { Caricamento } from '../componenti/SchermataSemplice'
import { CodiciUniti, UnisciArticolo } from '../componenti/UnisciArticolo'
import {
  caricaArticolo,
  caricaMovimenti,
  codiceOccupato,
  controlliArticolo,
  ETICHETTE_MOVIMENTO,
  etichettaTipoArticolo,
  euro,
  leggiNumero,
  normalizzaUnita,
  numeroInTesto,
  percentuale,
  prezzoDaRicarico,
  registraInventario,
  ricaricoDaPrezzo,
  TIPI_ARTICOLO,
  UNITA_MISURA,
  type Articolo,
  type Movimento,
  type TipoArticolo,
} from '../lib/articoli'
import { pulisciTesto } from '../lib/clienti'
import {
  aggiungiCodiceFornitore,
  caricaCodiciArticolo,
  eliminaCodiceFornitore,
  salvaConfezione,
  type CodiceFornitore,
} from '../lib/codiciFornitore'
import {
  aggiungiCodiceProduttore,
  caricaCodiciProduttore,
  caricaCodiciProduttoreArticolo,
  eliminaCodiceProduttore,
  marcheNote,
  type CodiceProduttore,
} from '../lib/codiciProduttore'
import { formattaData, formattaDataOra } from '../lib/formato'
import { caricaFornitori, type FornitoreElenco } from '../lib/fornitori'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'
import { useImpostazioni } from '../lib/useImpostazioni'

interface Modulo {
  codice: string
  descrizione: string
  tipo: TipoArticolo
  marca: string
  unita: string
  fornitore: string
  costo: string
  ricarico: string
  vendita: string
  ubicazione: string
  scorta: string
  note: string
}

const MODULO_VUOTO: Modulo = {
  codice: '',
  descrizione: '',
  tipo: 'materiale',
  marca: '',
  unita: 'pz',
  fornitore: '',
  costo: '',
  ricarico: '',
  vendita: '',
  ubicazione: '',
  scorta: '',
  note: '',
}

// Il prezzo di vendita non si salva: si ricalcola da costo e ricarico, quindi non conta tra le modifiche.
const CAMPI_SALVATI = (Object.keys(MODULO_VUOTO) as (keyof Modulo)[]).filter((c) => c !== 'vendita')

function daArticolo(a: Articolo): Modulo {
  return {
    codice: a.codice,
    descrizione: a.descrizione,
    tipo: a.tipo,
    marca: a.marca ?? '',
    unita: a.unita_misura,
    fornitore: a.fornitore_id ?? '',
    costo: numeroInTesto(a.costo_acquisto, 2, 4),
    ricarico: a.ricarico_proprio === null ? '' : numeroInTesto(a.ricarico_proprio, 0, 4),
    vendita: numeroInTesto(a.prezzo_vendita, 2, 2),
    ubicazione: a.ubicazione ?? '',
    scorta: a.scorta_minima === null ? '' : numeroInTesto(a.scorta_minima, 0, 3),
    note: a.note ?? '',
  }
}

interface DatiArticolo {
  codice: string
  descrizione: string
  tipo: TipoArticolo
  marca: string | null
  unita_misura: string
  fornitore_id: string | null
  costo_acquisto: number | null
  ricarico_percentuale: number | null
  ubicazione: string | null
  scorta_minima: number | null
  note: string | null
}

/** Valida e pulisce i valori. Restituisce i dati da salvare e il primo errore da mostrare, se c'è. */
function normalizza(m: Modulo, nuovo: boolean): { dati: DatiArticolo; errore: string | null } {
  const costo = leggiNumero(m.costo, false)
  const ricarico = leggiNumero(m.ricarico, false)
  const scorta = leggiNumero(m.scorta, false)
  const note = m.note.trim()
  let errore: string | null = null
  if (!m.codice.trim() && !nuovo) errore = "Il codice è obbligatorio: è quello dell'etichetta."
  else if (!pulisciTesto(m.descrizione)) errore = 'La descrizione è obbligatoria.'
  else if (Number.isNaN(costo) || (costo !== null && costo < 0)) errore = 'Il costo netto deve essere un importo, per esempio 3,37.'
  else if (Number.isNaN(ricarico)) errore = 'Il ricarico deve essere una percentuale, per esempio 40 o 42,5.'
  else if (ricarico !== null && ricarico < 0)
    errore = 'Il prezzo di vendita è sotto il costo: il ricarico non può essere negativo.'
  else if (Number.isNaN(scorta) || (scorta !== null && scorta < 0)) errore = 'La scorta minima deve essere una quantità, per esempio 10.'
  return {
    errore,
    dati: {
      codice: m.codice.trim(),
      descrizione: pulisciTesto(m.descrizione) ?? '',
      tipo: m.tipo,
      marca: pulisciTesto(m.marca),
      unita_misura: normalizzaUnita(m.unita) ?? 'pz',
      fornitore_id: m.fornitore || null,
      costo_acquisto: costo === null || Number.isNaN(costo) ? null : Math.round(costo * 10000) / 10000,
      ricarico_percentuale: ricarico === null || Number.isNaN(ricarico) ? null : Math.round(ricarico * 10000) / 10000,
      ubicazione: m.tipo === 'materiale' ? pulisciTesto(m.ubicazione) : null,
      scorta_minima: m.tipo === 'materiale' && scorta !== null && !Number.isNaN(scorta) ? scorta : null,
      note: note === '' ? null : note,
    },
  }
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; articolo: Articolo | null; fornitori: FornitoreElenco[] }
  | { stato: 'errore'; messaggio: string }

export function ArticoloScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const statoArrivo = posizione.state as { salvato?: boolean; esito?: string } | null
  const appenaCreato = statoArrivo?.salvato === true
  const impostazioni = useImpostazioni()
  const predefinito = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.ricarico_predefinito : null
  const [lettura, setLettura] = useState<Lettura>({ stato: 'caricamento' })
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  const [iniziale, setIniziale] = useState<Modulo>(MODULO_VUOTO)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreato ? { tipo: 'ok', testo: 'Articolo salvato.' } : statoArrivo?.esito ? { tipo: 'ok', testo: statoArrivo.esito } : null,
  )
  const [unione, setUnione] = useState<string | null>(null)
  // Cresce dopo un'unione fatta qui: codici, etichette unite e movimenti si rileggono.
  const [versione, setVersione] = useState(0)

  // Dopo l'unione con un altro articolo si arriva qui con l'esito (la pagina può essere la stessa, con un altro id).
  useEffect(() => {
    setUnione(statoArrivo?.esito ?? null)
  }, [posizione.key])

  const leggi = useCallback(async () => {
    const [articolo, fornitori] = await Promise.all([nuovo ? Promise.resolve(null) : caricaArticolo(id), caricaFornitori()])
    if (!nuovo && !articolo) throw new Error('Articolo non trovato.')
    return { articolo, fornitori }
  }, [id, nuovo])

  useEffect(() => {
    let attivo = true
    setLettura({ stato: 'caricamento' })
    leggi().then(
      ({ articolo, fornitori }) => {
        if (!attivo) return
        setLettura({ stato: 'pronto', articolo, fornitori })
        const m = articolo ? daArticolo(articolo) : MODULO_VUOTO
        setModulo(m)
        setIniziale(m)
      },
      (errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }),
    )
    return () => {
      attivo = false
    }
  }, [leggi])

  const modificato = CAMPI_SALVATI.some((c) => modulo[c] !== iniziale[c])
  useAvvisoUscita(modificato)

  const articolo = lettura.stato === 'pronto' ? lettura.articolo : null
  const fornitori = lettura.stato === 'pronto' ? lettura.fornitori : []
  const etichette = useStampaEtichette()
  const { dati, errore: erroreModulo } = useMemo(() => normalizza(modulo, nuovo), [modulo, nuovo])

  // Calcoli dei tre campi collegati.
  const costo = leggiNumero(modulo.costo, false)
  const ricaricoProprio = leggiNumero(modulo.ricarico, false)
  const ricaricoValido = ricaricoProprio === null ? predefinito : ricaricoProprio
  const venditaScritta = leggiNumero(modulo.vendita, false)
  const costoValido = costo !== null && !Number.isNaN(costo) && costo > 0

  function cambia(campo: keyof Modulo, valore: string) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  /** Nuovo costo: il ricarico resta, il prezzo di vendita si ricalcola. */
  function cambiaCosto(valore: string) {
    setModulo((m) => {
      const c = leggiNumero(valore, false)
      const r = m.ricarico.trim() === '' ? predefinito : leggiNumero(m.ricarico, false)
      const p = c === null || Number.isNaN(c) || r === null || Number.isNaN(r) ? null : prezzoDaRicarico(c, r)
      return { ...m, costo: valore, vendita: p === null ? m.vendita : numeroInTesto(p, 2, 2) }
    })
    setEsito(null)
  }

  /** Nuovo ricarico: il prezzo di vendita si ricalcola. Vuoto = ricarico predefinito. */
  function cambiaRicarico(valore: string) {
    setModulo((m) => {
      const c = leggiNumero(m.costo, false)
      const r = valore.trim() === '' ? predefinito : leggiNumero(valore, false)
      const p = c === null || Number.isNaN(c) || r === null || Number.isNaN(r) ? null : prezzoDaRicarico(c, r)
      return { ...m, ricarico: valore, vendita: p === null ? (valore.trim() === '' ? '' : m.vendita) : numeroInTesto(p, 2, 2) }
    })
    setEsito(null)
  }

  /** Nuovo prezzo di vendita: si ricalcola il ricarico che lo dà, con il costo attuale. */
  function cambiaVendita(valore: string) {
    setModulo((m) => {
      const c = leggiNumero(m.costo, false)
      const p = leggiNumero(valore, false)
      const r = c === null || Number.isNaN(c) || p === null || Number.isNaN(p) ? null : ricaricoDaPrezzo(c, p)
      return { ...m, vendita: valore, ricarico: r === null ? m.ricarico : numeroInTesto(r, 0, 4) }
    })
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (lettura.stato !== 'pronto') return
    if (erroreModulo) {
      setEsito({ tipo: 'errore', testo: erroreModulo })
      return
    }
    setInCorso(true)
    setEsito(null)
    try {
      const occupato = dati.codice ? await codiceOccupato(dati.codice, id) : null
      if (occupato) {
        setEsito({ tipo: 'errore', testo: `Il codice ${dati.codice} è già usato da ${occupato}. Ogni etichetta deve indicare una cosa sola.` })
        setInCorso(false)
        return
      }
      if (nuovo) {
        const { data, error } = await supabase
          .from('articoli')
          .insert(dati)
          .select('id')
          .single()
        if (error) throw new Error(error.message)
        setIniziale(modulo)
        naviga(`/magazzino/articoli/${data.id}`, { replace: true, state: { salvato: true } })
        return
      }
      const { error } = await supabase.from('articoli').update(dati).eq('id', id)
      if (error) throw new Error(error.message)
      const aggiornato = await caricaArticolo(id)
      if (aggiornato) {
        setLettura({ stato: 'pronto', articolo: aggiornato, fornitori })
        setModulo(daArticolo(aggiornato))
        setIniziale(daArticolo(aggiornato))
      }
      setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  async function cambiaAttivo(attivo: boolean) {
    if (!id || !articolo) return
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('articoli').update({ attivo }).eq('id', id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setLettura({ stato: 'pronto', articolo: { ...articolo, attivo }, fornitori })
    setEsito({
      tipo: 'ok',
      testo: attivo
        ? 'Articolo riattivato.'
        : 'Articolo disattivato: non compare nell\'elenco, salvo con "Mostra non attivi", e il terminale di magazzino non lo vede più. Movimenti e rapportini già registrati restano.',
    })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <p className="briciole">
          <Link to="/magazzino">Articoli</Link>
        </p>
        <IntestazionePagina titolo="Articolo" guida="uso/06-magazzino" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/magazzino">Torna al magazzino</Link>
        </p>
      </>
    )
  }

  const avvisi = articolo
    ? controlliArticolo({
        ...articolo,
        tipo: modulo.tipo,
        costo_acquisto: dati.costo_acquisto,
        prezzo_vendita: costoValido && ricaricoValido !== null && !Number.isNaN(ricaricoValido) ? 1 : null,
        fornitore_id: dati.fornitore_id,
        scorta_minima: dati.scorta_minima,
      })
    : []
  const fornitoriScelta = fornitori.filter((f) => f.attivo || f.id === modulo.fornitore)

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino">Articoli</Link>
      </p>
      <IntestazionePagina
        titolo={nuovo ? 'Nuovo articolo' : (articolo?.descrizione ?? 'Articolo')}
        sopra={articolo ? `${etichettaTipoArticolo(articolo.tipo)} · codice ${articolo.codice}` : undefined}
        guida="uso/06-magazzino"
      >
        {articolo && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            onClick={() => etichette.stampa([{ codice: articolo.codice, descrizione: articolo.descrizione }])}
          >
            Stampa etichetta
          </button>
        )}
        {articolo && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={inCorso}
            onClick={() => void cambiaAttivo(!articolo.attivo)}
          >
            {articolo.attivo ? 'Disattiva' : 'Riattiva'}
          </button>
        )}
      </IntestazionePagina>


      {unione && (
        <p className="messaggio messaggio--ok" role="status">
          {unione}
        </p>
      )}

      {articolo && !articolo.attivo && (
        <p className="messaggio messaggio--avviso">Articolo non attivo: si consulta ma non compare nell'elenco.</p>
      )}

      {!nuovo && avvisi.length > 0 && (
        <div className="messaggio messaggio--avviso avvisi">
          {avvisi.map((a) => (
            <p key={a.controllo}>{a.testo}</p>
          ))}
        </div>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati principali">
          <Campo
            etichetta="Codice"
            obbligatorio={nuovo ? undefined : 'obbligatorio'}
            aiuto={
              nuovo
                ? "Quello dell'etichetta. Se lo lasci vuoto l'app assegna il numero successivo, come le etichette di Levante"
                : "Quello stampato sull'etichetta e nel codice a barre"
            }
            valore={modulo.codice}
            onChange={(v) => cambia('codice', v)}
          />
          <label className="campo">
            <span>Tipo</span>
            <select value={modulo.tipo} onChange={(e) => cambia('tipo', e.target.value)}>
              {TIPI_ARTICOLO.map((t) => (
                <option key={t.valore} value={t.valore}>
                  {t.etichetta}
                </option>
              ))}
            </select>
            <small className="campo__aiuto">Una lavorazione, per esempio un carotaggio, si fattura ma non ha giacenza</small>
          </label>
          <Campo
            etichetta="Descrizione"
            obbligatorio="obbligatoria"
            largo
            valore={modulo.descrizione}
            onChange={(v) => cambia('descrizione', v)}
          />
          <Campo etichetta="Marca" valore={modulo.marca} onChange={(v) => cambia('marca', v)} />
          <label className="campo">
            <span>Unità di misura</span>
            <input list="unita-misura" value={modulo.unita} onChange={(e) => cambia('unita', e.target.value)} />
            <datalist id="unita-misura">
              {UNITA_MISURA.map((u) => (
                <option key={u.valore} value={u.valore}>
                  {u.etichetta}
                </option>
              ))}
            </datalist>
            <small className="campo__aiuto">pz, m, conf, coppia, kg. NR e PZ diventano pz, MT diventa m</small>
          </label>
          <label className="campo">
            <span>Fornitore abituale</span>
            <select value={modulo.fornitore} onChange={(e) => cambia('fornitore', e.target.value)}>
              <option value="">Nessuno</option>
              {fornitoriScelta.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.denominazione}
                  {f.attivo ? '' : ' (non attivo)'}
                </option>
              ))}
            </select>
            <small className="campo__aiuto">
              <Link to="/magazzino/fornitori">Elenco dei fornitori</Link>
            </small>
          </label>
        </Gruppo>

        <fieldset className="gruppo">
          <legend>Prezzi, IVA esclusa</legend>
          <div className="prezzi">
            <label className="campo">
              <span>Costo netto d'acquisto (€)</span>
              <input inputMode="decimal" value={modulo.costo} onChange={(e) => cambiaCosto(e.target.value)} />
              <small className="campo__aiuto">
                Quanto lo paghiamo al fornitore
                {articolo?.costo_aggiornato_il ? `, aggiornato il ${formattaData(articolo.costo_aggiornato_il)}` : ''}
              </small>
            </label>
            <label className="campo">
              <span>Ricarico (%)</span>
              <span className="campo-con-pulsante">
                <input
                  inputMode="decimal"
                  value={modulo.ricarico}
                  placeholder={predefinito === null ? 'Da decidere' : `${numeroInTesto(predefinito, 0, 4)} predefinito`}
                  onChange={(e) => cambiaRicarico(e.target.value)}
                />
                {modulo.ricarico.trim() !== '' && predefinito !== null && (
                  <button
                    type="button"
                    className="pulsante pulsante--secondario"
                    onClick={() => cambiaRicarico('')}
                    title={`Torna al ricarico predefinito del ${numeroInTesto(predefinito, 0, 4)}%`}
                  >
                    Predefinito
                  </button>
                )}
              </span>
              <small className="campo__aiuto">
                {modulo.ricarico.trim() === ''
                  ? predefinito === null
                    ? 'Vuoto: vale il ricarico predefinito, non ancora deciso nelle Impostazioni'
                    : `Vuoto: vale il predefinito delle Impostazioni, ${percentuale(predefinito)}`
                  : 'Ricarico proprio di questo articolo'}
              </small>
            </label>
            <label className="campo">
              <span>Prezzo di vendita (€)</span>
              <input inputMode="decimal" value={modulo.vendita} onChange={(e) => cambiaVendita(e.target.value)} />
              <small className="campo__aiuto">Se lo cambi si ricalcola il ricarico</small>
            </label>
          </div>
          {!costoValido && venditaScritta !== null && !Number.isNaN(venditaScritta) && (
            <p className="messaggio messaggio--avviso prezzi__nota">
              Scrivi il costo netto: il prezzo di vendita si ricava da costo e ricarico e senza costo non si salva.
            </p>
          )}
          <p className="testo-tenue prezzi__nota">
            Si salvano costo e ricarico: quando il costo cambia, il prezzo di vendita si aggiorna da solo con lo stesso ricarico.
          </p>
        </fieldset>

        {modulo.tipo === 'materiale' && (
          <Gruppo titolo="Magazzino">
            <Campo
              etichetta="Ubicazione"
              aiuto="Scaffale, gabbia o ripiano"
              valore={modulo.ubicazione}
              onChange={(v) => cambia('ubicazione', v)}
            />
            <Campo
              etichetta={`Scorta minima (${normalizzaUnita(modulo.unita) ?? 'pz'})`}
              aiuto="Sotto questa quantità l'articolo compare tra quelli da riordinare"
              inputMode="decimal"
              valore={modulo.scorta}
              onChange={(v) => cambia('scorta', v)}
            />
          </Gruppo>
        )}

        <Gruppo titolo="Altro">
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea rows={3} value={modulo.note} onChange={(e) => cambia('note', e.target.value)} />
          </label>
        </Gruppo>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? "Salva l'articolo" : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/magazzino" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {articolo?.creato_il && articolo.aggiornato_il && (
          <p className="testo-tenue">
            Creato il {formattaDataOra(articolo.creato_il)}, ultima modifica il {formattaDataOra(articolo.aggiornato_il)}.
          </p>
        )}
      </form>

      {etichette.elemento}

      {articolo && articolo.tipo === 'materiale' && (
        <CodiciFornitore key={`codici-${articolo.id}-${versione}`} articolo={articolo} fornitori={fornitori} />
      )}

      {articolo && articolo.tipo === 'materiale' && <CodiciProduttore key={`produttore-${articolo.id}-${versione}`} articolo={articolo} />}

      {articolo && <CodiciUniti key={`uniti-${articolo.id}-${versione}`} articolo={articolo} />}

      {articolo && articolo.tipo === 'materiale' && (
        <Giacenza
          key={`giacenza-${articolo.id}-${versione}`}
          articolo={articolo}
          onCambio={async () => {
            const aggiornato = await caricaArticolo(articolo.id)
            if (aggiornato) setLettura({ stato: 'pronto', articolo: aggiornato, fornitori })
          }}
        />
      )}

      {articolo && (
        <UnisciArticolo
          key={articolo.id}
          articolo={articolo}
          fornitori={fornitori}
          unito={(tieni, testo) => {
            window.scrollTo({ top: 0 })
            if (tieni === articolo.id) {
              setUnione(testo)
              setVersione((v) => v + 1)
              void caricaArticolo(articolo.id).then((aggiornato) => {
                if (!aggiornato) return
                setLettura({ stato: 'pronto', articolo: aggiornato, fornitori })
                setModulo(daArticolo(aggiornato))
                setIniziale(daArticolo(aggiornato))
              })
            } else naviga(`/magazzino/articoli/${tieni}`, { replace: true, state: { esito: testo } })
          }}
        />
      )}
    </>
  )
}

/** I codici con cui i fornitori chiamano l'articolo: servono ad abbinare le righe di bolle e fatture. */
function CodiciFornitore({ articolo, fornitori }: { articolo: Articolo; fornitori: FornitoreElenco[] }) {
  const [codici, setCodici] = useState<CodiceFornitore[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [fornitore, setFornitore] = useState(articolo.fornitore_id ?? '')
  const [codice, setCodice] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)
  const nomi = new Map(fornitori.map((f) => [f.id, f.denominazione]))

  useEffect(() => {
    caricaCodiciArticolo(articolo.id).then(setCodici, (e: Error) => setErrore(e.message))
  }, [articolo.id])

  async function aggiungi(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!fornitore) {
      setEsito({ tipo: 'errore', testo: 'Scegli il fornitore.' })
      return
    }
    setInCorso(true)
    setEsito(null)
    try {
      const nuovo = await aggiungiCodiceFornitore(articolo.id, fornitore, codice)
      setCodici((c) => [...(c ?? []), nuovo])
      setCodice('')
      setEsito({ tipo: 'ok', testo: `Codice ${nuovo.codice} aggiunto.` })
    } catch (e) {
      setEsito({ tipo: 'errore', testo: (e as Error).message })
    }
    setInCorso(false)
  }

  async function togli(c: CodiceFornitore) {
    setInCorso(true)
    setEsito(null)
    try {
      await eliminaCodiceFornitore(c.id)
      setCodici((elenco) => (elenco ?? []).filter((x) => x.id !== c.id))
      setEsito({ tipo: 'ok', testo: `Codice ${c.codice} tolto.` })
    } catch (e) {
      setEsito({ tipo: 'errore', testo: `Codice non tolto: ${(e as Error).message}` })
    }
    setInCorso(false)
  }

  return (
    <section className="scheda">
      <h2>Codici fornitore</h2>
      <p className="testo-tenue">
        Il codice con cui ogni fornitore chiama questo articolo, anche più di uno: con questi l'app riconosce l'articolo nelle
        bolle e nelle fatture. Per EDIF scrivi anche la marca, per esempio HIS 1234567. Spazi e maiuscole non contano. Se un
        fornitore lo vende a confezioni (per esempio 1 sf = 10 {articolo.unita_misura}), scrivilo con Confezione: l'app converte
        quantità e costi da sola.
      </p>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere i codici: {errore}
        </p>
      )}
      {codici === null && !errore && <Caricamento />}
      {codici && codici.length > 0 && (
        <div className="tabella-scorrevole">
          <table className="tabella tabella--compatta">
            <thead>
              <tr>
                <th>Fornitore</th>
                <th>Codice</th>
                <th>Confezione</th>
                <th>Ultimo acquisto</th>
                <th>
                  <span className="nascosto">Azioni</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {codici.map((c) => (
                <RigaCodiceFornitore
                  key={c.id}
                  codice={c}
                  fornitore={nomi.get(c.fornitore_id) ?? ''}
                  articolo={articolo}
                  inCorso={inCorso}
                  togli={() => void togli(c)}
                  salvato={(nuovo, testo) => {
                    setCodici((elenco) => (elenco ?? []).map((x) => (x.id === nuovo.id ? nuovo : x)))
                    setEsito({ tipo: 'ok', testo })
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {codici && codici.length === 0 && <p className="testo-tenue">Nessun codice fornitore.</p>}
      <form className="riga-aggiunta riga-aggiunta--inventario" onSubmit={(e) => void aggiungi(e)} noValidate>
        <label className="campo">
          <span>Fornitore</span>
          <select value={fornitore} onChange={(e) => setFornitore(e.target.value)}>
            <option value="">Scegli</option>
            {fornitori
              .filter((f) => f.attivo)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.denominazione}
                </option>
              ))}
          </select>
        </label>
        <label className="campo">
          <span>Codice del fornitore</span>
          <input value={codice} onChange={(e) => setCodice(e.target.value)} />
        </label>
        <button type="submit" className="pulsante pulsante--secondario" disabled={inCorso || !codice.trim()}>
          Aggiungi
        </button>
      </form>
      {esito && (
        <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
          {esito.testo}
        </p>
      )}
    </section>
  )
}

/** Marca e codice del produttore: uguali da qualsiasi fornitore, riconoscono l'articolo anche con un fornitore nuovo. */
function CodiciProduttore({ articolo }: { articolo: Articolo }) {
  const [codici, setCodici] = useState<CodiceProduttore[] | null>(null)
  const [marche, setMarche] = useState<string[]>([])
  const [errore, setErrore] = useState<string | null>(null)
  const [marca, setMarca] = useState('')
  const [codice, setCodice] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)

  useEffect(() => {
    caricaCodiciProduttoreArticolo(articolo.id).then(setCodici, (e: Error) => setErrore(e.message))
    // Le marche già usate, per scriverle sempre allo stesso modo. Se non si leggono si scrive a mano.
    caricaCodiciProduttore().then(
      (tutti) => setMarche(marcheNote(tutti)),
      () => setMarche([]),
    )
  }, [articolo.id])

  async function aggiungi(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setInCorso(true)
    setEsito(null)
    try {
      const nuovo = await aggiungiCodiceProduttore(articolo.id, marca, codice)
      setCodici((c) => [...(c ?? []), nuovo])
      setCodice('')
      setEsito({ tipo: 'ok', testo: `Codice produttore ${nuovo.marca} ${nuovo.codice} aggiunto.` })
    } catch (e) {
      setEsito({ tipo: 'errore', testo: (e as Error).message })
    }
    setInCorso(false)
  }

  async function togli(c: CodiceProduttore) {
    setInCorso(true)
    setEsito(null)
    try {
      await eliminaCodiceProduttore(c.id)
      setCodici((elenco) => (elenco ?? []).filter((x) => x.id !== c.id))
      setEsito({ tipo: 'ok', testo: `Codice produttore ${c.marca} ${c.codice} tolto.` })
    } catch (e) {
      setEsito({ tipo: 'errore', testo: `Codice non tolto: ${(e as Error).message}` })
    }
    setInCorso(false)
  }

  return (
    <section className="scheda">
      <h2>Codici produttore</h2>
      <p className="testo-tenue">
        Marca e codice con cui la casa produttrice chiama questo articolo (per esempio GEWISS GW44206): sono uguali da
        qualsiasi fornitore, così l'app riconosce l'articolo anche nella prima bolla o fattura di un fornitore nuovo. Quelli
        di EDIF si aggiungono da soli dai suoi codici, con la sigla della marca.
      </p>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere i codici produttore: {errore}
        </p>
      )}
      {codici === null && !errore && <Caricamento />}
      {codici && codici.length > 0 && (
        <table className="tabella tabella--compatta">
          <thead>
            <tr>
              <th>Marca</th>
              <th>Codice</th>
              <th>
                <span className="nascosto">Azioni</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {codici.map((c) => (
              <tr key={c.id}>
                <td>{c.marca}</td>
                <td className="codice">{c.codice}</td>
                <td>
                  <button type="button" className="collegamento" disabled={inCorso} onClick={() => void togli(c)}>
                    Togli
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {codici && codici.length === 0 && <p className="testo-tenue">Nessun codice produttore.</p>}
      <form className="riga-aggiunta riga-aggiunta--inventario" onSubmit={(e) => void aggiungi(e)} noValidate>
        <label className="campo">
          <span>Marca</span>
          <input value={marca} list={`marche-${articolo.id}`} placeholder="GEWISS" onChange={(e) => setMarca(e.target.value)} />
          <datalist id={`marche-${articolo.id}`}>
            {marche.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <label className="campo">
          <span>Codice del produttore</span>
          <input value={codice} onChange={(e) => setCodice(e.target.value)} />
        </label>
        <button type="submit" className="pulsante pulsante--secondario" disabled={inCorso || !codice.trim() || !marca.trim()}>
          Aggiungi
        </button>
      </form>
      {esito && (
        <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
          {esito.testo}
        </p>
      )}
    </section>
  )
}

interface PropsRigaCodice {
  codice: CodiceFornitore
  fornitore: string
  articolo: Articolo
  inCorso: boolean
  togli: () => void
  salvato: (codice: CodiceFornitore, testo: string) => void
}

/** Un codice del fornitore: confezione (1 sf = 10 pz) modificabile, descrizione del fornitore e ultimo acquisto. */
function RigaCodiceFornitore({ codice: c, fornitore, articolo, inCorso, togli, salvato }: PropsRigaCodice) {
  const [aperta, setAperta] = useState(false)
  const [unita, setUnita] = useState(c.unita_misura ?? '')
  const [fattore, setFattore] = useState(c.fattore === null ? '' : numeroInTesto(c.fattore, 0, 4))
  const [errore, setErrore] = useState<string | null>(null)
  const [salvataggio, setSalvataggio] = useState(false)
  const unitaArticolo = normalizzaUnita(articolo.unita_misura) ?? articolo.unita_misura

  function apri() {
    setUnita(c.unita_misura ?? '')
    setFattore(c.fattore === null ? '' : numeroInTesto(c.fattore, 0, 4))
    setErrore(null)
    setAperta(true)
  }

  async function salva(togliConfezione: boolean) {
    setErrore(null)
    let u: string | null = null
    let f: number | null = null
    if (!togliConfezione) {
      u = normalizzaUnita(unita)
      f = leggiNumero(fattore, false)
      if (!u) return setErrore('Scrivi l\'unità del fornitore, per esempio sf o conf.')
      if (u === unitaArticolo) return setErrore(`L'articolo è già in ${unitaArticolo}: la confezione serve solo se il fornitore vende in un'altra unità.`)
      if (f === null || !Number.isFinite(f) || f <= 0) return setErrore(`Scrivi quanti ${unitaArticolo} ci sono in 1 ${u}, per esempio 10.`)
    }
    setSalvataggio(true)
    try {
      const nuovo = await salvaConfezione(c.id, u, f)
      setAperta(false)
      salvato(
        nuovo,
        u && f
          ? `Codice ${c.codice}: 1 ${u} = ${numeroInTesto(f, 0, 4)} ${unitaArticolo}. Dalla prossima bolla o fattura l'app converte da sola.`
          : `Codice ${c.codice}: niente confezione, quantità e costi restano come sul documento.`,
      )
    } catch (e) {
      setErrore((e as Error).message)
    }
    setSalvataggio(false)
  }

  return (
    <>
      <tr>
        <td>{fornitore}</td>
        <td>
          <span className="codice">{c.codice}</span>
          {c.descrizione && <span className="sotto testo-tenue">{c.descrizione}</span>}
        </td>
        <td className="non-a-capo">
          {c.unita_misura && c.fattore ? `1 ${c.unita_misura} = ${numeroInTesto(c.fattore, 0, 4)} ${unitaArticolo}` : <span className="testo-tenue">No</span>}
        </td>
        <td>
          {c.ultimo_acquisto && formattaData(c.ultimo_acquisto)}
          {c.ultimo_costo !== null && c.ultimo_costo_il && (
            <span className="sotto testo-tenue">
              {euro(c.ultimo_costo)} a {unitaArticolo}, fattura del {formattaData(c.ultimo_costo_il)}
            </span>
          )}
        </td>
        <td className="non-a-capo">
          <button type="button" className="collegamento" disabled={inCorso || salvataggio} onClick={aperta ? () => setAperta(false) : apri}>
            {aperta ? 'Chiudi' : 'Confezione'}
          </button>{' '}
          <button type="button" className="collegamento" disabled={inCorso || salvataggio} onClick={togli}>
            Togli
          </button>
        </td>
      </tr>
      {aperta && (
        <tr>
          <td colSpan={5}>
            <div className="conversione-unita">
              <p>
                Se {fornitore || 'il fornitore'} vende questo articolo in un'altra unità, scrivi quale e quante {unitaArticolo} ci sono in
                una. Caricando bolle e fatture con il codice {c.codice}, le quantità si moltiplicano e i costi si dividono per questo numero.
              </p>
              <div className="filtri">
                <label className="campo campo--fattore">
                  <span>Unità del fornitore</span>
                  <input value={unita} placeholder="sf" onChange={(e) => setUnita(e.target.value)} />
                </label>
                <label className="campo campo--fattore">
                  <span>Quanti {unitaArticolo} in una</span>
                  <input inputMode="decimal" value={fattore} placeholder="10" onChange={(e) => setFattore(e.target.value)} />
                </label>
              </div>
              {errore && (
                <p className="campo__errore" role="alert">
                  {errore}
                </p>
              )}
              <div className="azioni">
                <button type="button" className="pulsante pulsante--primario" disabled={salvataggio} onClick={() => void salva(false)}>
                  {salvataggio ? 'Un momento' : 'Salva la confezione'}
                </button>
                {c.fattore !== null && (
                  <button type="button" className="pulsante pulsante--secondario" disabled={salvataggio} onClick={() => void salva(true)}>
                    Togli la confezione
                  </button>
                )}
                <button type="button" className="collegamento" disabled={salvataggio} onClick={() => setAperta(false)}>
                  Annulla
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

/** Giacenza calcolata, inventario a mano e storico dei movimenti. */
function Giacenza({ articolo, onCambio }: { articolo: Articolo; onCambio: () => Promise<void> }) {
  const [movimenti, setMovimenti] = useState<Movimento[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [contata, setContata] = useState('')
  const [nota, setNota] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)
  const giacenza = articolo.giacenza ?? 0

  const leggiMovimenti = useCallback(() => {
    caricaMovimenti(articolo.id).then(setMovimenti, (e: Error) => setErrore(e.message))
  }, [articolo.id])

  useEffect(leggiMovimenti, [leggiMovimenti])

  async function registra(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const quantita = leggiNumero(contata, false)
    if (quantita === null || Number.isNaN(quantita) || quantita < 0) {
      setEsito({ tipo: 'errore', testo: 'Scrivi la quantità contata, per esempio 12 o 7,5.' })
      return
    }
    setInCorso(true)
    setEsito(null)
    try {
      const differenza = await registraInventario(articolo.id, giacenza, quantita, nota.trim() || null)
      setContata('')
      setNota('')
      setEsito({
        tipo: 'ok',
        testo:
          differenza === 0
            ? 'La quantità contata coincide con la giacenza: nessuna correzione.'
            : `Giacenza corretta di ${differenza > 0 ? '+' : ''}${numeroInTesto(differenza, 0, 3)} ${articolo.unita_misura}.`,
      })
      await onCambio()
      leggiMovimenti()
    } catch (e) {
      setEsito({ tipo: 'errore', testo: `Inventario non registrato: ${(e as Error).message}` })
    }
    setInCorso(false)
  }

  return (
    <section className="scheda">
      <h2>Giacenza e movimenti</h2>
      <div className="cifre">
        <div className={giacenza < 0 ? 'cifra cifra--forte' : 'cifra'}>
          <span className="cifra__etichetta">Giacenza calcolata</span>
          <span className="cifra__valore">
            {numeroInTesto(giacenza, 0, 3)} {articolo.unita_misura}
          </span>
        </div>
        <div className="cifra">
          <span className="cifra__etichetta">Scorta minima</span>
          <span className="cifra__valore">
            {articolo.scorta_minima === null ? 'Non indicata' : `${numeroInTesto(articolo.scorta_minima, 0, 3)} ${articolo.unita_misura}`}
          </span>
        </div>
        <div className="cifra">
          <span className="cifra__etichetta">Valore al costo</span>
          <span className="cifra__valore">{articolo.costo_acquisto === null ? '' : euro(Math.max(giacenza, 0) * articolo.costo_acquisto)}</span>
        </div>
      </div>

      <form className="riga-aggiunta riga-aggiunta--inventario" onSubmit={(e) => void registra(e)} noValidate>
        <label className="campo">
          <span>Quantità contata ({articolo.unita_misura})</span>
          <input inputMode="decimal" value={contata} onChange={(e) => setContata(e.target.value)} />
        </label>
        <label className="campo">
          <span>Nota, facoltativa</span>
          <input value={nota} placeholder="Per esempio: inventario di fine anno" onChange={(e) => setNota(e.target.value)} />
        </label>
        <button type="submit" className="pulsante pulsante--secondario" disabled={inCorso || !contata.trim()}>
          {inCorso ? 'Registrazione in corso' : 'Registra inventario'}
        </button>
      </form>
      <p className="testo-tenue">
        La giacenza non si scrive a mano: si calcola da inventari, uscite e rientri del terminale, carichi da bolla (anche
        quelle consegnate in cantiere) e materiale preso da una bolla e scritto sul rapportino. Con la quantità contata
        l'app registra la differenza come movimento d'inventario.
      </p>
      {esito && (
        <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
          {esito.testo}
        </p>
      )}

      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere i movimenti: {errore}
        </p>
      )}
      {movimenti === null && !errore && <Caricamento />}
      {movimenti && movimenti.length === 0 && <p className="testo-tenue">Nessun movimento registrato.</p>}
      {movimenti && movimenti.length > 0 && (
        <div className="tabella-scorrevole">
          <table className="tabella tabella--compatta">
            <thead>
              <tr>
                <th>Data</th>
                <th>Movimento</th>
                <th className="numero">Quantità</th>
                <th>Lavoro</th>
                <th>Chi e note</th>
              </tr>
            </thead>
            <tbody>
              {movimenti.map((m) => (
                <tr key={`${m.tipo}-${m.id}`}>
                  <td className="non-a-capo">{m.quando.length === 10 ? formattaData(m.quando) : formattaDataOra(m.quando)}</td>
                  <td>
                    {m.rapportino ? (
                      <Link to={`/rapportini/${m.rapportino}`}>Uscita da rapportino</Link>
                    ) : m.operazione ? (
                      <Link to={`/magazzino/uscite/${m.operazione}`}>{ETICHETTE_MOVIMENTO[m.tipo]}</Link>
                    ) : (
                      ETICHETTE_MOVIMENTO[m.tipo]
                    )}
                  </td>
                  <td className="numero non-a-capo">
                    {m.quantita > 0 ? '+' : ''}
                    {numeroInTesto(m.quantita, 0, 3)}
                  </td>
                  <td>
                    {m.lavoro ? (
                      <Link to={`/lavori/${m.lavoro.id}`}>{[m.lavoro.codice, m.lavoro.titolo].filter(Boolean).join(' ')}</Link>
                    ) : (
                      m.daAssegnare && <span className="etichetta etichetta--attesa">Da assegnare: {m.daAssegnare}</span>
                    )}
                  </td>
                  <td>
                    {m.bolla && (
                      <>
                        <Link to={`/magazzino/bolle-caricate/${m.bolla.id}`}>Bolla {m.bolla.numero}</Link>
                        {m.note && ' '}
                      </>
                    )}
                    {[m.chi, m.note].filter(Boolean).join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

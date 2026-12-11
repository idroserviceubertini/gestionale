import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Campo, Gruppo } from '../componenti/Modulo'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  emailValida,
  normalizzaEmail,
  normalizzaPartitaIva,
  normalizzaTelefono,
  partitaIvaValida,
  pulisciTesto,
} from '../lib/clienti'
import { formattaDataOra } from '../lib/formato'
import { caricaFornitori, chiaveFornitore, unisciFornitori, type Fornitore, type FornitoreElenco } from '../lib/fornitori'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Modulo {
  denominazione: string
  partita_iva: string
  telefono: string
  email: string
  note: string
  /** I suoi codici cominciano con la sigla della marca (EDIF): diventano anche codici produttore. */
  codici_con_marca: boolean
}

const MODULO_VUOTO: Modulo = { denominazione: '', partita_iva: '', telefono: '', email: '', note: '', codici_con_marca: false }

function daFornitore(f: Fornitore): Modulo {
  return {
    denominazione: f.denominazione,
    partita_iva: f.partita_iva ?? '',
    telefono: f.telefono ?? '',
    email: f.email ?? '',
    note: f.note ?? '',
    codici_con_marca: f.codici_con_marca,
  }
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; fornitore: Fornitore | null; articoli: number; altri: FornitoreElenco[] }
  | { stato: 'errore'; messaggio: string }

export function FornitoreScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const statoArrivo = posizione.state as { salvato?: boolean; esito?: string } | null
  const appenaCreato = statoArrivo?.salvato === true
  const [lettura, setLettura] = useState<Lettura>(
    nuovo ? { stato: 'pronto', fornitore: null, articoli: 0, altri: [] } : { stato: 'caricamento' },
  )
  const [letture, setLetture] = useState(0)
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  const [iniziale, setIniziale] = useState<Modulo>(MODULO_VUOTO)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreato ? { tipo: 'ok', testo: 'Fornitore salvato.' } : statoArrivo?.esito ? { tipo: 'ok', testo: statoArrivo.esito } : null,
  )

  useEffect(() => {
    if (nuovo) {
      setLettura({ stato: 'pronto', fornitore: null, articoli: 0, altri: [] })
      setModulo(MODULO_VUOTO)
      setIniziale(MODULO_VUOTO)
      return
    }
    let attivo = true
    setLettura({ stato: 'caricamento' })
    caricaFornitori().then(
      (fornitori) => {
        if (!attivo) return
        const trovato = fornitori.find((f) => f.id === id)
        if (!trovato) return setLettura({ stato: 'errore', messaggio: 'Fornitore non trovato.' })
        const { articoli, ...fornitore } = trovato
        setLettura({ stato: 'pronto', fornitore, articoli, altri: fornitori.filter((f) => f.id !== id) })
        setModulo(daFornitore(fornitore))
        setIniziale(daFornitore(fornitore))
      },
      (errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }),
    )
    return () => {
      attivo = false
    }
  }, [id, nuovo, letture])

  // Dopo l'unione con un altro fornitore si arriva qui con l'esito (la pagina può essere la stessa, con un altro id).
  useEffect(() => {
    if (statoArrivo?.esito) setEsito({ tipo: 'ok', testo: statoArrivo.esito })
  }, [posizione.key])

  const modificato = (Object.keys(MODULO_VUOTO) as (keyof Modulo)[]).some((c) => modulo[c] !== iniziale[c])
  useAvvisoUscita(modificato)

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  const dati = {
    denominazione: pulisciTesto(modulo.denominazione) ?? '',
    partita_iva: normalizzaPartitaIva(modulo.partita_iva),
    telefono: normalizzaTelefono(modulo.telefono),
    email: normalizzaEmail(modulo.email),
    note: modulo.note.trim() || null,
    codici_con_marca: modulo.codici_con_marca,
  }
  const avvisi = [
    ...(dati.partita_iva && !partitaIvaValida(dati.partita_iva) ? ['Partita IVA non valida.'] : []),
    ...(dati.email && !emailValida(dati.email) ? ['Email non valida.'] : []),
  ]

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!dati.denominazione) return setEsito({ tipo: 'errore', testo: 'Il nome del fornitore è obbligatorio.' })
    setInCorso(true)
    setEsito(null)
    try {
      const altri = await caricaFornitori()
      const doppione = altri.find((f) => f.id !== id && chiaveFornitore(f.denominazione) === chiaveFornitore(dati.denominazione))
      if (doppione) {
        setEsito({ tipo: 'errore', testo: `C'è già il fornitore "${doppione.denominazione}": usa quello.` })
        setInCorso(false)
        return
      }
      if (nuovo) {
        const { data, error } = await supabase.from('fornitori').insert(dati).select('id').single()
        if (error) throw new Error(error.message)
        setIniziale(modulo)
        naviga(`/magazzino/fornitori/${data.id}`, { replace: true, state: { salvato: true } })
        return
      }
      const { data, error } = await supabase.from('fornitori').update(dati).eq('id', id).select('*').single()
      if (error) throw new Error(error.message)
      setLettura({
        stato: 'pronto',
        fornitore: data,
        articoli: lettura.stato === 'pronto' ? lettura.articoli : 0,
        altri: lettura.stato === 'pronto' ? lettura.altri : [],
      })
      setModulo(daFornitore(data))
      setIniziale(daFornitore(data))
      setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  async function cambiaAttivo(attivo: boolean) {
    if (!id || lettura.stato !== 'pronto' || !lettura.fornitore) return
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase.from('fornitori').update({ attivo }).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setLettura({ ...lettura, fornitore: data })
    setEsito({
      tipo: 'ok',
      testo: attivo ? 'Fornitore riattivato.' : 'Fornitore disattivato: non si propone più nelle schede. Articoli e bolle restano collegati.',
    })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Fornitore" guida="uso/06-magazzino" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/magazzino/fornitori">Torna ai fornitori</Link>
        </p>
      </>
    )
  }

  const fornitore = lettura.fornitore

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino/fornitori">Fornitori</Link>
      </p>
      <IntestazionePagina titolo={nuovo ? 'Nuovo fornitore' : (fornitore?.denominazione ?? 'Fornitore')} guida="uso/06-magazzino">
        {fornitore && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={inCorso}
            onClick={() => void cambiaAttivo(!fornitore.attivo)}
          >
            {fornitore.attivo ? 'Disattiva' : 'Riattiva'}
          </button>
        )}
      </IntestazionePagina>


      {fornitore && !fornitore.attivo && <p className="messaggio messaggio--avviso">Fornitore non attivo.</p>}
      {avvisi.length > 0 && (
        <div className="messaggio messaggio--avviso avvisi">
          {avvisi.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati del fornitore">
          <Campo
            etichetta="Nome"
            obbligatorio="obbligatorio"
            valore={modulo.denominazione}
            onChange={(v) => cambia('denominazione', v)}
          />
          <Campo etichetta="Partita IVA" valore={modulo.partita_iva} onChange={(v) => cambia('partita_iva', v)} />
          <Campo etichetta="Telefono" tipo="tel" valore={modulo.telefono} onChange={(v) => cambia('telefono', v)} />
          <Campo etichetta="Email" tipo="email" valore={modulo.email} onChange={(v) => cambia('email', v)} />
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea
              rows={3}
              value={modulo.note}
              placeholder="Per esempio: agente di zona, giorni di consegna, sconti concordati"
              onChange={(e) => cambia('note', e.target.value)}
            />
          </label>
          <label className="spunta campo--largo">
            <input
              type="checkbox"
              checked={modulo.codici_con_marca}
              onChange={(e) => cambia('codici_con_marca', e.target.checked)}
            />
            I suoi codici cominciano con la sigla della marca, come EDIF ("GEW GW44206"): ogni codice imparato diventa anche un
            codice produttore, che riconosce l'articolo con gli altri fornitori
          </label>
        </Gruppo>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva il fornitore' : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/magazzino/fornitori" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {fornitore && (
          <p className="testo-tenue">
            {lettura.articoli > 0 ? (
              <>
                È il fornitore abituale di <Link to={`/magazzino?fornitore=${fornitore.id}`}>{lettura.articoli} articoli</Link>.
              </>
            ) : (
              'Non è ancora il fornitore abituale di nessun articolo.'
            )}{' '}
            Creato il {formattaDataOra(fornitore.creato_il)}, ultima modifica il {formattaDataOra(fornitore.aggiornato_il)}.
          </p>
        )}
      </form>

      {fornitore && lettura.altri.length > 0 && (
        <UnisciFornitore
          fornitore={fornitore}
          altri={lettura.altri}
          unito={(tieni, testo) => {
            if (tieni === fornitore.id) {
              setEsito({ tipo: 'ok', testo })
              setLetture((n) => n + 1)
            } else naviga(`/magazzino/fornitori/${tieni}`, { replace: true, state: { esito: testo } })
          }}
        />
      )}
    </>
  )
}

interface PropsUnisci {
  fornitore: Fornitore
  altri: FornitoreElenco[]
  unito: (tieni: string, testo: string) => void
}

/**
 * Un fornitore creato due volte per sbaglio: si sceglie l'altro e quale nome tenere. Resta la scheda con quel nome e
 * prende tutto dall'altra (articoli, codici fornitore, bolle, righe da abbinare); l'altra si elimina.
 */
function UnisciFornitore({ fornitore, altri, unito }: PropsUnisci) {
  const [altroId, setAltroId] = useState('')
  const [tieniId, setTieniId] = useState('')
  const [conferma, setConferma] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const altro = altri.find((f) => f.id === altroId) ?? null
  const tieni = tieniId === fornitore.id ? fornitore : tieniId === altro?.id ? altro : null
  const togli = tieni && altro ? (tieni.id === fornitore.id ? altro : fornitore) : null

  function scegliAltro(id: string) {
    setAltroId(id)
    setTieniId('')
    setConferma(false)
    setErrore(null)
  }

  async function unisci() {
    if (!tieni || !togli) return
    setInCorso(true)
    setErrore(null)
    try {
      const n = await unisciFornitori(tieni.id, togli.id, tieni.denominazione)
      const quanti = (q: number, uno: string, tanti: string) => (q === 1 ? `1 ${uno}` : `${q} ${tanti}`)
      const passati = [
        n.articoli && quanti(n.articoli, 'articolo', 'articoli'),
        n.codici && quanti(n.codici, 'codice fornitore', 'codici fornitore'),
        n.bolle && quanti(n.bolle, 'bolla', 'bolle'),
        n.righe && quanti(n.righe, 'riga da abbinare', 'righe da abbinare'),
      ].filter(Boolean)
      unito(
        tieni.id,
        `Fornitori uniti: ${togli.denominazione} non c'è più e resta ${tieni.denominazione}.` +
          (passati.length > 0 ? ` Passati: ${passati.join(', ')}.` : '') +
          (n.codici_doppi > 0
            ? ` ${quanti(n.codici_doppi, 'codice era', 'codici erano')} già in tutti e due: vale quello di ${tieni.denominazione}.`
            : ''),
      )
      setAltroId('')
      setTieniId('')
      setConferma(false)
    } catch (e) {
      setErrore(`Fornitori non uniti: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  return (
    <section className="scheda modulo-cliente unisci-fornitore">
      <h2>Unisci a un altro fornitore</h2>
      <p className="testo-tenue">
        Se questo fornitore è lo stesso di un altro, creato due volte per sbaglio, uniscili: articoli, codici fornitore, bolle e
        righe da abbinare passano al fornitore che resta, e l'altro sparisce. Partita IVA, telefono, email e note si tengono
        se ci sono in uno dei due.
      </p>
      <label className="campo">
        <span>L'altro fornitore</span>
        <select value={altroId} onChange={(e) => scegliAltro(e.target.value)} disabled={inCorso}>
          <option value="">Scegli</option>
          {altri.map((f) => (
            <option key={f.id} value={f.id}>
              {f.denominazione}
              {f.partita_iva ? ` (P. IVA ${f.partita_iva})` : ''}
              {f.attivo ? '' : ' (non attivo)'}
            </option>
          ))}
        </select>
      </label>
      {altro && (
        <fieldset className="campo unisci-fornitore__nome">
          <legend>Nome da tenere</legend>
          {[fornitore, altro].map((f) => (
            <label key={f.id} className="spunta">
              <input
                type="radio"
                name="nome-da-tenere"
                checked={tieniId === f.id}
                onChange={() => {
                  setTieniId(f.id)
                  setConferma(false)
                }}
                disabled={inCorso}
              />
              {f.denominazione}
            </label>
          ))}
        </fieldset>
      )}
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}
      {tieni && togli && !conferma && (
        <div className="modulo-cliente__azioni">
          <button type="button" className="pulsante pulsante--secondario" onClick={() => setConferma(true)} disabled={inCorso}>
            Unisci i fornitori
          </button>
        </div>
      )}
      {tieni && togli && conferma && (
        <div className="messaggio messaggio--avviso">
          <p>
            <strong>{togli.denominazione}</strong> sparisce e tutto passa a <strong>{tieni.denominazione}</strong>. Non si può
            annullare: confermi?
          </p>
          <div className="modulo-cliente__azioni">
            <button type="button" className="pulsante pulsante--primario" onClick={() => void unisci()} disabled={inCorso}>
              {inCorso ? 'Unione in corso' : 'Sì, unisci'}
            </button>
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setConferma(false)} disabled={inCorso}>
              Annulla
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

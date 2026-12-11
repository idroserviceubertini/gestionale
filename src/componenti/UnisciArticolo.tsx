import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  caricaArticoli,
  caricaCodiciUniti,
  eliminaCodiceUnito,
  euro,
  normalizzaUnita,
  numeroInTesto,
  unisciArticoli,
  type Articolo,
  type CodiceUnito,
} from '../lib/articoli'
import { caricaCodiciFornitore, codiciPerArticolo, type CodiceFornitore } from '../lib/codiciFornitore'
import { formattaData } from '../lib/formato'
import type { FornitoreElenco } from '../lib/fornitori'
import { indiceSomiglianza, piuSimili } from '../lib/somiglianza'
import { Caricamento } from './SchermataSemplice'

const MASSIMO_RISULTATI = 8

/** Le etichette dei doppioni uniti a questo articolo: valgono ancora e portano qui. */
export function CodiciUniti({ articolo }: { articolo: Articolo }) {
  const [codici, setCodici] = useState<CodiceUnito[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)

  useEffect(() => {
    caricaCodiciUniti(articolo.id).then(setCodici, (e: Error) => setErrore(e.message))
  }, [articolo.id])

  async function togli(c: CodiceUnito) {
    setInCorso(true)
    setEsito(null)
    try {
      await eliminaCodiceUnito(c.id)
      setCodici((elenco) => (elenco ?? []).filter((x) => x.id !== c.id))
      setEsito({ tipo: 'ok', testo: `Codice ${c.codice} tolto: le etichette con questo codice non si leggono più.` })
    } catch (e) {
      setEsito({ tipo: 'errore', testo: `Codice non tolto: ${(e as Error).message}` })
    }
    setInCorso(false)
  }

  if (errore)
    return (
      <p className="messaggio messaggio--errore" role="alert">
        Impossibile leggere i codici degli articoli uniti: {errore}
      </p>
    )
  if (!codici || codici.length === 0) return null
  return (
    <section className="scheda">
      <h2>Etichette di articoli uniti</h2>
      <p className="testo-tenue">
        Articoli doppi uniti a questo: le loro etichette valgono ancora, il terminale le legge come questo articolo. Quando le
        hai sostituite con quella di questo articolo puoi togliere il codice vecchio.
      </p>
      <table className="tabella tabella--compatta">
        <thead>
          <tr>
            <th>Era</th>
            <th>Codice</th>
            <th>Unito il</th>
            <th>
              <span className="nascosto">Azioni</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {codici.map((c) => (
            <tr key={c.id}>
              <td>{c.descrizione}</td>
              <td className="codice">{c.codice}</td>
              <td className="non-a-capo">{formattaData(c.unito_il)}</td>
              <td>
                <button type="button" className="collegamento" disabled={inCorso} onClick={() => void togli(c)}>
                  Togli
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {esito && (
        <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
          {esito.testo}
        </p>
      )}
    </section>
  )
}

interface PropsUnisci {
  articolo: Articolo
  fornitori: FornitoreElenco[]
  /** Unione fatta: l'articolo che resta e il messaggio da mostrare. */
  unito: (tieni: string, testo: string) => void
}

type Dati = { articoli: Articolo[]; codici: CodiceFornitore[] }

const quanti = (q: number, uno: string, tanti: string) => (q === 1 ? `1 ${uno}` : `${q} ${tanti}`)

/**
 * Un articolo creato due volte (da Levante e da una bolla, o con due descrizioni): si cerca l'altro tra i simili o per
 * codice e descrizione, si sceglie quale tenere e si uniscono. Resta il codice dell'articolo tenuto; quello dell'altro
 * continua a valere sulle etichette.
 */
export function UnisciArticolo({ articolo, fornitori, unito }: PropsUnisci) {
  const [aperto, setAperto] = useState(false)
  const [dati, setDati] = useState<Dati | null>(null)
  const [erroreLettura, setErroreLettura] = useState<string | null>(null)
  const [cerca, setCerca] = useState('')
  const [altroId, setAltroId] = useState('')
  const [tieniId, setTieniId] = useState('')
  const [conferma, setConferma] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const nomiFornitori = useMemo(() => new Map(fornitori.map((f) => [f.id, f.denominazione])), [fornitori])

  function apri() {
    setAperto(true)
    if (dati) return
    setErroreLettura(null)
    Promise.all([caricaArticoli(), caricaCodiciFornitore()]).then(
      ([articoli, codici]) => setDati({ articoli, codici }),
      (e: Error) => setErroreLettura(e.message),
    )
  }

  const codiciDi = useMemo(() => (dati ? codiciPerArticolo(dati.codici) : new Map<string, CodiceFornitore[]>()), [dati])

  // Gli articoli più simili a questo, dello stesso tipo: i doppioni più probabili.
  const simili = useMemo(() => {
    if (!dati || articolo.tipo !== 'materiale') return []
    const indice = indiceSomiglianza(dati.articoli, dati.codici)
    const testo = [articolo.descrizione, articolo.marca ?? '', ...(codiciDi.get(articolo.id) ?? []).map((c) => c.codice)].join(' ')
    return piuSimili(testo, indice, 0.35, MASSIMO_RISULTATI + 1)
      .filter((s) => s.articolo.id !== articolo.id)
      .slice(0, 5)
  }, [dati, articolo, codiciDi])

  const trovati = useMemo(() => {
    const parole = cerca.toLowerCase().split(/\s+/).filter(Boolean)
    if (!dati || parole.join('').length < 2) return []
    return dati.articoli
      .filter((a) => a.id !== articolo.id)
      .filter((a) => {
        const testo = `${a.codice} ${a.descrizione} ${a.marca ?? ''} ${(codiciDi.get(a.id) ?? []).map((c) => c.codice).join(' ')}`.toLowerCase()
        return parole.every((p) => testo.includes(p))
      })
      .slice(0, MASSIMO_RISULTATI)
  }, [dati, cerca, articolo.id, codiciDi])

  const altro = dati?.articoli.find((a) => a.id === altroId) ?? null
  const tieni = tieniId === articolo.id ? articolo : tieniId === altro?.id ? altro : null
  const togli = tieni && altro ? (tieni.id === articolo.id ? altro : articolo) : null
  const unitaDiverse = altro !== null && normalizzaUnita(altro.unita_misura) !== normalizzaUnita(articolo.unita_misura)
  const tipiDiversi = altro !== null && altro.tipo !== articolo.tipo
  const bloccato = unitaDiverse || tipiDiversi

  function scegli(id: string) {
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
      const n = await unisciArticoli(tieni.id, togli.id)
      const passati = [
        n.movimenti && quanti(n.movimenti, 'movimento', 'movimenti'),
        n.bolle && quanti(n.bolle, 'riga di bolla', 'righe di bolla'),
        n.rapportini && quanti(n.rapportini, 'riga di rapportino', 'righe di rapportino'),
        n.extra && quanti(n.extra, 'extra', 'extra'),
        n.codici && quanti(n.codici, 'codice fornitore', 'codici fornitore'),
        n.produttore && quanti(n.produttore, 'codice produttore', 'codici produttore'),
        n.righe && quanti(n.righe, 'riga abbinata', 'righe abbinate'),
      ].filter(Boolean)
      unito(
        tieni.id,
        `Articoli uniti: resta ${tieni.codice} ${tieni.descrizione}.` +
          (passati.length > 0 ? ` Passati: ${passati.join(', ')}.` : '') +
          (n.costo_preso ? ` Il costo è quello dell'altro articolo, più recente.` : '') +
          ` Le etichette con il codice ${n.codice_unito} valgono ancora per questo articolo.`,
      )
      setAltroId('')
      setTieniId('')
      setConferma(false)
      setCerca('')
      setDati(null)
      setAperto(false)
    } catch (e) {
      setErrore(`Articoli non uniti: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  function sceltaArticolo(a: Articolo, nota?: string) {
    return (
      <li key={a.id}>
        <button type="button" className={a.id === altroId ? 'scelto' : undefined} onClick={() => scegli(a.id)} disabled={inCorso}>
          <span className="forte">{a.descrizione}</span>
          <span className="sotto">
            {a.codice}, {a.unita_misura}
            {a.tipo === 'materiale' ? `, giacenza ${numeroInTesto(a.giacenza ?? 0, 0, 3)}` : ', lavorazione'}
            {a.attivo ? '' : ', non attivo'}
            {nota ? ` · ${nota}` : ''}
          </span>
        </button>
      </li>
    )
  }

  const righeConfronto: { etichetta: string; valore: (a: Articolo) => string }[] = [
    { etichetta: 'Codice', valore: (a) => a.codice },
    { etichetta: 'Descrizione', valore: (a) => a.descrizione },
    { etichetta: 'Unità', valore: (a) => a.unita_misura },
    { etichetta: 'Giacenza', valore: (a) => (a.tipo === 'materiale' ? `${numeroInTesto(a.giacenza ?? 0, 0, 3)} ${a.unita_misura}` : 'Lavorazione') },
    {
      etichetta: 'Costo netto',
      valore: (a) => (a.costo_acquisto === null ? '' : `${euro(a.costo_acquisto)}${a.costo_aggiornato_il ? ` al ${formattaData(a.costo_aggiornato_il)}` : ''}`),
    },
    { etichetta: 'Marca', valore: (a) => a.marca ?? '' },
    { etichetta: 'Fornitore abituale', valore: (a) => (a.fornitore_id ? (nomiFornitori.get(a.fornitore_id) ?? '') : '') },
    { etichetta: 'Codici fornitore', valore: (a) => (codiciDi.get(a.id) ?? []).map((c) => c.codice).join(', ') },
    { etichetta: 'Stato', valore: (a) => (a.attivo ? 'Attivo' : 'Non attivo') },
  ]

  return (
    <section className="scheda modulo-cliente unisci-fornitore unisci-articolo">
      <h2>Unisci a un altro articolo</h2>
      <p className="testo-tenue">
        Se questo articolo è lo stesso di un altro, creato due volte (per esempio da Levante e da una bolla), uniscili:
        giacenza, movimenti, bolle, rapportini e codici fornitore passano all'articolo che tieni, e l'altro sparisce. Le
        etichette dell'altro continuano a valere: il terminale le legge come l'articolo che resta.
      </p>
      {!aperto && (
        <div className="modulo-cliente__azioni">
          <button type="button" className="pulsante pulsante--secondario" onClick={apri}>
            Cerca il doppione
          </button>
        </div>
      )}
      {aperto && erroreLettura && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere gli articoli: {erroreLettura}
        </p>
      )}
      {aperto && !dati && !erroreLettura && <Caricamento />}
      {aperto && dati && (
        <>
          {simili.length > 0 && (
            <div className="campo campo--largo">
              <span>I più simili</span>
              <ul className="scelta-cliente__risultati">
                {simili.map((s) => sceltaArticolo(s.articolo, `in comune: ${s.somiglianza.comuni.slice(0, 4).join(', ')}`))}
              </ul>
            </div>
          )}
          <label className="campo campo--largo">
            <span>Cerca l'altro articolo</span>
            <input
              value={cerca}
              placeholder="Codice, descrizione, marca o codice fornitore"
              autoComplete="off"
              onChange={(e) => setCerca(e.target.value)}
              disabled={inCorso}
            />
          </label>
          {trovati.length > 0 && <ul className="scelta-cliente__risultati">{trovati.map((a) => sceltaArticolo(a))}</ul>}
          {cerca.trim().length >= 2 && trovati.length === 0 && <p className="testo-tenue">Nessun articolo trovato.</p>}
        </>
      )}

      {altro && (
        <>
          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta">
              <thead>
                <tr>
                  <th>
                    <span className="nascosto">Dato</span>
                  </th>
                  <th>Questo articolo</th>
                  <th>
                    <Link to={`/magazzino/articoli/${altro.id}`} target="_blank" rel="noreferrer">
                      L'altro articolo
                    </Link>
                  </th>
                </tr>
              </thead>
              <tbody>
                {righeConfronto.map((r) => (
                  <tr key={r.etichetta}>
                    <th scope="row">{r.etichetta}</th>
                    <td>{r.valore(articolo)}</td>
                    <td>{r.valore(altro)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {bloccato ? (
            <p className="messaggio messaggio--avviso">
              {tipiDiversi
                ? 'Un materiale e una lavorazione non si uniscono.'
                : `Unità diverse (${articolo.unita_misura} e ${altro.unita_misura}): le giacenze non si possono sommare. Se sono davvero lo stesso articolo, correggi prima l'unità e le quantità di uno dei due.`}
            </p>
          ) : (
            <fieldset className="campo unisci-fornitore__nome">
              <legend>Quale tenere</legend>
              {[articolo, altro].map((a) => (
                <label key={a.id} className="spunta">
                  <input
                    type="radio"
                    name="articolo-da-tenere"
                    checked={tieniId === a.id}
                    onChange={() => {
                      setTieniId(a.id)
                      setConferma(false)
                    }}
                    disabled={inCorso}
                  />
                  {a.id === articolo.id ? 'Questo' : "L'altro"}, codice {a.codice}
                </label>
              ))}
              <small className="campo__aiuto">
                Restano codice, descrizione e ricarico di quello che tieni; il costo è il più recente dei due; marca, fornitore,
                ubicazione e scorta minima si prendono dall'altro se mancano.
              </small>
            </fieldset>
          )}
        </>
      )}

      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}
      {tieni && togli && !bloccato && !conferma && (
        <div className="modulo-cliente__azioni">
          <button type="button" className="pulsante pulsante--secondario" onClick={() => setConferma(true)} disabled={inCorso}>
            Unisci gli articoli
          </button>
        </div>
      )}
      {tieni && togli && !bloccato && conferma && (
        <div className="messaggio messaggio--avviso">
          <p>
            <strong>
              {togli.codice} {togli.descrizione}
            </strong>{' '}
            sparisce e tutto passa a{' '}
            <strong>
              {tieni.codice} {tieni.descrizione}
            </strong>
            . Non si può annullare: confermi?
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

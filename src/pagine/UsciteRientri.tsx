import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SceltaLavoro } from '../componenti/SceltaLavoro'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaDataOra, formattaEuro } from '../lib/formato'
import { caricaLavori, type LavoroElenco } from '../lib/lavori'
import {
  assegnaOperazioni,
  caricaOperazioni,
  contaDaAssegnare,
  etichettaOperazione,
  PAGINA_OPERAZIONI,
  testoLavoro,
  type FiltriOperazioni,
  type OperazioneElenco,
} from '../lib/operazioniMagazzino'
import { caricaPersonale, nomeCompleto, ordinaPersone, type PersonaConSoprannomi } from '../lib/personale'
import { lavoriDaScritte } from '../lib/rapportini'

type Esito = { tipo: 'ok' | 'errore'; testo: string }

/**
 * Uscite e rientri registrati dal terminale, per operazione. In cima quelle con il nome del cantiere scritto dal tecnico,
 * da assegnare a un lavoro (anche più insieme); dalla riga si apre l'operazione per correggerla o eliminarla.
 */
export function UsciteRientri() {
  const naviga = useNavigate()
  const [parametri, setParametri] = useSearchParams()
  const [daAssegnare, setDaAssegnare] = useState<number | null>(null)
  const [operazioni, setOperazioni] = useState<OperazioneElenco[] | null>(null)
  const [altre, setAltre] = useState(false)
  const [errore, setErrore] = useState('')
  const [versione, setVersione] = useState(0)
  const [persone, setPersone] = useState<PersonaConSoprannomi[]>([])
  const [scelte, setScelte] = useState<Set<string>>(new Set())
  const [esito, setEsito] = useState<Esito | null>(null)

  const paramVista = parametri.get('vista')
  const vista: 'da-assegnare' | 'tutte' | null =
    paramVista === 'tutte' || paramVista === 'da-assegnare'
      ? paramVista
      : daAssegnare === null
        ? null
        : daAssegnare > 0
          ? 'da-assegnare'
          : 'tutte'
  const tipo = parametri.get('tipo') === 'uscita' ? 'uscita' : parametri.get('tipo') === 'rientro' ? 'rientro' : ''
  const personaId = parametri.get('persona') ?? ''
  const ricerca = parametri.get('q') ?? ''
  const [testoRicerca, setTestoRicerca] = useState(ricerca)

  const filtri: FiltriOperazioni | null = useMemo(
    () => (vista ? { soloDaAssegnare: vista === 'da-assegnare', tipo, personaId, ricerca } : null),
    [vista, tipo, personaId, ricerca],
  )

  useEffect(() => {
    contaDaAssegnare().then(setDaAssegnare, () => setDaAssegnare(0))
  }, [versione])

  useEffect(() => {
    caricaPersonale().then((p) => setPersone(ordinaPersone(p)), () => setPersone([]))
  }, [])

  // La ricerca parte quando si smette di scrivere, per non interrogare il database a ogni lettera. Il confronto si fa con
  // l'indirizzo di quel momento: nel frattempo un altro filtro può averlo cambiato.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const attuale = new URLSearchParams(window.location.search).get('q') ?? ''
      if (testoRicerca.trim() !== attuale) cambiaParametro('q', testoRicerca.trim())
    }, 350)
    return () => window.clearTimeout(timer)
  }, [testoRicerca])

  useEffect(() => {
    if (!filtri) return
    let attivo = true
    setErrore('')
    caricaOperazioni(filtri).then(
      (o) => {
        if (!attivo) return
        setOperazioni(o)
        setAltre(o.length === PAGINA_OPERAZIONI)
      },
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [filtri, versione])

  async function mostraAltre() {
    if (!filtri || !operazioni) return
    try {
      const o = await caricaOperazioni(filtri, operazioni.length)
      setOperazioni([...operazioni, ...o])
      setAltre(o.length === PAGINA_OPERAZIONI)
    } catch (e) {
      setErrore((e as Error).message)
    }
  }

  /** Cambia un filtro nell'indirizzo, partendo da quello di adesso (non da quello dell'ultima volta che si è disegnata). */
  function cambiaParametro(nome: string, valore: string) {
    const nuovi = new URLSearchParams(window.location.search)
    if (valore) nuovi.set(nome, valore)
    else nuovi.delete(nome)
    setParametri(nuovi, { replace: true })
  }

  function cambiaVista(v: 'da-assegnare' | 'tutte') {
    setScelte(new Set())
    setEsito(null)
    setOperazioni(null)
    cambiaParametro('vista', v)
  }

  const scegli = useCallback((id: string, si: boolean) => {
    setScelte((attuali) => {
      const nuove = new Set(attuali)
      if (si) nuove.add(id)
      else nuove.delete(id)
      return nuove
    })
  }, [])

  const senzaLavoro = (operazioni ?? []).filter((o) => !o.lavoro_id && o.id)
  const scelteVisibili = senzaLavoro.filter((o) => scelte.has(o.id as string))
  const tutteScelte = senzaLavoro.length > 0 && scelteVisibili.length === senzaLavoro.length
  const filtriAttivi = Boolean(tipo || personaId || ricerca)
  const valoreUscite = (operazioni ?? []).reduce((t, o) => t + (o.valore ?? 0), 0)

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/terminale" className="pulsante pulsante--secondario" title="La schermata del TC22, per registrare dal banco">
          Terminale
        </Link>
      </IntestazionePagina>

      <SchedeMagazzino aggiorna={versione} />

      <section className="scheda">
        <h2>Uscite e rientri</h2>
        <p className="testo-tenue">
          Le operazioni registrate dal terminale di magazzino TC22: chi ha preso o riportato il materiale, per quale lavoro, quanti articoli e il
          loro valore. Quelle con il nome del cantiere scritto dal tecnico vanno assegnate a un lavoro. Tocca una riga per vedere
          gli articoli, correggere quantità e prezzi o eliminare un'operazione sbagliata.
        </p>

        <nav className="schede-filtro" aria-label="Quali operazioni">
          <button
            type="button"
            className={vista === 'da-assegnare' ? 'schede-filtro__voce schede-filtro__voce--attiva' : 'schede-filtro__voce'}
            aria-pressed={vista === 'da-assegnare'}
            onClick={() => cambiaVista('da-assegnare')}
          >
            Da assegnare{daAssegnare ? ` (${daAssegnare})` : ''}
          </button>
          <button
            type="button"
            className={vista === 'tutte' ? 'schede-filtro__voce schede-filtro__voce--attiva' : 'schede-filtro__voce'}
            aria-pressed={vista === 'tutte'}
            onClick={() => cambiaVista('tutte')}
          >
            Tutte
          </button>
        </nav>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <ControlliElenco>
          <div className="filtri filtri--lavori">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Chi, cliente, lavoro, nome scritto, note"
                value={testoRicerca}
                onChange={(e) => setTestoRicerca(e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Cosa</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Uscite e rientri</option>
                <option value="uscita">Solo uscite</option>
                <option value="rientro">Solo rientri</option>
              </select>
            </label>
            <label className="campo">
              <span>Chi</span>
              <select value={personaId} onChange={(e) => cambiaParametro('persona', e.target.value)}>
                <option value="">Tutti</option>
                {persone.map((p) => (
                  <option key={p.id} value={p.id}>
                    {nomeCompleto(p)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {operazioni && (
            <div className="riepilogo">
              <p>
                <strong>{operazioni.length}</strong> {operazioni.length === 1 ? 'operazione' : 'operazioni'}
                {altre && ', le più recenti'}
                {operazioni.length > 0 && (
                  <>
                    , valore {formattaEuro(Math.abs(valoreUscite))}
                    {tipo === '' && <span className="testo-tenue"> (uscite meno rientri)</span>}
                  </>
                )}
              </p>
              {filtriAttivi && (
                <button
                  type="button"
                  className="collegamento"
                  onClick={() => {
                    setTestoRicerca('')
                    setParametri(vista ? { vista } : {}, { replace: true })
                  }}
                >
                  Togli i filtri
                </button>
              )}
            </div>
          )}
          {scelteVisibili.length > 0 && (
            <div className="barra-selezione" role="region" aria-label="Azioni sulle operazioni selezionate">
              <strong>{scelteVisibili.length === 1 ? '1 selezionata' : `${scelteVisibili.length} selezionate`}</strong>
              <span>Scegli il lavoro qui sotto.</span>
              <button type="button" className="collegamento" onClick={() => setScelte(new Set())}>
                Togli la selezione
              </button>
            </div>
          )}
        </ControlliElenco>

        {scelteVisibili.length > 0 && (
          <AssegnaScelte
            scelte={scelteVisibili}
            fatto={(testo) => {
              setScelte(new Set())
              setEsito({ tipo: 'ok', testo })
              setVersione((v) => v + 1)
            }}
          />
        )}

        {errore && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le operazioni: {errore}
          </p>
        )}
        {!errore && (operazioni === null || vista === null) && <Caricamento />}
        {operazioni && operazioni.length === 0 && (
          <div className="vuoto">
            <p>
              {filtriAttivi
                ? 'Nessuna operazione corrisponde ai filtri.'
                : vista === 'da-assegnare'
                  ? 'Niente da assegnare: tutte le uscite e i rientri hanno il loro lavoro.'
                  : 'Nessuna uscita o rientro registrato dal terminale TC22.'}
            </p>
          </div>
        )}
        {operazioni && operazioni.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--elenco tabella--compatta">
              <thead>
                <tr>
                  <th className="colonna-spunta">
                    {senzaLavoro.length > 0 && (
                      <input
                        type="checkbox"
                        aria-label="Seleziona tutte le operazioni da assegnare"
                        title="Seleziona tutte le operazioni da assegnare"
                        checked={tutteScelte}
                        onChange={(e) => setScelte(e.target.checked ? new Set(senzaLavoro.map((o) => o.id as string)) : new Set())}
                      />
                    )}
                  </th>
                  <th className="numero colonna-posizione">#</th>
                  <th>Quando</th>
                  <th>Chi</th>
                  <th>Cosa</th>
                  <th>Lavoro</th>
                  <th className="numero">Articoli</th>
                  <th className="numero">Valore</th>
                </tr>
              </thead>
              <tbody>
                {operazioni.map((o, i) => (
                  <RigaOperazione
                    key={o.id}
                    posizione={i + 1}
                    operazione={o}
                    selezionata={scelte.has(o.id as string)}
                    seleziona={(si) => scegli(o.id as string, si)}
                    apri={() => naviga(`/magazzino/uscite/${o.id}`)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {altre && (
          <button type="button" className="pulsante pulsante--secondario" onClick={() => void mostraAltre()}>
            Mostra le precedenti
          </button>
        )}
      </section>
    </>
  )
}

function RigaOperazione({
  posizione,
  operazione: o,
  selezionata,
  seleziona,
  apri,
}: {
  posizione: number
  operazione: OperazioneElenco
  selezionata: boolean
  seleziona: (si: boolean) => void
  apri: () => void
}) {
  const lavoro = testoLavoro(o)
  return (
    <tr className={selezionata ? 'riga--selezionata' : undefined} onClick={apri}>
      <td className="colonna-spunta" onClick={(e) => e.stopPropagation()}>
        {!o.lavoro_id && (
          <input
            type="checkbox"
            aria-label={`Seleziona l'operazione di ${o.persona ?? ''} con il nome ${o.da_assegnare ?? ''}`}
            checked={selezionata}
            onChange={(e) => seleziona(e.target.checked)}
          />
        )}
      </td>
      <td className="numero colonna-posizione">{posizione}</td>
      <td className="non-a-capo">
        <Link to={`/magazzino/uscite/${o.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
          {o.avvenuto_il ? formattaDataOra(o.avvenuto_il) : ''}
        </Link>
      </td>
      <td>{o.persona ?? <span className="testo-tenue">Nessuno</span>}</td>
      <td>
        <span className={o.tipo === 'rientro' ? 'etichetta etichetta--blu' : 'etichetta'}>{etichettaOperazione(o.tipo)}</span>
      </td>
      <td className="colonna-lavoro">
        {lavoro ?? <span className="etichetta etichetta--attesa">Da assegnare</span>}
        {o.da_assegnare && (
          <span className="sotto">
            {lavoro ? 'Scritto dal tecnico: ' : ''}
            {o.da_assegnare}
          </span>
        )}
        {o.note && <span className="sotto">Note: {o.note}</span>}
      </td>
      <td className="numero">{o.righe}</td>
      <td className="numero non-a-capo">
        {formattaEuro(Math.abs(o.valore ?? 0))}
        {(o.righe_senza_prezzo ?? 0) > 0 && (
          <span className="sotto sotto--avviso">{o.righe_senza_prezzo === 1 ? '1 senza prezzo' : `${o.righe_senza_prezzo} senza prezzo`}</span>
        )}
      </td>
    </tr>
  )
}

/** Assegna a un lavoro le operazioni scelte; propone i lavori che somigliano ai nomi scritti dai tecnici. */
function AssegnaScelte({ scelte, fatto }: { scelte: OperazioneElenco[]; fatto: (testo: string) => void }) {
  const [lavori, setLavori] = useState<LavoroElenco[] | null>(null)
  const [lavoro, setLavoro] = useState<LavoroElenco | null>(null)
  const [ricorda, setRicorda] = useState(true)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState('')

  const rileggi = useCallback(() => {
    caricaLavori().then(setLavori, (e: Error) => setErrore(e.message))
  }, [])
  useEffect(rileggi, [rileggi])

  const nomi = [...new Set(scelte.map((o) => o.da_assegnare?.trim()).filter((n): n is string => Boolean(n)))]
  const chiaveNomi = nomi.join('|')
  const proposte = useMemo(
    () => (lavori && chiaveNomi ? lavoriDaScritte(lavori, chiaveNomi.split('|')) : []),
    [lavori, chiaveNomi],
  )

  async function assegna() {
    if (!lavoro) return
    setInCorso(true)
    setErrore('')
    try {
      await assegnaOperazioni(
        scelte.map((o) => o.id as string),
        lavoro.id,
        ricorda,
      )
      const n = scelte.length
      fatto(
        `${n === 1 ? "L'operazione è assegnata" : `Le ${n} operazioni sono assegnate`} a ${lavoro.codice ?? ''} ${lavoro.titolo}` +
          `${lavoro.cliente ? ` di ${lavoro.cliente.denominazione}` : ''}.`,
      )
    } catch (e) {
      setErrore((e as Error).message)
    }
    setInCorso(false)
  }

  return (
    <div className="pannello-abbina">
      <h3>Assegna a un lavoro</h3>
      <p className="testo-tenue">
        {nomi.length === 0
          ? 'Le operazioni scelte non hanno un nome scritto.'
          : `Scritto dal tecnico: ${nomi.map((n) => `"${n}"`).join(', ')}.`}{' '}
        Puoi scegliere anche un lavoro chiuso, fatturato o incassato.
      </p>
      <SceltaLavoro
        etichetta="Lavoro"
        lavori={lavori}
        valore={lavoro?.id ?? null}
        onChange={setLavoro}
        proposte={proposte}
        onRileggi={rileggi}
      />
      {lavoro && nomi.length > 0 && (
        <label className="spunta">
          <input type="checkbox" checked={ricorda} onChange={(e) => setRicorda(e.target.checked)} />
          Ricorda {nomi.length === 1 ? `"${nomi[0]}"` : 'questi nomi'} tra i nomi del lavoro: la prossima volta il terminale lo trova
          cercando {nomi.length === 1 ? 'questo nome' : 'uno di questi nomi'}
        </label>
      )}
      {lavoro && ['fatturato', 'incassato'].includes(lavoro.stato) && (
        <p className="messaggio messaggio--avviso">
          Il lavoro è già {lavoro.stato}: questi materiali non sono nelle fatture già registrate.
        </p>
      )}
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}
      <div className="azioni">
        <button type="button" className="pulsante pulsante--primario" disabled={!lavoro || inCorso} onClick={() => void assegna()}>
          {inCorso ? 'Un momento' : scelte.length === 1 ? 'Assegna' : `Assegna le ${scelte.length} operazioni`}
        </button>
      </div>
    </div>
  )
}

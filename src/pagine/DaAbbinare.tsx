import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useStampaEtichette, type DatiEtichetta } from '../componenti/Etichette'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaArticoli, euro, normalizzaUnita, numeroInTesto, UNITA_MISURA, type Articolo } from '../lib/articoli'
import { caricaCodiciFornitore, type CodiceFornitore } from '../lib/codiciFornitore'
import {
  abbina,
  caricaDaAbbinare,
  candidati,
  cercaArticoli,
  creaEAbbina,
  creaInBlocco,
  PROPOSTA_FORTE,
  raggruppa,
  scarta,
  type Candidato,
  type GruppoDaAbbinare,
  type RigaDaAbbinare,
} from '../lib/daAbbinare'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; righe: RigaDaAbbinare[]; articoli: Articolo[]; codici: CodiceFornitore[] }
  | { stato: 'errore'; messaggio: string }

type Esito = { tipo: 'ok' | 'errore'; testo: string; articoloId?: string; creati?: DatiEtichetta[] }

type Conferma = 'crea' | 'scarta' | null

/** Righe di bolle e fatture che l'app non ha riconosciuto: si abbinano a un articolo o se ne crea uno nuovo. */
export function DaAbbinare() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [aperto, setAperto] = useState<string | null>(null)
  const [esito, setEsito] = useState<Esito | null>(null)
  const [letture, setLetture] = useState(0)
  const [selezionati, setSelezionati] = useState<Set<string>>(new Set())
  const [conferma, setConferma] = useState<Conferma>(null)
  const [inCorso, setInCorso] = useState(false)
  const etichette = useStampaEtichette()

  const carica = useCallback(() => {
    Promise.all([caricaDaAbbinare(), caricaArticoli(), caricaCodiciFornitore()]).then(
      ([righe, articoli, codici]) => setLettura({ stato: 'pronto', righe, articoli, codici }),
      (errore: Error) => setLettura({ stato: 'errore', messaggio: errore.message }),
    )
  }, [])

  useEffect(carica, [carica])

  const gruppi = useMemo(() => (lettura.stato === 'pronto' ? raggruppa(lettura.righe) : []), [lettura])
  // Le proposte si calcolano una volta per gruppo: servono all'elenco, al pannello e a "Seleziona tutte".
  const proposte = useMemo(
    () =>
      new Map(lettura.stato === 'pronto' ? gruppi.map((g) => [g.chiave, candidati(g, lettura.articoli, lettura.codici)]) : []),
    [gruppi, lettura],
  )
  const forte = (g: GruppoDaAbbinare) => (proposte.get(g.chiave)?.[0]?.punteggio ?? 0) >= PROPOSTA_FORTE
  const senzaProposta = gruppi.filter((g) => !forte(g))
  const scelti = gruppi.filter((g) => selezionati.has(g.chiave))
  const tuttiScelti = senzaProposta.length > 0 && senzaProposta.every((g) => selezionati.has(g.chiave))

  function fatto(nuovo: Esito) {
    setEsito(nuovo)
    setAperto(null)
    setSelezionati(new Set())
    setConferma(null)
    setLetture((n) => n + 1)
    carica()
  }

  function scegli(chiave: string, si: boolean) {
    setConferma(null)
    setSelezionati((attuali) => {
      const nuovi = new Set(attuali)
      if (si) nuovi.add(chiave)
      else nuovi.delete(chiave)
      return nuovi
    })
  }

  async function eseguiInBlocco() {
    setInCorso(true)
    try {
      if (conferma === 'crea') {
        const creati = await creaInBlocco(scelti.map((g) => g.righe[0].id))
        fatto({
          tipo: 'ok',
          testo: `Creati ${creati.length === 1 ? '1 articolo nuovo' : `${creati.length} articoli nuovi`}: ${creati.map((c) => c.codice).join(', ')}.`,
          creati: creati.map((c) => ({ codice: c.codice, descrizione: c.descrizione })),
        })
      } else if (conferma === 'scarta') {
        const ids = scelti.flatMap((g) => g.righe.map((r) => r.id))
        await scarta(ids)
        fatto({ tipo: 'ok', testo: `Scartate ${ids.length === 1 ? '1 riga' : `${ids.length} righe`}: non entrano in magazzino e non cambiano costi.` })
      }
    } catch (e) {
      setEsito({ tipo: 'errore', testo: (e as Error).message })
      setConferma(null)
    }
    setInCorso(false)
  }

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/magazzino/carica" className="pulsante pulsante--secondario">
          Carica bolle e fatture
        </Link>
      </IntestazionePagina>

      <SchedeMagazzino aggiorna={letture} />

      <section className="scheda">
        <h2>Da abbinare</h2>
        <p className="testo-tenue">
          Righe di bolle e fatture che l'app non ha riconosciuto. Scegli l'articolo giusto o creane uno nuovo: l'app ricorda il
          codice del fornitore e la prossima volta lo riconosce da sola. Le righe di bolla entrano in giacenza o sul cantiere
          quando le abbini; quelle di fattura aggiornano il costo.
        </p>

        {esito && (
          <div className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
            {esito.articoloId && (
              <>
                {' '}
                <Link to={`/magazzino/articoli/${esito.articoloId}`}>Apri la scheda per stampare l'etichetta</Link>.
              </>
            )}
            {esito.creati && esito.creati.length > 0 && (
              <>
                {' '}
                <button type="button" className="collegamento" onClick={() => etichette.stampa(esito.creati ?? [])}>
                  Stampa le etichette
                </button>
              </>
            )}
          </div>
        )}
        {etichette.elemento}

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le righe da abbinare: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && gruppi.length === 0 && (
          <div className="vuoto">
            <p>Non c'è niente da abbinare.</p>
          </div>
        )}
        {lettura.stato === 'pronto' && gruppi.length > 0 && (
          <>
            <ControlliElenco>
              <div className="riepilogo">
                <p>
                  <strong>{gruppi.length}</strong> {gruppi.length === 1 ? 'articolo da abbinare' : 'articoli da abbinare'}
                  {lettura.righe.length > gruppi.length && <span className="testo-tenue"> · {lettura.righe.length} righe</span>}
                  {gruppi.length > senzaProposta.length && (
                    <span className="testo-tenue"> · {gruppi.length - senzaProposta.length} con una proposta da controllare</span>
                  )}
                </p>
              </div>
              {scelti.length > 0 && (
                <div className="barra-selezione" role="region" aria-label="Azioni sulle righe selezionate">
                  <strong>{scelti.length === 1 ? '1 selezionata' : `${scelti.length} selezionate`}</strong>
                  {conferma === null ? (
                    <>
                      <button type="button" className="pulsante pulsante--primario" onClick={() => setConferma('crea')} disabled={inCorso}>
                        {scelti.length === 1 ? 'Crea 1 articolo nuovo' : `Crea ${scelti.length} articoli nuovi`}
                      </button>
                      <button type="button" className="pulsante pulsante--secondario" onClick={() => setConferma('scarta')} disabled={inCorso}>
                        Non sono materiale: scarta
                      </button>
                      <button type="button" className="collegamento" onClick={() => setSelezionati(new Set())} disabled={inCorso}>
                        Togli la selezione
                      </button>
                    </>
                  ) : (
                    <>
                      <span>
                        {conferma === 'crea'
                          ? `Creo ${scelti.length === 1 ? '1 articolo' : `${scelti.length} articoli`} con codice automatico, descrizione e unità del fornitore. Le descrizioni si possono correggere dopo dalla scheda.`
                          : `Scarto ${scelti.length === 1 ? 'la riga scelta' : `le ${scelti.length} righe scelte`}: non entrano in magazzino e non cambiano costi.`}
                      </span>
                      <button type="button" className="pulsante pulsante--primario" onClick={() => void eseguiInBlocco()} disabled={inCorso}>
                        {inCorso ? 'Un momento' : 'Conferma'}
                      </button>
                      <button type="button" className="pulsante pulsante--secondario" onClick={() => setConferma(null)} disabled={inCorso}>
                        Annulla
                      </button>
                    </>
                  )}
                </div>
              )}
            </ControlliElenco>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th className="colonna-spunta">
                      <input
                        type="checkbox"
                        aria-label="Seleziona tutte le righe senza una proposta da controllare"
                        title="Seleziona tutte le righe senza una proposta da controllare"
                        checked={tuttiScelti}
                        disabled={senzaProposta.length === 0}
                        onChange={(e) => {
                          setConferma(null)
                          setSelezionati(e.target.checked ? new Set(senzaProposta.map((g) => g.chiave)) : new Set())
                        }}
                      />
                    </th>
                    <th className="numero colonna-posizione">#</th>
                    <th>Fornitore</th>
                    <th>Nel documento</th>
                    <th>Da dove arriva</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {gruppi.map((g, i) => (
                    <RigaGruppo
                      key={g.chiave}
                      posizione={i + 1}
                      gruppo={g}
                      proposti={proposte.get(g.chiave) ?? []}
                      selezionato={selezionati.has(g.chiave)}
                      seleziona={(si) => scegli(g.chiave, si)}
                      aperto={aperto === g.chiave}
                      apri={() => {
                        setEsito(null)
                        setAperto(aperto === g.chiave ? null : g.chiave)
                      }}
                      articoli={lettura.articoli}
                      codici={lettura.codici}
                      fatto={fatto}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  )
}

function quantitaECosto(r: RigaDaAbbinare): string {
  const parti: string[] = []
  if (r.quantita !== null) parti.push(`${numeroInTesto(r.quantita, 0, 3)} ${r.unita_misura ?? ''}`.trim())
  if (r.costo_unitario !== null) parti.push(`${euro(r.costo_unitario)} cad.`)
  return parti.join(', ')
}

interface PropsPannello {
  gruppo: GruppoDaAbbinare
  proposti: Candidato[]
  articoli: Articolo[]
  codici: CodiceFornitore[]
  fatto: (esito: Esito) => void
}

interface PropsGruppo extends PropsPannello {
  posizione: number
  selezionato: boolean
  seleziona: (si: boolean) => void
  aperto: boolean
  apri: () => void
}

function RigaGruppo({ posizione, gruppo, proposti, selezionato, seleziona, aperto, apri, articoli, codici, fatto }: PropsGruppo) {
  const proposta = proposti[0] && proposti[0].punteggio >= PROPOSTA_FORTE ? proposti[0] : null
  return (
    <>
      <tr className={aperto ? 'riga--avviso' : selezionato ? 'riga--selezionata' : undefined}>
        <td className="colonna-spunta">
          <input
            type="checkbox"
            aria-label={`Seleziona ${gruppo.codiceFornitore ?? gruppo.descrizione}`}
            checked={selezionato}
            onChange={(e) => seleziona(e.target.checked)}
          />
        </td>
        <td className="numero colonna-posizione">{posizione}</td>
        <td>{gruppo.fornitore}</td>
        <td>
          <span className="forte">{gruppo.descrizione}</span>
          {gruppo.codiceFornitore && <span className="sotto codice">{gruppo.codiceFornitore}</span>}
          {proposta && (
            <span className="sotto sotto--avviso">
              Proposta: {proposta.articolo.descrizione} ({proposta.articolo.codice}, {proposta.motivo.toLowerCase()})
            </span>
          )}
        </td>
        <td>
          {gruppo.righe.map((r) => (
            <span key={r.id} className="sotto">
              {r.origine === 'bolla' ? 'Bolla' : 'Fattura'}: {r.documento}
              {quantitaECosto(r) && <span className="testo-tenue"> · {quantitaECosto(r)}</span>}
            </span>
          ))}
        </td>
        <td>
          <button type="button" className="pulsante pulsante--secondario" onClick={apri}>
            {aperto ? 'Chiudi' : 'Abbina'}
          </button>
        </td>
      </tr>
      {aperto && (
        <tr>
          <td colSpan={6}>
            <PannelloAbbina gruppo={gruppo} proposti={proposti} articoli={articoli} codici={codici} fatto={fatto} />
          </td>
        </tr>
      )}
    </>
  )
}

function PannelloAbbina({ gruppo, proposti, articoli, codici, fatto }: PropsPannello) {
  const [ricerca, setRicerca] = useState('')
  const [descrizione, setDescrizione] = useState(gruppo.descrizione)
  const [unita, setUnita] = useState(normalizzaUnita(gruppo.unita) ?? 'pz')
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  const trovati = useMemo(() => cercaArticoli(ricerca, articoli, codici, 10, gruppo), [ricerca, articoli, codici, gruppo])
  const primaRiga = gruppo.righe[0].id
  const quante = (n: number) => (n === 1 ? '1 riga' : `${n} righe`)

  async function esegui(azione: () => Promise<Esito>) {
    setErrore(null)
    setInCorso(true)
    try {
      fatto(await azione())
    } catch (e) {
      setErrore((e as Error).message)
      setInCorso(false)
    }
  }

  const scegli = (a: Articolo) =>
    void esegui(async () => {
      const n = await abbina(primaRiga, a.id)
      return { tipo: 'ok', testo: `Abbinate ${quante(n)} a ${a.codice} ${a.descrizione}.` }
    })

  const crea = () =>
    void esegui(async () => {
      const nuovo = await creaEAbbina(primaRiga, descrizione, unita)
      return {
        tipo: 'ok',
        testo: `Creato l'articolo ${nuovo.codice} ${descrizione.trim()} e abbinate ${quante(nuovo.righe)}.`,
        articoloId: nuovo.id,
      }
    })

  const scartaGruppo = () =>
    void esegui(async () => {
      await scarta(gruppo.righe.map((r) => r.id))
      return { tipo: 'ok', testo: `Scartate ${quante(gruppo.righe.length)}: non entrano in magazzino e non cambiano costi.` }
    })

  const elencoArticoli = (elenco: { articolo: Articolo; motivo?: string }[]) => (
    <ul className="elenco-semplice">
      {elenco.map(({ articolo, motivo }) => (
        <li key={articolo.id}>
          <button type="button" className="pulsante pulsante--secondario" onClick={() => scegli(articolo)} disabled={inCorso}>
            È questo
          </button>{' '}
          <span className="forte">{articolo.descrizione}</span> <span className="testo-tenue codice">{articolo.codice}</span>
          <span className="testo-tenue">
            {' '}
            · {articolo.unita_misura}
            {articolo.fornitore && ` · ${articolo.fornitore}`}
            {motivo && ` · ${motivo}`}
          </span>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="pannello-abbina">
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}
      <h3>Articoli proposti</h3>
      {proposti.length > 0 ? (
        <>
          <p className="testo-tenue">Dal più simile alla riga: accanto a ognuno, le parole e le misure in comune.</p>
          {elencoArticoli(proposti)}
        </>
      ) : (
        <p className="testo-tenue">Nessun articolo simile: cercalo o creane uno nuovo.</p>
      )}

      <label className="campo">
        <span>Cerca un altro articolo (i risultati partono dai più simili alla riga)</span>
        <input type="search" placeholder="Codice, descrizione, codice fornitore" value={ricerca} onChange={(e) => setRicerca(e.target.value)} />
      </label>
      {ricerca.trim() && (trovati.length > 0 ? elencoArticoli(trovati.map((articolo) => ({ articolo }))) : <p className="testo-tenue">Nessun articolo trovato.</p>)}

      <h3>Oppure crea un articolo nuovo</h3>
      <p className="testo-tenue">
        Prende il codice automatico e {gruppo.fornitore} come fornitore abituale. Il codice del fornitore resta collegato al nuovo
        articolo, così la prossima bolla lo riconosce da sola. Scrivi una descrizione generica, che vada bene anche per lo stesso
        materiale di altre marche (per esempio "Interruttore bipolare 16A").
      </p>
      <div className="filtri">
        <label className="campo filtri__ricerca">
          <span>Descrizione</span>
          <input value={descrizione} onChange={(e) => setDescrizione(e.target.value)} />
        </label>
        <label className="campo">
          <span>Unità</span>
          <select value={unita} onChange={(e) => setUnita(e.target.value)}>
            {!UNITA_MISURA.some((u) => u.valore === unita) && <option value={unita}>{unita}</option>}
            {UNITA_MISURA.map((u) => (
              <option key={u.valore} value={u.valore}>
                {u.etichetta}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="azioni">
        <button type="button" className="pulsante pulsante--secondario" onClick={scartaGruppo} disabled={inCorso}>
          Non è materiale: scarta
        </button>
        <button type="button" className="pulsante pulsante--primario" onClick={crea} disabled={inCorso || !descrizione.trim()}>
          {inCorso ? 'Un momento' : 'Crea articolo nuovo'}
        </button>
      </div>
    </div>
  )
}

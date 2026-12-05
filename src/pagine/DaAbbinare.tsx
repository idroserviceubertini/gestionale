import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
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
  raggruppa,
  scarta,
  type GruppoDaAbbinare,
  type RigaDaAbbinare,
} from '../lib/daAbbinare'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; righe: RigaDaAbbinare[]; articoli: Articolo[]; codici: CodiceFornitore[] }
  | { stato: 'errore'; messaggio: string }

type Esito = { tipo: 'ok' | 'errore'; testo: string; articoloId?: string }

/** Righe di bolle e fatture che l'app non ha riconosciuto: si abbinano a un articolo o se ne crea uno nuovo. */
export function DaAbbinare() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [aperto, setAperto] = useState<string | null>(null)
  const [esito, setEsito] = useState<Esito | null>(null)
  const [letture, setLetture] = useState(0)

  const carica = useCallback(() => {
    Promise.all([caricaDaAbbinare(), caricaArticoli(), caricaCodiciFornitore()]).then(
      ([righe, articoli, codici]) => setLettura({ stato: 'pronto', righe, articoli, codici }),
      (errore: Error) => setLettura({ stato: 'errore', messaggio: errore.message }),
    )
  }, [])

  useEffect(carica, [carica])

  const gruppi = useMemo(() => (lettura.stato === 'pronto' ? raggruppa(lettura.righe) : []), [lettura])

  function fatto(nuovo: Esito) {
    setEsito(nuovo)
    setAperto(null)
    setLetture((n) => n + 1)
    carica()
  }

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/magazzino/carichi" className="pulsante pulsante--secondario">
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
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
            {esito.articoloId && (
              <>
                {' '}
                <Link to={`/magazzino/articoli/${esito.articoloId}`}>Apri la scheda per stampare l'etichetta</Link>.
              </>
            )}
          </p>
        )}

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
            <div className="riepilogo">
              <p>
                <strong>{gruppi.length}</strong> {gruppi.length === 1 ? 'articolo da abbinare' : 'articoli da abbinare'}
                {lettura.righe.length > gruppi.length && <span className="testo-tenue"> · {lettura.righe.length} righe</span>}
              </p>
            </div>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th>Fornitore</th>
                    <th>Nel documento</th>
                    <th>Da dove arriva</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {gruppi.map((g) => (
                    <RigaGruppo
                      key={g.chiave}
                      gruppo={g}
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

interface PropsGruppo {
  gruppo: GruppoDaAbbinare
  aperto: boolean
  apri: () => void
  articoli: Articolo[]
  codici: CodiceFornitore[]
  fatto: (esito: Esito) => void
}

function RigaGruppo({ gruppo, aperto, apri, articoli, codici, fatto }: PropsGruppo) {
  return (
    <>
      <tr className={aperto ? 'riga--avviso' : undefined}>
        <td>{gruppo.fornitore}</td>
        <td>
          {gruppo.codiceFornitore && <span className="forte codice">{gruppo.codiceFornitore}</span>}
          <span className="sotto">{gruppo.descrizione}</span>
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
          <td colSpan={4}>
            <PannelloAbbina gruppo={gruppo} articoli={articoli} codici={codici} fatto={fatto} />
          </td>
        </tr>
      )}
    </>
  )
}

function PannelloAbbina({ gruppo, articoli, codici, fatto }: Omit<PropsGruppo, 'aperto' | 'apri'>) {
  const [ricerca, setRicerca] = useState('')
  const [descrizione, setDescrizione] = useState(gruppo.descrizione)
  const [unita, setUnita] = useState(normalizzaUnita(gruppo.unita) ?? 'pz')
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)

  const proposti = useMemo(() => candidati(gruppo, articoli, codici), [gruppo, articoli, codici])
  const trovati = useMemo(() => cercaArticoli(ricerca, articoli, codici), [ricerca, articoli, codici])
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
          <span className="forte codice">{articolo.codice}</span> {articolo.descrizione}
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
      {proposti.length > 0 ? elencoArticoli(proposti) : <p className="testo-tenue">Nessun articolo simile: cercalo o creane uno nuovo.</p>}

      <label className="campo">
        <span>Cerca un altro articolo</span>
        <input type="search" placeholder="Codice, descrizione, codice fornitore" value={ricerca} onChange={(e) => setRicerca(e.target.value)} />
      </label>
      {ricerca.trim() && (trovati.length > 0 ? elencoArticoli(trovati.map((articolo) => ({ articolo }))) : <p className="testo-tenue">Nessun articolo trovato.</p>)}

      <h3>Oppure crea un articolo nuovo</h3>
      <p className="testo-tenue">
        Prende il codice automatico e {gruppo.fornitore} come fornitore abituale. Scrivi una descrizione generica, che vada bene
        anche per lo stesso materiale di altre marche (per esempio "Interruttore bipolare 16A").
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
          {inCorso ? 'Un momento' : 'Crea e abbina'}
        </button>
      </div>
    </div>
  )
}

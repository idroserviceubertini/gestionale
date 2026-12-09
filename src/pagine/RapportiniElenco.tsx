import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData, formattaEuro } from '../lib/formato'
import { caricaPersonale, type PersonaConSoprannomi } from '../lib/personale'
import { caricaRapportini, contiRapportino, eliminaRapportino, nomiSquadra, testoOre, type RapportinoElenco } from '../lib/rapportini'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; rapportini: RapportinoElenco[]; persone: Map<string, PersonaConSoprannomi> }
  | { stato: 'errore'; messaggio: string }

/** Testo su cui si cerca: numero, lavoro, cliente scritto e registrato, via, squadra, lavoro svolto, note. */
function testoRicerca(r: RapportinoElenco, squadra: string): string {
  return [
    String(r.numero),
    r.lavoro?.codice,
    r.lavoro?.titolo,
    r.lavoro?.cliente?.denominazione,
    r.cliente_scritto,
    r.indirizzo_scritto,
    r.comune_scritto,
    squadra,
    r.descrizione,
    r.note,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

export function RapportiniElenco() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const naviga = useNavigate()
  const [versione, setVersione] = useState(0)
  const [selezionati, setSelezionati] = useState<Set<string>>(new Set())
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)

  const ricerca = parametri.get('q') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const mese = parametri.get('mese') ?? ''
  const controllo = parametri.get('controllo') ?? ''

  useEffect(() => {
    Promise.all([caricaRapportini(), caricaPersonale()]).then(
      ([rapportini, persone]) => setLettura({ stato: 'pronto', rapportini, persone: new Map(persone.map((p) => [p.id, p])) }),
      (errore: Error) => setLettura({ stato: 'errore', messaggio: errore.message }),
    )
  }, [versione])

  function cambiaParametro(nome: string, valore: string) {
    setParametri(
      (attuali) => {
        const nuovi = new URLSearchParams(attuali)
        if (valore) nuovi.set(nome, valore)
        else nuovi.delete(nome)
        return nuovi
      },
      { replace: true },
    )
  }

  const righe = useMemo(() => {
    if (lettura.stato !== 'pronto') return []
    return lettura.rapportini.map((r) => {
      const squadra = nomiSquadra(r.ore, lettura.persone)
      return { r, squadra, conti: contiRapportino(r), testo: testoRicerca(r, squadra) }
    })
  }, [lettura])

  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    return righe.filter(({ r, conti, testo }) => {
      if (tipo === 'lavori' && r.tipo === 'magazzino') return false
      if (tipo === 'magazzino' && r.tipo !== 'magazzino') return false
      if (mese && !(r.data ?? '').startsWith(mese)) return false
      if (controllo === 'senza-prezzo' && conti.senzaPrezzo === 0) return false
      if (controllo === 'da-verificare' && r.stato !== 'da_verificare') return false
      return parole.every((p) => testo.includes(p))
    })
  }, [righe, ricerca, tipo, mese, controllo])

  const totali = visibili.reduce(
    (t, { conti }) => ({ ore: t.ore + conti.ore, importo: t.importo + conti.totale }),
    { ore: 0, importo: 0 },
  )
  const filtriAttivi = Boolean(ricerca || tipo || mese || controllo)

  // Selezione per eliminare uno o più rapportini dall'elenco. Si contano solo quelli visibili con i filtri attuali.
  const scelti = visibili.filter(({ r }) => selezionati.has(r.id)).map(({ r }) => r)
  const tuttiScelti = visibili.length > 0 && scelti.length === visibili.length

  function selezionaUno(id: string) {
    setSelezionati((attuali) => {
      const nuovi = new Set(attuali)
      if (nuovi.has(id)) nuovi.delete(id)
      else nuovi.add(id)
      return nuovi
    })
    setEsito(null)
  }

  function selezionaTutti() {
    setSelezionati(tuttiScelti ? new Set() : new Set(visibili.map(({ r }) => r.id)))
    setEsito(null)
  }

  async function eliminaScelti() {
    if (scelti.length === 0) return
    const quanti = scelti.length === 1 ? `il rapportino n. ${scelti[0].numero}` : `${scelti.length} rapportini`
    const conferma = window.confirm(
      `Eliminare ${quanti}? Si eliminano anche ore, materiali ed extra. L'operazione non si annulla.`,
    )
    if (!conferma) return
    setInCorso(true)
    setEsito(null)
    const nonEliminati: string[] = []
    let eliminati = 0
    for (const r of scelti) {
      try {
        await eliminaRapportino(r.id)
        eliminati += 1
      } catch (e) {
        nonEliminati.push(`n. ${r.numero}: ${(e as Error).message}`)
      }
    }
    setInCorso(false)
    setSelezionati(new Set())
    setVersione((v) => v + 1)
    const fatti = eliminati === 1 ? '1 rapportino eliminato' : `${eliminati} rapportini eliminati`
    setEsito(
      nonEliminati.length === 0
        ? { tipo: 'ok', testo: `${fatti}.` }
        : { tipo: 'errore', testo: `${fatti}. Non eliminati: ${nonEliminati.join('; ')}.` },
    )
  }

  return (
    <>
      <IntestazionePagina titolo="Rapportini" guida="uso/07-rapportini">
        <Link to="/rapportini/da-foto" className="pulsante pulsante--primario">
          Nuovo da foto
        </Link>
        <Link to="/rapportini/nuovo" className="pulsante pulsante--secondario">
          Nuovo rapportino
        </Link>
      </IntestazionePagina>

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri filtri--lavori">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Numero, lavoro, cliente, via, operaio, lavoro svolto"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Tutti</option>
                <option value="lavori">Cantieri e interventi</option>
                <option value="magazzino">Magazzino</option>
              </select>
            </label>
            <label className="campo">
              <span>Mese</span>
              <input type="month" value={mese} onChange={(e) => cambiaParametro('mese', e.target.value)} />
            </label>
            <label className="campo">
              <span>Controlli</span>
              <select value={controllo} onChange={(e) => cambiaParametro('controllo', e.target.value)}>
                <option value="">Nessuno</option>
                <option value="da-verificare">Da verificare</option>
                <option value="senza-prezzo">Materiali senza prezzo</option>
              </select>
            </label>
          </div>
          {lettura.stato === 'pronto' && lettura.rapportini.length > 0 && (
            <div className="riepilogo">
              <p>
                <strong>{visibili.length}</strong> {visibili.length === 1 ? 'rapportino' : 'rapportini'}
                <span className="testo-tenue">
                  {' '}
                  · {testoOre(totali.ore)} ore · {formattaEuro(totali.importo)}
                </span>
              </p>
              {filtriAttivi && (
                <button type="button" className="collegamento" onClick={() => setParametri({}, { replace: true })}>
                  Togli i filtri
                </button>
              )}
            </div>
          )}
          {scelti.length > 0 && (
            <div className="barra-selezione" role="region" aria-label="Azioni sui rapportini selezionati">
              <strong>{scelti.length === 1 ? '1 selezionato' : `${scelti.length} selezionati`}</strong>
              <button type="button" className="pulsante pulsante--secondario" disabled={inCorso} onClick={() => void eliminaScelti()}>
                {inCorso ? 'Eliminazione in corso' : 'Elimina'}
              </button>
              <button type="button" className="collegamento" disabled={inCorso} onClick={() => setSelezionati(new Set())}>
                Annulla la selezione
              </button>
            </div>
          )}
        </ControlliElenco>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere i rapportini: {lettura.messaggio}
          </p>
        )}

        {lettura.stato === 'pronto' && lettura.rapportini.length === 0 && (
          <div className="vuoto">
            <p>Nessun rapportino ancora. Con Nuovo da foto carichi le foto del foglio e l'app lo legge; con Nuovo rapportino lo scrivi a mano.</p>
          </div>
        )}

        {lettura.stato === 'pronto' && lettura.rapportini.length > 0 && visibili.length === 0 && (
          <p className="testo-tenue">Nessun rapportino corrisponde ai filtri.</p>
        )}

        {visibili.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--elenco">
              <thead>
                <tr>
                  <th className="colonna-spunta">
                    <input
                      type="checkbox"
                      aria-label="Seleziona tutti i rapportini dell'elenco"
                      checked={tuttiScelti}
                      onChange={selezionaTutti}
                    />
                  </th>
                  <th className="numero colonna-posizione">#</th>
                  <th>Data</th>
                  <th>Lavoro</th>
                  <th>Squadra</th>
                  <th className="numero">Ore</th>
                  <th className="numero">Importo</th>
                </tr>
              </thead>
              <tbody>
                {visibili.map(({ r, squadra, conti }, i) => (
                  <tr
                    key={r.id}
                    className={selezionati.has(r.id) ? 'riga--selezionata' : undefined}
                    onClick={() => naviga(`/rapportini/${r.id}`)}
                  >
                    <td className="colonna-spunta" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Seleziona il rapportino n. ${r.numero}`}
                        checked={selezionati.has(r.id)}
                        onChange={() => selezionaUno(r.id)}
                      />
                    </td>
                    <td className="numero colonna-posizione">{i + 1}</td>
                    <td className="non-a-capo">
                      <Link to={`/rapportini/${r.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                        {r.data ? formattaData(r.data) : 'Senza data'}
                      </Link>
                      <span className="sotto">n. {r.numero}</span>
                    </td>
                    <td>
                      {r.tipo === 'magazzino' ? (
                        <span className="etichetta">Magazzino</span>
                      ) : r.lavoro ? (
                        <>
                          {r.lavoro.codice} {r.lavoro.titolo}
                          <span className="sotto">
                            {r.lavoro.cliente?.denominazione}
                            {r.cliente_scritto &&
                              r.cliente_scritto.toLowerCase() !== (r.lavoro.cliente?.denominazione ?? '').toLowerCase() &&
                              ` (sul foglio: ${r.cliente_scritto})`}
                          </span>
                        </>
                      ) : (
                        <span className="testo-tenue">{r.cliente_scritto ?? 'Lavoro da scegliere'}</span>
                      )}
                      {r.stato === 'da_verificare' && <span className="etichetta etichetta--attesa etichetta--spazio">Da verificare</span>}
                      {conti.senzaPrezzo > 0 && (
                        <span className="etichetta etichetta--attesa etichetta--spazio">
                          {conti.senzaPrezzo === 1 ? '1 materiale senza prezzo' : `${conti.senzaPrezzo} materiali senza prezzo`}
                        </span>
                      )}
                    </td>
                    <td>{squadra || <span className="testo-tenue">Nessuno</span>}</td>
                    <td className="numero non-a-capo">{testoOre(conti.ore)}</td>
                    <td className="numero non-a-capo">
                      {r.tipo === 'magazzino' ? <span className="testo-tenue">Interne</span> : formattaEuro(conti.totale)}
                      {r.lavoro?.modalita === 'a_corpo' && <span className="sotto">A preventivo</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {visibili.length > 0 && (
          <p className="testo-tenue">
            Importo: ore per la tariffa, materiali ed extra, IVA esclusa. Sui lavori a preventivo si fattura il preventivo più gli
            extra: il conto è nella scheda del lavoro.
          </p>
        )}
      </section>
    </>
  )
}

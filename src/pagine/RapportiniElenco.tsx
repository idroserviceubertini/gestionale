import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData, formattaEuro } from '../lib/formato'
import { caricaPersonale, type PersonaConSoprannomi } from '../lib/personale'
import { caricaRapportini, contiRapportino, nomiSquadra, testoOre, type RapportinoElenco } from '../lib/rapportini'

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

  const ricerca = parametri.get('q') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const mese = parametri.get('mese') ?? ''
  const controllo = parametri.get('controllo') ?? ''

  useEffect(() => {
    Promise.all([caricaRapportini(), caricaPersonale()]).then(
      ([rapportini, persone]) => setLettura({ stato: 'pronto', rapportini, persone: new Map(persone.map((p) => [p.id, p])) }),
      (errore: Error) => setLettura({ stato: 'errore', messaggio: errore.message }),
    )
  }, [])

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
      return parole.every((p) => testo.includes(p))
    })
  }, [righe, ricerca, tipo, mese, controllo])

  const totali = visibili.reduce(
    (t, { conti }) => ({ ore: t.ore + conti.ore, importo: t.importo + conti.totale }),
    { ore: 0, importo: 0 },
  )
  const filtriAttivi = Boolean(ricerca || tipo || mese || controllo)

  return (
    <>
      <IntestazionePagina titolo="Rapportini" guida="uso/07-rapportini">
        <Link to="/rapportini/nuovo" className="pulsante pulsante--primario">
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
        </ControlliElenco>

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere i rapportini: {lettura.messaggio}
          </p>
        )}

        {lettura.stato === 'pronto' && lettura.rapportini.length === 0 && (
          <div className="vuoto">
            <p>Nessun rapportino ancora. Inseriscili dal foglio con Nuovo rapportino: squadra e orari, materiali ed extra.</p>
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
                  <tr key={r.id} onClick={() => naviga(`/rapportini/${r.id}`)}>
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

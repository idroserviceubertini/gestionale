import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaAttrezzature, chiELHa, type AttrezzaturaElenco } from '../lib/attrezzature'
import { formattaData } from '../lib/formato'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; attrezzature: AttrezzaturaElenco[] }
  | { stato: 'errore'; messaggio: string }

export function AttrezzatureElenco() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const naviga = useNavigate()
  const ricerca = parametri.get('q') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const dove = parametri.get('dove') ?? ''
  const nonAttive = parametri.get('non-attive') === '1'

  useEffect(() => {
    caricaAttrezzature().then(
      (attrezzature) => setLettura({ stato: 'pronto', attrezzature }),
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

  const attrezzature = lettura.stato === 'pronto' ? lettura.attrezzature : []
  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    return attrezzature.filter((a) => {
      if (!nonAttive && !a.attiva) return false
      if (tipo && a.tipo !== tipo) return false
      if (dove === 'magazzino' && a.fuori) return false
      if (dove === 'fuori' && !a.fuori) return false
      if (dove === 'incompleta' && !a.mancanti) return false
      const testo = [a.codice, a.descrizione, a.numero_serie, a.ubicazione, a.note, a.fuori ? chiELHa(a.fuori) : '', a.mancanti]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return parole.every((p) => testo.includes(p))
    })
  }, [attrezzature, ricerca, tipo, dove, nonAttive])
  const nascoste = nonAttive ? 0 : attrezzature.filter((a) => !a.attiva).length
  const fuori = attrezzature.filter((a) => a.attiva && a.fuori).length
  const incomplete = attrezzature.filter((a) => a.attiva && a.mancanti).length
  const filtriAttivi = Boolean(ricerca || tipo || dove || nonAttive)

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/magazzino/attrezzature/nuova" className="pulsante pulsante--primario">
          Nuova attrezzatura
        </Link>
      </IntestazionePagina>

      <SchedeMagazzino />

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Codice, descrizione, numero di serie, chi l'ha presa"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Tutte</option>
                <option value="singola">Attrezzi singoli</option>
                <option value="gruppo">Gruppi di attrezzi</option>
              </select>
            </label>
            <label className="campo">
              <span>Dove si trova</span>
              <select value={dove} onChange={(e) => cambiaParametro('dove', e.target.value)}>
                <option value="">Ovunque</option>
                <option value="magazzino">In magazzino</option>
                <option value="fuori">Fuori, presa da qualcuno</option>
                <option value="incompleta">Rientrata incompleta</option>
              </select>
            </label>
            <label className="spunta filtri__spunta">
              <input
                type="checkbox"
                checked={nonAttive}
                onChange={(e) => cambiaParametro('non-attive', e.target.checked ? '1' : '')}
              />
              Mostra non attive
            </label>
          </div>
          {lettura.stato === 'pronto' && attrezzature.length > 0 && (
            <>
              <div className="riepilogo">
                <p>
                  <strong>{visibili.length}</strong> {visibili.length === 1 ? 'attrezzatura' : 'attrezzature'}
                  {fuori > 0 && <span className="testo-tenue"> · {fuori} fuori dal magazzino</span>}
                  {incomplete > 0 && (
                    <span className="testo-tenue">
                      {' '}
                      · {incomplete} {incomplete === 1 ? 'rientrata incompleta' : 'rientrate incomplete'}
                    </span>
                  )}
                  {nascoste > 0 && <span className="testo-tenue"> · {nascoste} non attive nascoste</span>}
                </p>
                {filtriAttivi && (
                  <button type="button" className="collegamento" onClick={() => setParametri({}, { replace: true })}>
                    Togli i filtri
                  </button>
                )}
              </div>
            </>
          )}
        </ControlliElenco>

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le attrezzature: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && attrezzature.length === 0 && (
          <div className="vuoto">
            <p>
              Non ci sono ancora attrezzature. Aggiungi gli attrezzi speciali, uno per uno, oppure i gruppi di attrezzi che escono
              sempre insieme con un solo codice.
            </p>
          </div>
        )}
        {lettura.stato === 'pronto' && attrezzature.length > 0 && (
          <>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--elenco">
                <thead>
                  <tr>
                    <th className="numero colonna-posizione">#</th>
                    <th>Attrezzatura</th>
                    <th>Codice</th>
                    <th>Dove si trova</th>
                  </tr>
                </thead>
                <tbody>
                  {visibili.map((a, i) => (
                    <tr key={a.id} className={a.attiva ? undefined : 'riga--archiviata'} onClick={() => naviga(`/magazzino/attrezzature/${a.id}`)}>
                      <td className="numero colonna-posizione">{i + 1}</td>
                      <td>
                        <Link
                          to={`/magazzino/attrezzature/${a.id}`}
                          className="collegamento-riga"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {a.descrizione}
                        </Link>
                        {a.tipo === 'gruppo' && (
                          <span className="etichetta etichetta--blu etichetta--spazio">
                            Gruppo, {a.pezzi} {a.pezzi === 1 ? 'voce' : 'voci'}
                          </span>
                        )}
                        {!a.attiva && <span className="etichetta etichetta--spazio">Non attiva</span>}
                        {(a.numero_serie || a.ubicazione) && (
                          <span className="sotto">
                            {[a.numero_serie && `Matricola ${a.numero_serie}`, a.ubicazione].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </td>
                      <td className="non-a-capo codice testo-tenue">{a.codice}</td>
                      <td>
                        {a.fuori ? (
                          <>
                            <span className="etichetta etichetta--attesa">Fuori</span>
                            <span className="sotto">
                              {chiELHa(a.fuori)}, dal {formattaData(a.fuori.preso_il)}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="etichetta etichetta--ok">In magazzino</span>
                            {a.mancanti && <span className="sotto sotto--avviso">Rientrata incompleta: manca {a.mancanti}</span>}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="testo-tenue">
              Le attrezzature non hanno costo e non vanno in fattura: servono a sapere chi le ha prese, quando e per quale
              lavoro. Uscite e rientri si registrano dal terminale di magazzino TC22 leggendo l'etichetta, insieme al materiale.
            </p>
          </>
        )}
      </section>
    </>
  )
}

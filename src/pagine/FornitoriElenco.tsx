import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaFornitori, type FornitoreElenco } from '../lib/fornitori'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; fornitori: FornitoreElenco[] }
  | { stato: 'errore'; messaggio: string }

export function FornitoriElenco() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const naviga = useNavigate()
  const ricerca = parametri.get('q') ?? ''
  const nonAttivi = parametri.get('non-attivi') === '1'

  useEffect(() => {
    caricaFornitori().then(
      (fornitori) => setLettura({ stato: 'pronto', fornitori }),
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

  const fornitori = lettura.stato === 'pronto' ? lettura.fornitori : []
  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    return fornitori.filter((f) => {
      if (!nonAttivi && !f.attivo) return false
      const testo = [f.denominazione, f.partita_iva, f.telefono, f.email, f.note].filter(Boolean).join(' ').toLowerCase()
      return parole.every((p) => testo.includes(p))
    })
  }, [fornitori, ricerca, nonAttivi])
  const nascosti = nonAttivi ? 0 : fornitori.filter((f) => !f.attivo).length

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/magazzino/fornitori/nuovo" className="pulsante pulsante--primario">
          Nuovo fornitore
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
                placeholder="Nome, partita IVA, telefono, email"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="spunta filtri__spunta">
              <input
                type="checkbox"
                checked={nonAttivi}
                onChange={(e) => cambiaParametro('non-attivi', e.target.checked ? '1' : '')}
              />
              Mostra non attivi
            </label>
          </div>
          {lettura.stato === 'pronto' && fornitori.length > 0 && (
            <>
              <div className="riepilogo">
                <p>
                  <strong>{visibili.length}</strong> {visibili.length === 1 ? 'fornitore' : 'fornitori'}
                  {nascosti > 0 && <span className="testo-tenue"> · {nascosti} non attivi nascosti</span>}
                </p>
              </div>
            </>
          )}
        </ControlliElenco>

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere i fornitori: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && fornitori.length === 0 && (
          <div className="vuoto">
            <p>Non ci sono ancora fornitori. Aggiungili qui o importando gli articoli con la colonna "Fornitore".</p>
          </div>
        )}
        {lettura.stato === 'pronto' && fornitori.length > 0 && (
          <>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--elenco">
                <thead>
                  <tr>
                    <th className="numero colonna-posizione">#</th>
                    <th>Fornitore</th>
                    <th className="numero">Articoli</th>
                    <th>Telefono</th>
                    <th className="solo-schermo-largo">Email</th>
                    <th className="solo-schermo-largo">Partita IVA</th>
                  </tr>
                </thead>
                <tbody>
                  {visibili.map((f, i) => (
                    <tr key={f.id} className={f.attivo ? undefined : 'riga--archiviata'} onClick={() => naviga(`/magazzino/fornitori/${f.id}`)}>
                      <td className="numero colonna-posizione">{i + 1}</td>
                      <td>
                        <Link to={`/magazzino/fornitori/${f.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                          {f.denominazione}
                        </Link>
                        {!f.attivo && <span className="etichetta etichetta--spazio">Non attivo</span>}
                      </td>
                      <td className="numero">
                        {f.articoli > 0 ? (
                          <Link to={`/magazzino?fornitore=${f.id}`} onClick={(e) => e.stopPropagation()}>
                            {f.articoli}
                          </Link>
                        ) : (
                          <span className="testo-tenue">0</span>
                        )}
                      </td>
                      <td className="non-a-capo">{f.telefono}</td>
                      <td className="solo-schermo-largo">{f.email}</td>
                      <td className="non-a-capo solo-schermo-largo">{f.partita_iva}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="testo-tenue">
              Il numero di articoli conta quelli che hanno il fornitore come fornitore abituale. Caricando la fattura elettronica
              l'app riconosce il fornitore dalla partita IVA.
            </p>
          </>
        )}
      </section>
    </>
  )
}

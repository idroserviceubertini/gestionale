import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { caricaBolleCaricate, type BollaCaricata } from '../lib/bolleCaricate'
import { formattaData, formattaDataOra } from '../lib/formato'

type Stato = { stato: 'caricamento' } | { stato: 'pronto'; bolle: BollaCaricata[] } | { stato: 'errore'; messaggio: string }

/** Lo storico delle bolle caricate, dal foglio Carichi o dalle foto, dalla più recente. */
export function BolleCaricate() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const naviga = useNavigate()
  const ricerca = parametri.get('q') ?? ''

  useEffect(() => {
    caricaBolleCaricate().then(
      (bolle) => setLettura({ stato: 'pronto', bolle }),
      (e: Error) => setLettura({ stato: 'errore', messaggio: e.message }),
    )
  }, [])

  const bolle = lettura.stato === 'pronto' ? lettura.bolle : []
  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    return bolle.filter((b) => {
      const testo = [b.numero, b.fornitore?.denominazione, b.lavoro?.codice, b.lavoro?.titolo, b.note].filter(Boolean).join(' ').toLowerCase()
      return parole.every((p) => testo.includes(p))
    })
  }, [bolle, ricerca])

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/magazzino/bolle" className="pulsante pulsante--primario">
          Carica una bolla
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
                placeholder="Numero, fornitore, lavoro"
                value={ricerca}
                onChange={(e) => setParametri(e.target.value ? { q: e.target.value } : {}, { replace: true })}
              />
            </label>
          </div>
          {lettura.stato === 'pronto' && bolle.length > 0 && (
            <div className="riepilogo">
              <p>
                <strong>{visibili.length}</strong> {visibili.length === 1 ? 'bolla' : 'bolle'}, dall'ultima caricata
              </p>
            </div>
          )}
        </ControlliElenco>

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le bolle: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && bolle.length === 0 && (
          <div className="vuoto">
            <p>Nessuna bolla caricata. Le bolle entrano qui quando le carichi dalle foto o dal foglio Carichi.</p>
          </div>
        )}
        {visibili.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--elenco">
              <thead>
                <tr>
                  <th>Bolla</th>
                  <th>Fornitore</th>
                  <th>Consegnata</th>
                  <th className="numero">Righe</th>
                  <th className="solo-schermo-largo">Caricata</th>
                </tr>
              </thead>
              <tbody>
                {visibili.map((b) => (
                  <tr key={b.id} onClick={() => naviga(`/magazzino/bolle-caricate/${b.id}`)}>
                    <td className="non-a-capo">
                      <Link to={`/magazzino/bolle-caricate/${b.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                        n. {b.numero}
                      </Link>
                      <span className="sotto">del {formattaData(b.data)}</span>
                    </td>
                    <td>{b.fornitore?.denominazione}</td>
                    <td>
                      {b.destinazione === 'lavoro' ? (
                        b.lavoro ? (
                          <Link to={`/lavori/${b.lavoro.id}`} onClick={(e) => e.stopPropagation()}>
                            {[b.lavoro.codice, b.lavoro.titolo].filter(Boolean).join(' ')}
                          </Link>
                        ) : (
                          'In cantiere'
                        )
                      ) : (
                        'In magazzino'
                      )}
                    </td>
                    <td className="numero">{b.righe}</td>
                    <td className="non-a-capo solo-schermo-largo">
                      {formattaDataOra(b.creatoIl)}
                      <span className="sotto">{b.bollaFoto ? 'Dalle foto' : 'Dal foglio Carichi'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {lettura.stato === 'pronto' && bolle.length > 0 && visibili.length === 0 && <p className="testo-tenue">Nessuna bolla trovata.</p>}
      </section>
    </>
  )
}

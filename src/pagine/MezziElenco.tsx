import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedeScadenze } from '../componenti/SchedeScadenze'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData } from '../lib/formato'
import {
  caricaMezzi,
  caricaScadenze,
  infoSituazione,
  oggiInTesto,
  situazione,
  type Mezzo,
  type ScadenzaCompleta,
} from '../lib/scadenze'

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; mezzi: Mezzo[]; scadenze: ScadenzaCompleta[] }
  | { stato: 'errore'; messaggio: string }

/** I furgoni con la prossima scadenza di ciascuno. */
export function MezziElenco() {
  const [lettura, setLettura] = useState<Lettura>({ stato: 'caricamento' })
  const [nonAttivi, setNonAttivi] = useState(false)
  const naviga = useNavigate()

  useEffect(() => {
    Promise.all([caricaMezzi(), caricaScadenze()]).then(
      ([mezzi, scadenze]) => setLettura({ stato: 'pronto', mezzi, scadenze: scadenze.filter((s) => s.mezzo_id && !s.fatta) }),
      (errore: Error) => setLettura({ stato: 'errore', messaggio: errore.message }),
    )
  }, [])

  const oggi = oggiInTesto()
  const mezzi = lettura.stato === 'pronto' ? lettura.mezzi : []
  const prossime = useMemo(() => {
    const mappa = new Map<string, ScadenzaCompleta[]>()
    if (lettura.stato !== 'pronto') return mappa
    for (const s of lettura.scadenze) mappa.set(s.mezzo_id!, [...(mappa.get(s.mezzo_id!) ?? []), s])
    return mappa
  }, [lettura])
  const visibili = mezzi.filter((m) => nonAttivi || m.attivo)
  const nascosti = mezzi.length - mezzi.filter((m) => m.attivo).length

  return (
    <>
      <IntestazionePagina titolo="Scadenze" guida="uso/09-scadenze">
        <Link to="/scadenze/furgoni/nuovo" className="pulsante pulsante--primario">
          Nuovo furgone
        </Link>
      </IntestazionePagina>

      <SchedeScadenze />

      <section className="scheda">
        <p className="testo-tenue">
          I furgoni dell'azienda con tagliando, revisione, assicurazione, bollo e gomme. Apri un furgone per vedere e aggiungere le sue
          scadenze.
        </p>
        {nascosti > 0 && (
          <label className="spunta">
            <input type="checkbox" checked={nonAttivi} onChange={(e) => setNonAttivi(e.target.checked)} />
            Mostra non attivi ({nascosti})
          </label>
        )}
        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere i furgoni: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && mezzi.length === 0 && (
          <div className="vuoto">
            <p>Non ci sono ancora furgoni. Aggiungili con Nuovo furgone: targa e descrizione.</p>
          </div>
        )}
        {visibili.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--elenco">
              <thead>
                <tr>
                  <th>Targa</th>
                  <th>Furgone</th>
                  <th>Prossima scadenza</th>
                  <th className="numero solo-schermo-largo">Aperte</th>
                </tr>
              </thead>
              <tbody>
                {visibili.map((m) => {
                  const sue = prossime.get(m.id) ?? []
                  const prima = sue[0]
                  const info = prima ? infoSituazione(situazione(prima, oggi)) : null
                  return (
                    <tr key={m.id} className={m.attivo ? undefined : 'riga--archiviata'} onClick={() => naviga(`/scadenze/furgoni/${m.id}`)}>
                      <td className="non-a-capo">
                        <Link to={`/scadenze/furgoni/${m.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                          {m.targa}
                        </Link>
                        {!m.attivo && <span className="etichetta etichetta--spazio">Non attivo</span>}
                      </td>
                      <td>{m.descrizione}</td>
                      <td>
                        {prima && info ? (
                          <>
                            <span className={info.classe}>{info.etichetta}</span> {prima.titolo}, {formattaData(prima.data_scadenza)}
                          </>
                        ) : (
                          <span className="testo-tenue">Nessuna</span>
                        )}
                      </td>
                      <td className="numero solo-schermo-largo">{sue.length}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

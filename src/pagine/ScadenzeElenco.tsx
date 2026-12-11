import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedeScadenze } from '../componenti/SchedeScadenze'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData } from '../lib/formato'
import { AMBITI, etichettaRicorrenza, etichettaValidita, infoSituazione, nomeTipo, oggiInTesto, quandoScade, situazione, tipiPerAmbito } from '../lib/scadenze'
import { useImpostazioni } from '../lib/useImpostazioni'
import { useTipiScadenza } from '../lib/useTipiScadenza'
import { caricaVoci, type VoceScadenza } from '../lib/vociScadenza'

type Lettura = { stato: 'caricamento' } | { stato: 'pronto'; scadenze: VoceScadenza[] } | { stato: 'errore'; messaggio: string }

const VISTE = [
  { valore: 'da-guardare', etichetta: 'Da guardare' },
  { valore: 'aperte', etichetta: 'Tutte le aperte' },
  { valore: 'fatte', etichetta: 'Fatte' },
] as const
type Vista = (typeof VISTE)[number]['valore']

export function ScadenzeElenco() {
  const [lettura, setLettura] = useState<Lettura>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const naviga = useNavigate()
  const ricerca = parametri.get('q') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const ambito = parametri.get('ambito') ?? ''
  const vistaScelta = parametri.get('vista') as Vista | null
  const tipi = useTipiScadenza()
  const impostazioni = useImpostazioni()
  const preavviso = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.giorni_preavviso_predefiniti : null

  useEffect(() => {
    if (!tipi || preavviso === null) return
    caricaVoci(tipi, preavviso).then(
      (scadenze) => setLettura({ stato: 'pronto', scadenze }),
      (errore: Error) => setLettura({ stato: 'errore', messaggio: errore.message }),
    )
  }, [tipi, preavviso])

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

  const oggi = oggiInTesto()
  const scadenze = lettura.stato === 'pronto' ? lettura.scadenze : []
  const conteggi = useMemo(() => {
    const c = { scaduta: 0, avviso: 0, prossima: 0, fatta: 0 }
    for (const s of scadenze) c[situazione(s, oggi)]++
    return c
  }, [scadenze, oggi])
  // Si parte da "Da guardare" quando c'è qualcosa, altrimenti da tutte le aperte.
  const vista: Vista = vistaScelta ?? (conteggi.scaduta + conteggi.avviso > 0 ? 'da-guardare' : 'aperte')

  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    const elenco = scadenze.filter((s) => {
      const v = situazione(s, oggi)
      if (vista === 'da-guardare' && v !== 'scaduta' && v !== 'avviso') return false
      if (vista === 'aperte' && v === 'fatta') return false
      if (vista === 'fatte' && v !== 'fatta') return false
      if (ambito && s.ambito !== ambito) return false
      if (tipo && s.tipo !== tipo) return false
      const testo = [s.titolo, nomeTipo(tipi, s.tipo), s.collegamento, s.ente, s.note].filter(Boolean).join(' ').toLowerCase()
      return parole.every((p) => testo.includes(p))
    })
    // Le fatte dalla più recente, le altre dalla più vicina.
    return vista === 'fatte' ? elenco.reverse() : elenco
  }, [scadenze, oggi, vista, ambito, tipo, ricerca, tipi])

  return (
    <>
      <IntestazionePagina titolo="Scadenze" guida="uso/09-scadenze">
        <Link to="/scadenze/nuova" className="pulsante pulsante--primario">
          Nuova scadenza
        </Link>
      </IntestazionePagina>

      <SchedeScadenze />

      <section className="scheda">
        <p className="testo-tenue">
          Azienda, mezzi, personale, clienti e attrezzature. Una scadenza è <strong>in arrivo</strong> quando entra nei giorni di
          preavviso. Quando è fatta, segnala come fatta: se si ripete, l'app prepara la prossima. Corsi, patentini e visite si
          rinnovano dalla scheda del documento, in Ore e personale.
        </p>

        <nav className="schede-filtro" aria-label="Quali scadenze">
          {VISTE.map((v) => (
            <button
              key={v.valore}
              type="button"
              className={vista === v.valore ? 'schede-filtro__voce schede-filtro__voce--attiva' : 'schede-filtro__voce'}
              aria-pressed={vista === v.valore}
              onClick={() => cambiaParametro('vista', v.valore)}
            >
              {v.etichetta}
              {v.valore === 'da-guardare' && conteggi.scaduta + conteggi.avviso > 0 && ` (${conteggi.scaduta + conteggi.avviso})`}
            </button>
          ))}
        </nav>

        <ControlliElenco>
          <div className="filtri">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Cosa, persona, cliente, targa, ente, note"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Di chi</span>
              <select
                value={ambito}
                onChange={(e) => {
                  cambiaParametro('ambito', e.target.value)
                  cambiaParametro('tipo', '')
                }}
              >
                <option value="">Tutto</option>
                {AMBITI.map((a) => (
                  <option key={a.valore} value={a.valore}>
                    {a.etichetta}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Tutti i tipi</option>
                {tipiPerAmbito(tipi ?? [], ambito ? [ambito] : undefined).map((g) => (
                  <optgroup key={g.valore} label={g.etichetta}>
                    {g.tipi.map((t) => (
                      <option key={t.codice} value={t.codice}>
                        {t.nome}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          {lettura.stato === 'pronto' && scadenze.length > 0 && (
            <div className="riepilogo">
              <p>
                <strong>{visibili.length}</strong> {visibili.length === 1 ? 'scadenza' : 'scadenze'}
                <span className="testo-tenue">
                  {' '}
                  · {conteggi.scaduta} {conteggi.scaduta === 1 ? 'scaduta' : 'scadute'}, {conteggi.avviso} in arrivo, {conteggi.prossima} più avanti
                </span>
              </p>
            </div>
          )}
        </ControlliElenco>

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le scadenze: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && scadenze.length === 0 && (
          <div className="vuoto">
            <p>
              Non ci sono ancora scadenze. Aggiungile con Nuova scadenza, o dalla scheda di un mezzo, di un cliente, di un lavoro o di
              una persona.
            </p>
          </div>
        )}
        {lettura.stato === 'pronto' && scadenze.length > 0 && visibili.length === 0 && (
          <div className="vuoto">
            <p>{vista === 'da-guardare' ? 'Niente di scaduto o in arrivo.' : 'Nessuna scadenza con questi filtri.'}</p>
          </div>
        )}
        {visibili.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--elenco">
              <thead>
                <tr>
                  <th>Scadenza</th>
                  <th>Cosa</th>
                  <th>Di chi</th>
                  <th className="solo-schermo-largo">Ripetizione</th>
                </tr>
              </thead>
              <tbody>
                {visibili.map((s) => {
                  const info = infoSituazione(situazione(s, oggi))
                  return (
                    <tr key={s.chiave} className={s.fatta ? 'riga--archiviata' : undefined} onClick={() => naviga(s.indirizzo)}>
                      <td className="non-a-capo">
                        <span className="forte">{formattaData(s.data_scadenza)}</span>
                        <span className="sotto">
                          <span className={info.classe}>{info.etichetta}</span> {quandoScade(s, oggi)}
                        </span>
                      </td>
                      <td>
                        <Link to={s.indirizzo} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                          {s.titolo}
                        </Link>
                        <span className="sotto">
                          {nomeTipo(tipi, s.tipo)}
                          {s.ente && ` · ${s.ente}`}
                        </span>
                      </td>
                      <td>{s.collegamento || <span className="testo-tenue">Azienda</span>}</td>
                      <td className="solo-schermo-largo">
                        {s.origine === 'personale'
                          ? `Validità ${etichettaValidita(s.ricorrenza_mesi)}`
                          : etichettaRicorrenza(s.ricorrenza_mesi, s.ricorrenza_settimane)}
                      </td>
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

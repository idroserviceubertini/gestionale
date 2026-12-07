import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedePersonale } from '../componenti/SchedePersonale'
import { Caricamento } from '../componenti/SchermataSemplice'
import { avvisiPersona, caricaPersonale, mostraSoprannome, nomeCompleto, type PersonaConSoprannomi } from '../lib/personale'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; persone: PersonaConSoprannomi[] }
  | { stato: 'errore'; messaggio: string }

const CONTROLLI = {
  'senza-soprannome': 'Senza soprannome',
  'senza-cognome': 'Senza cognome',
  'con-avvisi': 'Tutti i dati da completare',
} as const

type Controllo = keyof typeof CONTROLLI

/** Testo su cui si cerca: nome, cognome, soprannomi, qualifica, recapiti. */
function testoRicerca(p: PersonaConSoprannomi): string {
  return [p.nome, p.cognome, ...p.soprannomi, p.qualifica, p.telefono, p.email].filter(Boolean).join(' ').toLowerCase()
}

export function PersonaleElenco() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const naviga = useNavigate()

  const ricerca = parametri.get('q') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const controllo = (parametri.get('controllo') ?? '') as Controllo | ''
  const nonAttivi = parametri.get('non-attivi') === '1'

  useEffect(() => {
    caricaPersonale().then(
      (persone) => setLettura({ stato: 'pronto', persone }),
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

  const persone = lettura.stato === 'pronto' ? lettura.persone : []

  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    return persone.filter((p) => {
      if (!nonAttivi && !p.attivo) return false
      if (tipo === 'interni' && !p.interno) return false
      if (tipo === 'esterni' && p.interno) return false
      if (controllo === 'senza-soprannome' && p.soprannomi.length > 0) return false
      if (controllo === 'senza-cognome' && p.cognome) return false
      if (controllo === 'con-avvisi' && avvisiPersona(p).length === 0) return false
      if (parole.length) {
        const testo = testoRicerca(p)
        if (!parole.every((parola) => testo.includes(parola))) return false
      }
      return true
    })
  }, [persone, ricerca, tipo, controllo, nonAttivi])

  const nonAttiviNascosti = nonAttivi ? 0 : persone.filter((p) => !p.attivo).length
  const filtriAttivi = Boolean(ricerca || tipo || controllo || nonAttivi)

  return (
    <>
      <IntestazionePagina titolo="Ore e personale" guida="uso/05-personale">
        <Link to="/personale/nuovo" className="pulsante pulsante--primario">
          Nuova persona
        </Link>
      </IntestazionePagina>
      <SchedePersonale />

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Nome, cognome, soprannome, qualifica, telefono"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Interni o esterni</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Tutti</option>
                <option value="interni">Interni</option>
                <option value="esterni">Esterni</option>
              </select>
            </label>
            <label className="campo">
              <span>Controlli</span>
              <select value={controllo} onChange={(e) => cambiaParametro('controllo', e.target.value)}>
                <option value="">Nessuno</option>
                {Object.entries(CONTROLLI).map(([valore, etichetta]) => (
                  <option key={valore} value={valore}>
                    {etichetta}
                  </option>
                ))}
              </select>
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
          {lettura.stato === 'pronto' && persone.length > 0 && (
            <>
              <div className="riepilogo">
                <p>
                  <strong>{visibili.length}</strong> {visibili.length === 1 ? 'persona' : 'persone'}
                  {nonAttiviNascosti > 0 && <span className="testo-tenue"> · {nonAttiviNascosti} non attive nascoste</span>}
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
            Impossibile leggere il personale: {lettura.messaggio}
          </p>
        )}

        {lettura.stato === 'pronto' && persone.length === 0 && (
          <div className="vuoto">
            <p>Non c'è ancora nessuno. Aggiungi le persone con i soprannomi che scrivono sui rapportini.</p>
          </div>
        )}

        {lettura.stato === 'pronto' && persone.length > 0 && (
          <>
            {visibili.length === 0 ? (
              <p className="testo-tenue">Nessuna persona corrisponde ai filtri.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--elenco">
                  <thead>
                    <tr>
                      <th className="numero colonna-posizione">#</th>
                      <th>Persona</th>
                      <th>Soprannomi sui rapportini</th>
                      <th>Qualifica</th>
                      <th>Tipo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibili.map((p, i) => {
                      const avvisi = avvisiPersona(p)
                      return (
                        <tr
                          key={p.id}
                          className={p.attivo ? undefined : 'riga--archiviata'}
                          onClick={() => naviga(`/personale/${p.id}`)}
                        >
                          <td className="numero colonna-posizione">{i + 1}</td>
                          <td>
                            <Link to={`/personale/${p.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                              {nomeCompleto(p)}
                            </Link>
                            {!p.attivo && <span className="etichetta etichetta--spazio">Non attivo</span>}
                            {avvisi.length > 0 && (
                              <span className="etichetta etichetta--attesa etichetta--spazio" title={avvisi.join(' ')}>
                                Da completare
                              </span>
                            )}
                          </td>
                          <td>
                            {p.soprannomi.length > 0 ? (
                              p.soprannomi.map(mostraSoprannome).join(', ')
                            ) : (
                              <span className="testo-tenue">Nessuno</span>
                            )}
                          </td>
                          <td>{p.qualifica}</td>
                          <td>
                            <span className="etichetta">{p.interno ? 'Interno' : 'Esterno'}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="testo-tenue">
              Le ore di ogni persona, dai rapportini e d'ufficio, sono nella scheda <Link to="/personale/ore">Ore</Link>. L'export
              mensile per il consulente paghe arriva più avanti.
            </p>
          </>
        )}
      </section>
    </>
  )
}

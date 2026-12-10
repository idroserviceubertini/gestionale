import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useStampaEtichette } from '../componenti/Etichette'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  aggiornaArticoli,
  caricaArticoli,
  CONTROLLI_ARTICOLI,
  controlliArticolo,
  euro,
  leggiNumero,
  numeroInTesto,
  percentuale,
  type Articolo,
  type ControlloArticolo,
} from '../lib/articoli'
import { caricaCodiciFornitore, type CodiceFornitore } from '../lib/codiciFornitore'
import { caricaFornitori, type FornitoreElenco } from '../lib/fornitori'
import { esportaArticoli, nomeFileExportArticoli } from '../lib/esportaArticoli'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; articoli: Articolo[]; fornitori: FornitoreElenco[]; codici: CodiceFornitore[] }
  | { stato: 'errore'; messaggio: string }

interface Colonna {
  chiave: string
  etichetta: string
  valore: (a: Articolo) => string | number
  numerica?: boolean
  soloSchermoLargo?: boolean
}

const COLONNE: Colonna[] = [
  { chiave: 'codice', etichetta: 'Codice', valore: (a) => a.codice },
  { chiave: 'descrizione', etichetta: 'Descrizione', valore: (a) => a.descrizione },
  { chiave: 'unita', etichetta: 'U.M.', valore: (a) => a.unita_misura, soloSchermoLargo: true },
  { chiave: 'costo', etichetta: 'Costo netto', valore: (a) => a.costo_acquisto ?? -1, numerica: true },
  { chiave: 'ricarico', etichetta: 'Ricarico', valore: (a) => a.ricarico_percentuale ?? -1, numerica: true, soloSchermoLargo: true },
  { chiave: 'prezzo', etichetta: 'Prezzo di vendita', valore: (a) => a.prezzo_vendita ?? -1, numerica: true },
  { chiave: 'giacenza', etichetta: 'Giacenza', valore: (a) => a.giacenza ?? -Infinity, numerica: true, soloSchermoLargo: true },
]

const confronto = new Intl.Collator('it', { sensitivity: 'base', numeric: true })

/** Testo su cui si cerca: codice, descrizione, marca, fornitore, ubicazione, note e codici dei fornitori. */
function testoRicerca(a: Articolo, codici: string[]): string {
  return [a.codice, a.descrizione, a.marca, a.fornitore, a.ubicazione, a.note, ...codici, ...codici.map((c) => c.replace(/\s/g, ''))]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

export function ArticoliElenco() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const [selezionati, setSelezionati] = useState<Set<string>>(new Set())
  const [nuovoRicarico, setNuovoRicarico] = useState('')
  const [nuovoFornitore, setNuovoFornitore] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)
  const naviga = useNavigate()
  const etichette = useStampaEtichette()

  const ricerca = parametri.get('q') ?? ''
  const tipo = parametri.get('tipo') ?? ''
  const fornitore = parametri.get('fornitore') ?? ''
  const controllo = (parametri.get('controllo') ?? '') as ControlloArticolo | ''
  const nonAttivi = parametri.get('non-attivi') === '1'
  const ordine = parametri.get('ordine') ?? 'codice'
  const discendente = parametri.get('verso') === 'giu'

  const carica = useCallback(async () => {
    try {
      const [articoli, fornitori, codici] = await Promise.all([caricaArticoli(), caricaFornitori(), caricaCodiciFornitore()])
      setLettura({ stato: 'pronto', articoli, fornitori, codici })
    } catch (errore) {
      setLettura({ stato: 'errore', messaggio: (errore as Error).message })
    }
  }, [])

  useEffect(() => {
    void carica()
  }, [carica])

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
    setSelezionati(new Set())
  }

  function cambiaOrdine(chiave: string) {
    setParametri(
      (attuali) => {
        const nuovi = new URLSearchParams(attuali)
        const stessa = (attuali.get('ordine') ?? 'codice') === chiave
        nuovi.set('ordine', chiave)
        if (stessa && attuali.get('verso') !== 'giu') nuovi.set('verso', 'giu')
        else nuovi.delete('verso')
        return nuovi
      },
      { replace: true },
    )
  }

  const articoli = lettura.stato === 'pronto' ? lettura.articoli : []
  const fornitori = lettura.stato === 'pronto' ? lettura.fornitori : []
  const codici = useMemo(() => (lettura.stato === 'pronto' ? lettura.codici : []), [lettura])
  const codiciDi = useMemo(() => {
    const mappa = new Map<string, string[]>()
    for (const c of codici) mappa.set(c.articolo_id, [...(mappa.get(c.articolo_id) ?? []), c.codice])
    return mappa
  }, [codici])

  const visibili = useMemo(() => {
    const parole = ricerca.toLowerCase().split(/\s+/).filter(Boolean)
    const oggi = new Date()
    const filtrati = articoli.filter((a) => {
      if (!nonAttivi && !a.attivo) return false
      if (tipo && a.tipo !== tipo) return false
      if (fornitore === 'nessuno' && a.fornitore_id) return false
      if (fornitore && fornitore !== 'nessuno' && a.fornitore_id !== fornitore) return false
      if (controllo) {
        const esiti = controlliArticolo(a, oggi)
        if (controllo === 'con-avvisi' ? esiti.length === 0 : !esiti.some((e) => e.controllo === controllo)) return false
      }
      if (parole.length) {
        const testo = testoRicerca(a, codiciDi.get(a.id) ?? [])
        if (!parole.every((parola) => testo.includes(parola))) return false
      }
      return true
    })
    const colonna = COLONNE.find((c) => c.chiave === ordine) ?? COLONNE[0]
    return filtrati.sort((a, b) => {
      const va = colonna.valore(a)
      const vb = colonna.valore(b)
      const esito = typeof va === 'number' && typeof vb === 'number' ? va - vb : confronto.compare(String(va), String(vb))
      return discendente ? -esito : esito
    })
  }, [articoli, codiciDi, ricerca, tipo, fornitore, controllo, nonAttivi, ordine, discendente])

  const nonAttiviNascosti = nonAttivi ? 0 : articoli.filter((a) => !a.attivo).length
  const idSelezionati = visibili.filter((a) => selezionati.has(a.id)).map((a) => a.id)
  const tuttiSelezionati = visibili.length > 0 && idSelezionati.length === visibili.length

  function selezionaTutti() {
    setSelezionati(tuttiSelezionati ? new Set() : new Set(visibili.map((a) => a.id)))
  }

  function selezionaUno(id: string) {
    setSelezionati((attuali) => {
      const nuovi = new Set(attuali)
      if (nuovi.has(id)) nuovi.delete(id)
      else nuovi.add(id)
      return nuovi
    })
  }

  async function applica(modifiche: Parameters<typeof aggiornaArticoli>[1], descrizione: string) {
    setInCorso(true)
    setEsito(null)
    try {
      await aggiornaArticoli(idSelezionati, modifiche)
      setEsito({ tipo: 'ok', testo: `${descrizione}: ${idSelezionati.length} ${idSelezionati.length === 1 ? 'articolo' : 'articoli'}.` })
      setSelezionati(new Set())
      setNuovoRicarico('')
      setNuovoFornitore('')
      await carica()
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  function applicaRicarico() {
    const valore = leggiNumero(nuovoRicarico, false)
    if (valore === null || !Number.isFinite(valore) || valore < 0 || valore >= 100000) {
      setEsito({ tipo: 'errore', testo: 'Scrivi il ricarico come percentuale da 0 in su, per esempio 35 o 42,5.' })
      return
    }
    const ricarico = Math.round(valore * 10000) / 10000
    void applica({ ricarico_percentuale: ricarico }, `Ricarico portato al ${numeroInTesto(ricarico, 0, 4)}%`)
  }

  async function esporta() {
    setEsito(null)
    setInCorso(true)
    try {
      const nomeFile = nomeFileExportArticoli()
      await esportaArticoli(visibili, nomeFile, { fornitori: fornitori.filter((f) => f.attivo), codici })
      setEsito({
        tipo: 'ok',
        testo: `Scaricato ${nomeFile} con ${visibili.length} ${visibili.length === 1 ? 'articolo' : 'articoli'}: lo trovi nella cartella dei download.`,
      })
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Export non riuscito: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  const filtriAttivi = Boolean(ricerca || tipo || fornitore || controllo || nonAttivi)
  const fornitoriAttivi = fornitori.filter((f) => f.attivo)

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/magazzino/carica" className="pulsante pulsante--secondario">
          Carica bolle e fatture
        </Link>
        <Link to="/magazzino/importa" className="pulsante pulsante--secondario">
          Importa
        </Link>
        <Link to="/terminale" className="pulsante pulsante--secondario" title="La schermata del TC22, per provarla o registrare dal banco">
          Terminale
        </Link>
        <button
          type="button"
          className="pulsante pulsante--secondario"
          onClick={() => void esporta()}
          disabled={visibili.length === 0 || inCorso}
          title="Scarica in Excel gli articoli che vedi nell'elenco"
        >
          Esporta
        </button>
        <Link to="/magazzino/articoli/nuovo" className="pulsante pulsante--primario">
          Nuovo articolo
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
                placeholder="Codice, descrizione, marca, fornitore, ubicazione"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Tipo</span>
              <select value={tipo} onChange={(e) => cambiaParametro('tipo', e.target.value)}>
                <option value="">Tutti</option>
                <option value="materiale">Materiali</option>
                <option value="lavorazione">Lavorazioni</option>
              </select>
            </label>
            <label className="campo">
              <span>Fornitore</span>
              <select value={fornitore} onChange={(e) => cambiaParametro('fornitore', e.target.value)}>
                <option value="">Tutti</option>
                {fornitori.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.denominazione}
                    {f.attivo ? '' : ' (non attivo)'}
                  </option>
                ))}
                <option value="nessuno">Senza fornitore</option>
              </select>
            </label>
            <label className="campo">
              <span>Controlli</span>
              <select value={controllo} onChange={(e) => cambiaParametro('controllo', e.target.value)}>
                <option value="">Nessuno</option>
                {Object.entries(CONTROLLI_ARTICOLI).map(([valore, etichetta]) => (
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
          {lettura.stato === 'pronto' && articoli.length > 0 && (
            <>
              <div className="riepilogo">
                <p>
                  <strong>{visibili.length}</strong> {visibili.length === 1 ? 'articolo' : 'articoli'}
                  {nonAttiviNascosti > 0 && <span className="testo-tenue"> · {nonAttiviNascosti} non attivi nascosti</span>}
                </p>
                {filtriAttivi && (
                  <button type="button" className="collegamento" onClick={() => setParametri({}, { replace: true })}>
                    Togli i filtri
                  </button>
                )}
              </div>

              {idSelezionati.length > 0 && (
                <div className="barra-selezione" role="region" aria-label="Azioni sugli articoli selezionati">
                  <strong>{idSelezionati.length} selezionati</strong>
                  <label className="barra-selezione__gruppo">
                    <span className="nascosto">Nuovo ricarico in percentuale</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="campo-breve"
                      placeholder="Ricarico %"
                      value={nuovoRicarico}
                      onChange={(e) => setNuovoRicarico(e.target.value)}
                      disabled={inCorso}
                    />
                  </label>
                  <button
                    type="button"
                    className="pulsante pulsante--primario"
                    disabled={!nuovoRicarico.trim() || inCorso}
                    onClick={applicaRicarico}
                  >
                    Applica il ricarico
                  </button>
                  <button
                    type="button"
                    className="pulsante pulsante--secondario"
                    disabled={inCorso}
                    onClick={() => void applica({ ricarico_percentuale: null }, 'Ricarico predefinito')}
                    title="Toglie il ricarico proprio: vale quello delle Impostazioni"
                  >
                    Usa il predefinito
                  </button>
                  <label className="barra-selezione__gruppo">
                    <span className="nascosto">Fornitore abituale</span>
                    <select value={nuovoFornitore} onChange={(e) => setNuovoFornitore(e.target.value)} disabled={inCorso}>
                      <option value="">Cambia fornitore in...</option>
                      {fornitoriAttivi.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.denominazione}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="pulsante pulsante--secondario"
                    disabled={!nuovoFornitore || inCorso}
                    onClick={() =>
                      void applica(
                        { fornitore_id: nuovoFornitore },
                        `Fornitore cambiato in ${fornitori.find((f) => f.id === nuovoFornitore)?.denominazione ?? ''}`,
                      )
                    }
                  >
                    Applica
                  </button>
                  <button
                    type="button"
                    className="pulsante pulsante--secondario"
                    disabled={inCorso}
                    onClick={() => void applica({ attivo: !nonAttivi ? false : true }, nonAttivi ? 'Riattivati' : 'Disattivati')}
                  >
                    {nonAttivi ? 'Riattiva' : 'Disattiva'}
                  </button>
                  <button
                    type="button"
                    className="pulsante pulsante--secondario"
                    disabled={inCorso}
                    onClick={() =>
                      etichette.stampa(
                        visibili.filter((a) => selezionati.has(a.id)).map((a) => ({ codice: a.codice, descrizione: a.descrizione })),
                      )
                    }
                  >
                    Stampa etichette
                  </button>
                </div>
              )}
            </>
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
            Impossibile leggere gli articoli: {lettura.messaggio}
          </p>
        )}

        {lettura.stato === 'pronto' && articoli.length === 0 && (
          <div className="vuoto">
            <p>Non ci sono ancora articoli. Aggiungili uno alla volta oppure importali da un file Excel o CSV.</p>
          </div>
        )}

        {lettura.stato === 'pronto' && articoli.length > 0 && (
          <>
            {etichette.elemento}

            {visibili.length === 0 ? (
              <p className="testo-tenue">Nessun articolo corrisponde ai filtri.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--elenco">
                  <thead>
                    <tr>
                      <th className="colonna-spunta">
                        <input
                          type="checkbox"
                          aria-label="Seleziona tutti gli articoli dell'elenco"
                          checked={tuttiSelezionati}
                          onChange={selezionaTutti}
                        />
                      </th>
                      <th className="numero colonna-posizione">#</th>
                      {COLONNE.map((colonna) => {
                        const attiva = ordine === colonna.chiave
                        const classi = [colonna.soloSchermoLargo ? 'solo-schermo-largo' : '', colonna.numerica ? 'numero' : '']
                          .filter(Boolean)
                          .join(' ')
                        return (
                          <th
                            key={colonna.chiave}
                            className={classi || undefined}
                            aria-sort={attiva ? (discendente ? 'descending' : 'ascending') : undefined}
                          >
                            <button type="button" className="ordina" onClick={() => cambiaOrdine(colonna.chiave)}>
                              {colonna.etichetta}
                              <span className="ordina__freccia" aria-hidden="true">
                                {attiva ? (discendente ? '↓' : '↑') : ''}
                              </span>
                            </button>
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {visibili.map((a, i) => {
                      const avvisi = controlliArticolo(a)
                      return (
                        <tr
                          key={a.id}
                          className={a.attivo ? undefined : 'riga--archiviata'}
                          onClick={() => naviga(`/magazzino/articoli/${a.id}`)}
                        >
                          <td className="colonna-spunta" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`Seleziona ${a.codice}`}
                              checked={selezionati.has(a.id)}
                              onChange={() => selezionaUno(a.id)}
                            />
                          </td>
                          <td className="numero colonna-posizione">{i + 1}</td>
                          <td className="non-a-capo">
                            <Link
                              to={`/magazzino/articoli/${a.id}`}
                              className="collegamento-riga codice"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {a.codice}
                            </Link>
                          </td>
                          <td>
                            {a.descrizione}
                            {a.tipo === 'lavorazione' && <span className="etichetta etichetta--blu etichetta--spazio">Lavorazione</span>}
                            {!a.attivo && <span className="etichetta etichetta--spazio">Non attivo</span>}
                            {avvisi.length > 0 && (
                              <span
                                className="etichetta etichetta--attesa etichetta--spazio"
                                title={avvisi.map((x) => x.testo).join(' ')}
                              >
                                Da controllare
                              </span>
                            )}
                            {(a.marca || a.fornitore) && (
                              <span className="sotto">{[a.marca, a.fornitore].filter(Boolean).join(' · ')}</span>
                            )}
                          </td>
                          <td className="solo-schermo-largo">{a.unita_misura}</td>
                          <td className="numero non-a-capo">{euro(a.costo_acquisto)}</td>
                          <td className="numero non-a-capo solo-schermo-largo">
                            {percentuale(a.ricarico_percentuale)}
                            {a.ricarico_proprio === null && a.ricarico_percentuale !== null && (
                              <span className="sotto">predefinito</span>
                            )}
                          </td>
                          <td className="numero non-a-capo forte">{euro(a.prezzo_vendita)}</td>
                          <td className="numero non-a-capo solo-schermo-largo">
                            {a.giacenza === null ? '' : numeroInTesto(a.giacenza, 0, 3)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="testo-tenue">
              Il prezzo di vendita è il costo netto più il ricarico. La giacenza si calcola da inventario, carichi da bolla,
              uscite e rientri del terminale TC22.
            </p>
          </>
        )}
      </section>
    </>
  )
}

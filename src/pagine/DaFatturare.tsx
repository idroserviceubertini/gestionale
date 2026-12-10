import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ControlliElenco } from '../componenti/ControlliElenco'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { SchedeFatturare } from '../componenti/SchedeFatturare'
import { oggiInItalia } from '../lib/articoli'
import {
  caricaDaFatturare,
  confrontaUrgenza,
  giorniTra,
  linkNuovaFattura,
  testoAttesa,
  type LavoroDaFatturare,
} from '../lib/fatture'
import { formattaData, formattaEuro } from '../lib/formato'
import { classeStato, etichettaStato, etichettaTipo, MODALITA, normalizzaCodiceCercato } from '../lib/lavori'
import { contaDaAssegnare } from '../lib/operazioniMagazzino'

type Stato =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; lavori: LavoroDaFatturare[] }
  | { stato: 'errore'; messaggio: string }

const FILTRI_STATO = [
  { valore: '', etichetta: 'Tutti' },
  { valore: 'chiusi', etichetta: 'Chiusi, pronti per il saldo' },
  { valore: 'aperti', etichetta: 'Ancora aperti' },
  { valore: 'fatturati', etichetta: 'Già fatturati, con qualcosa in più' },
] as const

const ORDINI = [
  { valore: '', etichetta: 'Prima i chiusi e i più vecchi' },
  { valore: 'importo', etichetta: 'Dal più alto da fatturare' },
  { valore: 'cliente', etichetta: 'Per cliente' },
] as const

const testi = new Intl.Collator('it', { sensitivity: 'base', numeric: true })
const ore = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })
const n = (v: number | null) => v ?? 0

function testoRicerca(l: LavoroDaFatturare): string {
  return [l.codice, l.titolo, l.cliente, l.indirizzo, l.comune].filter(Boolean).join(' ').toLowerCase()
}

/** Di cosa è fatto il totale: ore, materiali ed extra, o preventivo ed extra. */
function composizione(l: LavoroDaFatturare): string {
  if (l.modalita === 'a_corpo') {
    const preventivo = l.importo_preventivo === null ? 'preventivo da inserire' : `preventivo ${formattaEuro(l.importo_preventivo)}`
    return `${preventivo}, extra ${formattaEuro(n(l.valore_extra))}`
  }
  return `${ore.format(n(l.ore))} ore ${formattaEuro(n(l.valore_ore))}, materiali ${formattaEuro(n(l.valore_materiali))}, extra ${formattaEuro(n(l.valore_extra))}`
}

/** I lavori con qualcosa da fatturare: quanto, da quanto tempo e con quali rapportini, per arrivare a fatturare prima. */
export function DaFatturare() {
  const [lettura, setLettura] = useState<Stato>({ stato: 'caricamento' })
  const [parametri, setParametri] = useSearchParams()
  const [scelti, setScelti] = useState<Set<string>>(new Set())
  const [daAssegnare, setDaAssegnare] = useState(0)
  const naviga = useNavigate()
  const oggi = oggiInItalia()

  const ricerca = parametri.get('q') ?? ''
  const filtroStato = parametri.get('stato') ?? ''
  const modalita = parametri.get('modalita') ?? ''
  const ordine = parametri.get('ordine') ?? ''

  useEffect(() => {
    let attivo = true
    caricaDaFatturare().then(
      (lavori) => attivo && setLettura({ stato: 'pronto', lavori }),
      (errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }),
    )
    contaDaAssegnare().then(
      (numero) => attivo && setDaAssegnare(numero),
      () => attivo && setDaAssegnare(0),
    )
    return () => {
      attivo = false
    }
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

  const lavori = lettura.stato === 'pronto' ? lettura.lavori : []

  const visibili = useMemo(() => {
    const parole = ricerca
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => normalizzaCodiceCercato(p) ?? p)
    const filtrati = lavori.filter((l) => {
      if (filtroStato === 'chiusi' && l.stato !== 'chiuso') return false
      if (filtroStato === 'aperti' && !['accettato', 'in_corso'].includes(l.stato ?? '')) return false
      if (filtroStato === 'fatturati' && !['fatturato', 'incassato'].includes(l.stato ?? '')) return false
      if (modalita && l.modalita !== modalita) return false
      if (parole.length) {
        const testo = testoRicerca(l)
        if (!parole.every((p) => testo.includes(p))) return false
      }
      return true
    })
    return filtrati.sort((a, b) => {
      if (ordine === 'importo') return n(b.residuo_da_fatturare) - n(a.residuo_da_fatturare)
      if (ordine === 'cliente') return testi.compare(a.cliente ?? '', b.cliente ?? '') || testi.compare(a.codice ?? '', b.codice ?? '')
      return confrontaUrgenza(a, b)
    })
  }, [lavori, ricerca, filtroStato, modalita, ordine])

  const sceltiVisibili = visibili.filter((l) => l.lavoro_id && scelti.has(l.lavoro_id))
  const clientiScelti = new Set(sceltiVisibili.map((l) => l.cliente_id))
  const tuttiScelti = visibili.length > 0 && sceltiVisibili.length === visibili.length
  const somma = (campo: 'valore_da_fatturare' | 'fatturato' | 'residuo_da_fatturare') => visibili.reduce((t, l) => t + n(l[campo]), 0)
  const daVerificare = visibili.filter((l) => n(l.rapportini_da_verificare) > 0).length
  const filtriAttivi = Boolean(ricerca || filtroStato || modalita || ordine)

  function scegli(id: string) {
    setScelti((attuali) => {
      const nuovi = new Set(attuali)
      if (nuovi.has(id)) nuovi.delete(id)
      else nuovi.add(id)
      return nuovi
    })
  }

  return (
    <>
      <IntestazionePagina titolo="Da fatturare" guida="uso/08-fatture-e-certificazioni">
        <Link to={linkNuovaFattura(null)} className="pulsante pulsante--primario">
          Registra fattura
        </Link>
      </IntestazionePagina>
      <SchedeFatturare />

      <section className="scheda">
        <ControlliElenco>
          <div className="filtri filtri--lavori">
            <label className="campo filtri__ricerca">
              <span>Cerca</span>
              <input
                type="search"
                placeholder="Numero, titolo, cliente, via, comune"
                value={ricerca}
                onChange={(e) => cambiaParametro('q', e.target.value)}
              />
            </label>
            <label className="campo">
              <span>Stato</span>
              <select value={filtroStato} onChange={(e) => cambiaParametro('stato', e.target.value)}>
                {FILTRI_STATO.map((f) => (
                  <option key={f.valore} value={f.valore}>
                    {f.etichetta}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Modalità</span>
              <select value={modalita} onChange={(e) => cambiaParametro('modalita', e.target.value)}>
                <option value="">Tutte</option>
                {MODALITA.map((m) => (
                  <option key={m.valore} value={m.valore}>
                    {m.etichetta}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span>Ordine</span>
              <select value={ordine} onChange={(e) => cambiaParametro('ordine', e.target.value)}>
                {ORDINI.map((o) => (
                  <option key={o.valore} value={o.valore}>
                    {o.etichetta}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {lettura.stato === 'pronto' && lavori.length > 0 && (
            <div className="riepilogo">
              <p>
                <strong>{visibili.length}</strong> {visibili.length === 1 ? 'lavoro' : 'lavori'}, da fatturare{' '}
                <strong>{formattaEuro(somma('residuo_da_fatturare'))}</strong>
                {daVerificare > 0 && `, ${daVerificare} con rapportini da verificare`}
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
            Impossibile leggere i lavori da fatturare: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && lavori.length === 0 && (
          <div className="vuoto">
            <p>Niente da fatturare: tutti i lavori accettati sono fatturati per intero.</p>
          </div>
        )}

        {lettura.stato === 'pronto' && lavori.length > 0 && (
          <>
            <p className="testo-tenue">
              Importi IVA esclusa. Ci sono i lavori accettati con qualcosa ancora da fatturare: ore dei rapportini registrati,
              materiali usciti dal magazzino con il terminale (meno i rientri) e scritti sui rapportini, più gli extra; per i
              lavori a preventivo il preventivo più gli extra. Meno le fatture già registrate.
            </p>
            {daAssegnare > 0 && (
              <p className="messaggio messaggio--avviso">
                {daAssegnare === 1
                  ? "1 operazione del terminale è ancora da assegnare a un lavoro: finché non l'assegni non entra nei conti."
                  : `${daAssegnare} operazioni del terminale sono ancora da assegnare a un lavoro: finché non le assegni non entrano nei conti.`}{' '}
                <Link to="/magazzino/uscite?vista=da-assegnare">
                  {daAssegnare === 1 ? 'Assegnala' : 'Assegnale'} in Uscite e rientri
                </Link>
              </p>
            )}
            <div className="azioni azioni--elenco">
              <button
                type="button"
                className="pulsante pulsante--secondario"
                disabled={sceltiVisibili.length === 0 || clientiScelti.size > 1}
                onClick={() =>
                  naviga(
                    linkNuovaFattura(
                      sceltiVisibili[0]?.cliente_id ?? null,
                      sceltiVisibili.map((l) => l.lavoro_id as string),
                    ),
                  )
                }
              >
                Registra una fattura per i scelti{sceltiVisibili.length > 0 ? ` (${sceltiVisibili.length})` : ''}
              </button>
              {clientiScelti.size > 1 && (
                <span className="sotto sotto--avviso">Una fattura copre lavori di un solo cliente: scegli lavori dello stesso cliente.</span>
              )}
            </div>
            {visibili.length === 0 ? (
              <p className="testo-tenue">Nessun lavoro corrisponde ai filtri.</p>
            ) : (
              <div className="tabella-scorrevole">
                <table className="tabella tabella--compatta">
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Scegli tutti"
                          checked={tuttiScelti}
                          onChange={() =>
                            setScelti(tuttiScelti ? new Set() : new Set(visibili.map((l) => l.lavoro_id as string)))
                          }
                        />
                      </th>
                      <th className="numero colonna-posizione">#</th>
                      <th>N.</th>
                      <th>Lavoro</th>
                      <th>Cliente</th>
                      <th>Stato</th>
                      <th className="numero">Totale</th>
                      <th className="numero">Fatturato</th>
                      <th className="numero">Resta da fatturare</th>
                      <th>Rapportini da fatturare</th>
                      <th>
                        <span className="nascosto">Azioni</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibili.map((l, i) => {
                      const id = l.lavoro_id as string
                      const nonFatturati = n(l.rapportini_non_fatturati)
                      const daVerificareLavoro = n(l.rapportini_da_verificare)
                      return (
                        <tr key={id}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Scegli ${l.codice ?? ''} ${l.titolo ?? ''}`}
                              checked={scelti.has(id)}
                              onChange={() => scegli(id)}
                            />
                          </td>
                          <td className="numero colonna-posizione">{i + 1}</td>
                          <td className="non-a-capo">
                            <Link to={`/lavori/${id}`}>{l.codice}</Link>
                          </td>
                          <td>
                            {l.titolo}
                            <span className="sotto">
                              {etichettaTipo(l.tipo ?? '')}, {l.modalita === 'a_corpo' ? 'a preventivo' : 'a consuntivo'}
                              {l.comune && `, ${l.comune}`}
                            </span>
                            {n(l.materiali_senza_prezzo) > 0 && (
                              <span className="sotto sotto--avviso">
                                {n(l.materiali_senza_prezzo) === 1
                                  ? '1 riga di materiale senza prezzo, fuori dal conto'
                                  : `${n(l.materiali_senza_prezzo)} righe di materiale senza prezzo, fuori dal conto`}
                              </span>
                            )}
                            {n(l.bolle_da_collegare) > 0 && (
                              <span className="sotto sotto--avviso">
                                {n(l.bolle_da_collegare) === 1
                                  ? '1 bolla in cantiere da collegare ai rapportini: guarda la scheda del lavoro'
                                  : `${n(l.bolle_da_collegare)} bolle in cantiere da collegare ai rapportini: guarda la scheda del lavoro`}
                              </span>
                            )}
                            {daVerificareLavoro > 0 && (
                              <span className="sotto sotto--avviso">
                                {daVerificareLavoro === 1
                                  ? '1 rapportino da verificare: i suoi importi non sono ancora nei conti'
                                  : `${daVerificareLavoro} rapportini da verificare: i loro importi non sono ancora nei conti`}
                              </span>
                            )}
                          </td>
                          <td>{l.cliente}</td>
                          <td>
                            <span className={classeStato(l.stato ?? '')}>{etichettaStato(l.stato ?? '')}</span>
                          </td>
                          <td className="numero cella-totale">
                            <span className="non-a-capo">{formattaEuro(n(l.valore_da_fatturare))}</span>
                            <span className="sotto">{composizione(l)}</span>
                          </td>
                          <td className="numero non-a-capo">{formattaEuro(n(l.fatturato))}</td>
                          <td className="numero non-a-capo forte">{formattaEuro(n(l.residuo_da_fatturare))}</td>
                          <td className="non-a-capo">
                            {nonFatturati === 0 ? (
                              <span className="testo-tenue">Nessuno</span>
                            ) : (
                              <>
                                {nonFatturati}
                                {l.primo_non_fatturato && `, dal ${formattaData(l.primo_non_fatturato)}`}
                                {l.primo_non_fatturato && (
                                  <span className="sotto">{testoAttesa(giorniTra(l.primo_non_fatturato, oggi))}</span>
                                )}
                              </>
                            )}
                          </td>
                          <td className="non-a-capo">
                            <Link to={linkNuovaFattura(l.cliente_id, [id])}>Registra fattura</Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={6}>Totale dei lavori elencati</td>
                      <td className="numero non-a-capo">{formattaEuro(somma('valore_da_fatturare'))}</td>
                      <td className="numero non-a-capo">{formattaEuro(somma('fatturato'))}</td>
                      <td className="numero non-a-capo forte">{formattaEuro(somma('residuo_da_fatturare'))}</td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}

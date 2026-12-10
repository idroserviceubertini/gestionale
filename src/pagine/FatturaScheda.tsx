import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { SceltaCliente } from '../componenti/SceltaCliente'
import { SchedeFatturare } from '../componenti/SchedeFatturare'
import { oggiInItalia } from '../lib/articoli'
import { caricaFattura, centesimi, TIPI_FATTURA, type FatturaElenco, type TipoFattura } from '../lib/fatture'
import { formattaData, formattaEuro } from '../lib/formato'
import { classeStato, etichettaStato, importoInTesto, leggiImporto } from '../lib/lavori'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'
import { useClienti } from '../lib/useClienti'

type Esito = { tipo: 'ok' | 'errore' | 'avviso'; testo: string } | null

interface LavoroCliente {
  id: string
  codice: string | null
  titolo: string
  tipo: string
  stato: string
  modalita: string
  comune: string | null
  /** Ancora da fatturare senza contare questa fattura, se la si sta modificando. */
  residuo: number
  rapportini: { id: string; data: string | null; stato: string; fattura_id: string | null }[]
}

interface Riga {
  scelto: boolean
  importo: string
}

const NON_ACCETTATI = ['sopralluogo', 'preventivo']

async function caricaLavoriCliente(clienteId: string): Promise<Omit<LavoroCliente, 'residuo'>[]> {
  const { data, error } = await supabase
    .from('lavori')
    .select('id, codice, titolo, tipo, stato, modalita, comune, rapportini(id, data, stato, fattura_id)')
    .eq('cliente_id', clienteId)
    .in('rapportini.stato', ['registrato', 'fatturato'])
    .order('anno', { ascending: false })
    .order('progressivo', { ascending: false })
  if (error) throw new Error(error.message)
  return data as unknown as Omit<LavoroCliente, 'residuo'>[]
}

async function caricaResidui(clienteId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from('v_lavori_consuntivo')
    .select('lavoro_id, residuo_da_fatturare')
    .eq('cliente_id', clienteId)
  if (error) throw new Error(error.message)
  return new Map(data.map((r) => [r.lavoro_id as string, r.residuo_da_fatturare ?? 0]))
}

/** Registrazione o modifica di una fattura emessa: cliente, numero, data, lavori coperti con la loro parte, incasso. */
export function FatturaScheda() {
  const { id } = useParams()
  const nuova = !id
  const [parametri] = useSearchParams()
  const posizione = useLocation()
  const naviga = useNavigate()
  const clienti = useClienti()
  const oggi = oggiInItalia()

  const [fattura, setFattura] = useState<FatturaElenco | null>(null)
  const [errore, setErrore] = useState('')
  const [clienteId, setClienteId] = useState<string | null>(nuova ? parametri.get('cliente') : null)
  const [tipo, setTipo] = useState<TipoFattura>('acconto')
  const [numero, setNumero] = useState('')
  const [data, setData] = useState(oggi)
  const [totale, setTotale] = useState('')
  const [note, setNote] = useState('')
  const [incassata, setIncassata] = useState(false)
  const [dataIncasso, setDataIncasso] = useState(oggi)
  const [righe, setRighe] = useState<Map<string, Riga>>(new Map())
  const [segnaRapportini, setSegnaRapportini] = useState(true)
  const [finoAl, setFinoAl] = useState(oggi)
  const [finoAlToccato, setFinoAlToccato] = useState(false)
  const [lavoriFatturati, setLavoriFatturati] = useState(false)
  const [tuttiILavori, setTuttiILavori] = useState(false)
  const [lavori, setLavori] = useState<LavoroCliente[] | null>(null)
  const [modificato, setModificato] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [versione, setVersione] = useState(0)
  const [esito, setEsito] = useState<Esito>((posizione.state as { esito?: Esito } | null)?.esito ?? null)
  // I lavori scelti dall'indirizzo (da Da fatturare) si spuntano una volta sola, al primo caricamento.
  const [daPrescegliere, setDaPrescegliere] = useState<string[]>(nuova ? (parametri.get('lavori') ?? '').split(',').filter(Boolean) : [])

  useAvvisoUscita(modificato)

  // Fattura esistente
  useEffect(() => {
    if (!id) return
    let attivo = true
    caricaFattura(id).then(
      (f) => {
        if (!attivo) return
        if (!f) return setErrore('Fattura non trovata: forse è stata eliminata.')
        setFattura(f)
        setClienteId(f.cliente_id)
        setTipo(f.tipo as TipoFattura)
        setNumero(f.numero)
        setData(f.data)
        setTotale(importoInTesto(f.totale))
        setNote(f.note ?? '')
        setIncassata(f.incassata)
        setDataIncasso(f.data_incasso ?? oggi)
        setRighe(new Map(f.fatture_lavori.map((fl) => [fl.lavoro_id, { scelto: true, importo: importoInTesto(fl.imponibile) }])))
        setLavoriFatturati(false)
        setModificato(false)
      },
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [id, oggi, versione])

  // Lavori del cliente, con quanto resta da fatturare e i rapportini registrati o fatturati
  useEffect(() => {
    if (!clienteId) {
      setLavori(null)
      return
    }
    let attivo = true
    setLavori(null)
    Promise.all([caricaLavoriCliente(clienteId), caricaResidui(clienteId)]).then(
      ([elenco, residui]) => {
        if (!attivo) return
        setLavori(elenco.map((l) => ({ ...l, residuo: residui.get(l.id) ?? 0 })))
      },
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [clienteId])

  // Quanto ogni lavoro aveva in questa fattura, da riaggiungere al residuo quando la si modifica.
  const partiSalvate = useMemo(
    () => new Map((fattura?.fatture_lavori ?? []).map((fl) => [fl.lavoro_id, fl.imponibile])),
    [fattura],
  )
  const residuo = (l: LavoroCliente) => centesimi(l.residuo + (partiSalvate.get(l.id) ?? 0))

  // Fattura esistente: i rapportini già segnati dicono fino a che giorno arrivava.
  useEffect(() => {
    if (!fattura || !lavori) return
    const segnati = lavori.flatMap((l) => l.rapportini).filter((r) => r.fattura_id === fattura.id && r.data)
    if (segnati.length > 0) {
      setSegnaRapportini(true)
      setFinoAl(segnati.map((r) => r.data as string).sort().at(-1) as string)
    } else {
      setSegnaRapportini(false)
      setFinoAl(fattura.data)
    }
    setFinoAlToccato(true)
  }, [fattura, lavori])

  // Nuova fattura con lavori già scelti: si spuntano con quello che resta da fatturare; saldo se sono tutti chiusi.
  useEffect(() => {
    if (!lavori || daPrescegliere.length === 0) return
    const scelti = lavori.filter((l) => daPrescegliere.includes(l.id))
    setRighe(new Map(scelti.map((l) => [l.id, { scelto: true, importo: importoInTesto(Math.max(residuo(l), 0)) }])))
    if (scelti.length > 0 && scelti.every((l) => l.stato === 'chiuso')) {
      setTipo('saldo')
      setLavoriFatturati(true)
    }
    setDaPrescegliere([])
  }, [lavori, daPrescegliere])

  function cambia<T>(imposta: (v: T) => void) {
    return (v: T) => {
      imposta(v)
      setModificato(true)
      setEsito(null)
    }
  }

  function cambiaCliente(nuovo: string | null) {
    if (nuovo === clienteId) return
    setClienteId(nuovo)
    setRighe(new Map())
    setModificato(true)
    setEsito(null)
  }

  function cambiaData(valore: string) {
    setData(valore)
    if (!finoAlToccato) setFinoAl(valore)
    setModificato(true)
    setEsito(null)
  }

  function cambiaTipo(valore: TipoFattura) {
    setTipo(valore)
    setLavoriFatturati(valore === 'saldo')
    setModificato(true)
    setEsito(null)
  }

  function scegliLavoro(l: LavoroCliente, scelto: boolean) {
    setRighe((attuali) => {
      const nuove = new Map(attuali)
      const attuale = nuove.get(l.id)
      nuove.set(l.id, {
        scelto,
        importo: attuale?.importo || (scelto ? importoInTesto(Math.max(residuo(l), 0)) : ''),
      })
      return nuove
    })
    setModificato(true)
    setEsito(null)
  }

  function cambiaImporto(lavoroId: string, importo: string) {
    setRighe((attuali) => new Map(attuali).set(lavoroId, { scelto: true, importo }))
    setModificato(true)
    setEsito(null)
  }

  const scelti = [...righe.entries()].filter(([, r]) => r.scelto)
  const importi = scelti.map(([lavoroId, r]) => ({ lavoroId, valore: leggiImporto(r.importo) }))
  const importoErrato = importi.some((i) => !Number.isFinite(i.valore) || i.valore < 0)
  const imponibile = centesimi(importi.reduce((t, i) => t + (Number.isFinite(i.valore) ? i.valore : 0), 0))
  const valoreTotale = totale.trim() ? leggiImporto(totale) : null
  const lavoriVisibili = (lavori ?? []).filter(
    (l) => righe.get(l.id)?.scelto || (!NON_ACCETTATI.includes(l.stato) && (tuttiILavori || residuo(l) > 0)),
  )
  const nascosti = (lavori ?? []).filter((l) => !NON_ACCETTATI.includes(l.stato)).length - lavoriVisibili.length
  const idScelti = new Set(scelti.map(([lavoroId]) => lavoroId))
  const rapportiniDaSegnare = (lavori ?? [])
    .filter((l) => idScelti.has(l.id))
    .flatMap((l) => l.rapportini)
    .filter((r) => r.data && r.data <= finoAl && (r.stato === 'registrato' || (fattura && r.fattura_id === fattura.id))).length
  const oltreResiduo = (lavori ?? []).filter((l) => {
    const valore = importi.find((i) => i.lavoroId === l.id)?.valore
    return valore !== undefined && Number.isFinite(valore) && valore > residuo(l) + 0.005
  })

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const problemi: string[] = []
    if (!clienteId) problemi.push('scegli il cliente')
    if (!numero.trim()) problemi.push('scrivi il numero della fattura')
    if (!data) problemi.push('scrivi la data della fattura')
    if (scelti.length === 0) problemi.push('scegli almeno un lavoro')
    if (importoErrato) problemi.push('correggi gli importi dei lavori (per esempio 1.250,50)')
    else if (scelti.length > 0 && imponibile <= 0) problemi.push("scrivi l'imponibile di almeno un lavoro")
    if (valoreTotale !== null && (!Number.isFinite(valoreTotale) || valoreTotale < 0)) problemi.push('correggi il totale con IVA')
    if (incassata && !dataIncasso) problemi.push("scrivi la data dell'incasso")
    if (segnaRapportini && !finoAl) problemi.push('scrivi fino a che giorno bloccare i rapportini')
    if (problemi.length > 0) {
      const testo = problemi.join(', ')
      return setEsito({ tipo: 'errore', testo: `Per salvare: ${testo}.` })
    }
    setInCorso(true)
    setEsito(null)
    const { data: risposta, error } = await supabase.rpc('salva_fattura', {
      p: {
        id: id ?? null,
        cliente_id: clienteId,
        tipo,
        numero: numero.trim(),
        data,
        totale: valoreTotale,
        note: note.trim() || null,
        incassata,
        data_incasso: incassata ? dataIncasso : null,
        lavori: importi.map((i) => ({ lavoro_id: i.lavoroId, imponibile: i.valore })),
        rapportini_fino_al: segnaRapportini ? finoAl : null,
        lavori_fatturati: lavoriFatturati,
      },
    })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Fattura non salvata: ${error.message}` })
    const r = (risposta ?? {}) as { id?: string; rapportini?: number; lavori?: number }
    const parti = [`Fattura ${numero.trim()} ${nuova ? 'registrata' : 'salvata'}.`]
    if (r.rapportini) parti.push(r.rapportini === 1 ? '1 rapportino bloccato come fatturato.' : `${r.rapportini} rapportini bloccati come fatturati.`)
    if (r.lavori) parti.push(r.lavori === 1 ? '1 lavoro portato a Fatturato.' : `${r.lavori} lavori portati a Fatturato.`)
    setModificato(false)
    // La pagina resta la stessa (la nuova fattura prende il suo indirizzo): si rilegge la fattura salvata.
    if (nuova) naviga(`/da-fatturare/fatture/${r.id}`, { replace: true })
    else setVersione((v) => v + 1)
    setEsito({ tipo: 'ok', testo: parti.join(' ') })
    // L'esito del salvataggio si legge in cima alla pagina.
    window.scrollTo({ top: 0 })
  }

  async function elimina() {
    if (!fattura) return
    const domanda =
      `Eliminare dal registro la fattura ${fattura.numero} del ${formattaData(fattura.data)}? ` +
      'I rapportini che aveva bloccato tornano modificabili; lo stato dei lavori non cambia. L\'operazione non si annulla.'
    if (!window.confirm(domanda)) return
    setInCorso(true)
    const { data: liberati, error } = await supabase.rpc('elimina_fattura', { p_id: fattura.id })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    setModificato(false)
    const testo =
      `Fattura ${fattura.numero} eliminata dal registro.` +
      (liberati ? ` ${liberati === 1 ? '1 rapportino è tornato modificabile' : `${liberati} rapportini sono tornati modificabili`}.` : '')
    naviga('/da-fatturare/fatture', { state: { esito: { tipo: 'ok', testo } } })
  }

  if (errore) {
    return (
      <>
        <IntestazionePagina titolo="Fattura" guida="uso/08-fatture-e-certificazioni" />
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
        <p>
          <Link to="/da-fatturare/fatture">Torna alle fatture</Link>
        </p>
      </>
    )
  }
  if (!nuova && !fattura) return <Caricamento />

  return (
    <>
      <IntestazionePagina
        titolo={nuova ? 'Registra fattura' : `Fattura ${fattura?.numero}`}
        sopra={nuova ? undefined : `${tipo === 'saldo' ? 'Saldo' : 'Acconto'} del ${formattaData(fattura?.data ?? data)}`}
        guida="uso/08-fatture-e-certificazioni"
      />
      <SchedeFatturare />
      {esito && esito.tipo !== 'errore' && (
        <p className={`messaggio messaggio--${esito.tipo}`} role="status">
          {esito.testo}
        </p>
      )}

      <form className="scheda modulo-fattura" onSubmit={(e) => void salva(e)} noValidate>
        <p className="testo-tenue">
          La fattura si emette con il programma di fatturazione: qui si registra per sapere cosa è già fatturato e incassato.
          Importi IVA esclusa, salvo il totale con IVA.
        </p>

        <div className="gruppo__campi">
          <SceltaCliente etichetta="Cliente" clienti={clienti} valore={clienteId} onChange={cambiaCliente} obbligatorio="obbligatorio" />
          <div className="campo" role="radiogroup" aria-label="Tipo">
            <span>Tipo</span>
            <div className="scelta-durata">
              {TIPI_FATTURA.map((t) => (
                <label key={t.valore} className="spunta">
                  <input type="radio" name="tipo" checked={tipo === t.valore} onChange={() => cambiaTipo(t.valore)} />
                  {t.etichetta}
                </label>
              ))}
            </div>
          </div>
          <label className="campo">
            <span>
              Numero <span className="obbligatorio">(obbligatorio)</span>
            </span>
            <input value={numero} onChange={(e) => cambia(setNumero)(e.target.value)} placeholder="Per esempio 125" />
          </label>
          <label className="campo">
            <span>
              Data <span className="obbligatorio">(obbligatoria)</span>
            </span>
            <input type="date" value={data} onChange={(e) => cambiaData(e.target.value)} />
          </label>
        </div>

        <h2>Lavori coperti dalla fattura</h2>
        {!clienteId && <p className="testo-tenue">Scegli il cliente per vedere i suoi lavori.</p>}
        {clienteId && lavori === null && <Caricamento />}
        {lavori && lavoriVisibili.length === 0 && (
          <p className="testo-tenue">Il cliente non ha lavori accettati con qualcosa da fatturare.</p>
        )}
        {lavori && lavoriVisibili.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta">
              <thead>
                <tr>
                  <th>
                    <span className="nascosto">Scegli</span>
                  </th>
                  <th>Lavoro</th>
                  <th>Stato</th>
                  <th className="numero">Resta da fatturare</th>
                  <th className="numero">Imponibile in questa fattura</th>
                </tr>
              </thead>
              <tbody>
                {lavoriVisibili.map((l) => {
                  const riga = righe.get(l.id)
                  return (
                    <tr key={l.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Scegli ${l.codice ?? ''} ${l.titolo}`}
                          checked={Boolean(riga?.scelto)}
                          onChange={(e) => scegliLavoro(l, e.target.checked)}
                        />
                      </td>
                      <td>
                        <Link to={`/lavori/${l.id}`}>{l.codice}</Link> {l.titolo}
                        <span className="sotto">
                          {l.modalita === 'a_corpo' ? 'A preventivo' : 'A consuntivo'}
                          {l.comune && `, ${l.comune}`}
                        </span>
                      </td>
                      <td>
                        <span className={classeStato(l.stato)}>{etichettaStato(l.stato)}</span>
                      </td>
                      <td className="numero non-a-capo">{formattaEuro(residuo(l))}</td>
                      <td className="numero">
                        {riga?.scelto && (
                          <input
                            className="campo-importo"
                            inputMode="decimal"
                            aria-label={`Imponibile di ${l.codice ?? l.titolo}`}
                            value={riga.importo}
                            onChange={(e) => cambiaImporto(l.id, e.target.value)}
                          />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>Imponibile della fattura</td>
                  <td className="numero non-a-capo forte">{importoErrato ? 'Da correggere' : formattaEuro(imponibile)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        {lavori && (nascosti > 0 || tuttiILavori) && (
          <p>
            <button type="button" className="collegamento" onClick={() => setTuttiILavori((v) => !v)}>
              {tuttiILavori ? 'Mostra solo i lavori con qualcosa da fatturare' : `Mostra anche gli altri lavori del cliente (${nascosti})`}
            </button>
          </p>
        )}
        {oltreResiduo.length > 0 && (
          <p className="messaggio messaggio--avviso" role="status">
            {oltreResiduo.map((l) => l.codice).join(', ')}: l'importo supera quello che resta da fatturare. Si può salvare, ma
            controlla che sia giusto.
          </p>
        )}

        <div className="gruppo__campi">
          <label className="campo">
            <span>Totale con IVA</span>
            <input inputMode="decimal" value={totale} onChange={(e) => cambia(setTotale)(e.target.value)} placeholder="Facoltativo" />
            <small className="campo__aiuto">Come sulla fattura; serve solo a ritrovarla.</small>
          </label>
          <label className="campo campo--largo">
            <span>Note</span>
            <input value={note} onChange={(e) => cambia(setNote)(e.target.value)} />
          </label>
        </div>

        <h2>Dopo il salvataggio</h2>
        <div className="opzioni-fattura">
          <label className="spunta">
            <input
              type="checkbox"
              checked={segnaRapportini}
              onChange={(e) => {
                setSegnaRapportini(e.target.checked)
                setModificato(true)
              }}
            />
            Blocca i rapportini già fatturati
          </label>
          <p className="testo-tenue">
            I rapportini registrati di questi lavori, fino al giorno scelto compreso, diventano fatturati: restano nei conti ma
            non si possono più modificare né eliminare, così i conti non cambiano dopo la fattura. Quelli dei giorni dopo restano
            aperti per la prossima fattura.
          </p>
          {segnaRapportini && (
            <div className="scelta-durata">
              <label className="campo">
                <span>Fino al (compreso)</span>
                <input
                  type="date"
                  value={finoAl}
                  onChange={(e) => {
                    setFinoAl(e.target.value)
                    setFinoAlToccato(true)
                    setModificato(true)
                  }}
                />
              </label>
              <p className="testo-tenue">
                {rapportiniDaSegnare === 0
                  ? 'Nessun rapportino da bloccare fino a quel giorno.'
                  : rapportiniDaSegnare === 1
                    ? 'Si blocca 1 rapportino.'
                    : `Si bloccano ${rapportiniDaSegnare} rapportini.`}
              </p>
            </div>
          )}
          <label className="spunta">
            <input
              type="checkbox"
              checked={lavoriFatturati}
              onChange={(e) => {
                setLavoriFatturati(e.target.checked)
                setModificato(true)
              }}
            />
            Porta i lavori a Fatturato
          </label>
          <label className="spunta">
            <input type="checkbox" checked={incassata} onChange={(e) => cambia(setIncassata)(e.target.checked)} />
            Già incassata
          </label>
          {incassata && (
            <label className="campo">
              <span>Data dell'incasso</span>
              <input type="date" value={dataIncasso} onChange={(e) => cambia(setDataIncasso)(e.target.value)} />
            </label>
          )}
        </div>

        {esito?.tipo === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            {esito.testo}
          </p>
        )}
        <div className="azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
            {inCorso ? 'Salvataggio…' : nuova ? 'Registra la fattura' : 'Salva le modifiche'}
          </button>
          <Link to="/da-fatturare/fatture" className="pulsante pulsante--secondario">
            {modificato ? 'Annulla' : 'Torna alle fatture'}
          </Link>
          {!nuova && (
            <button type="button" className="pulsante pulsante--pericolo" disabled={inCorso} onClick={() => void elimina()}>
              Elimina dal registro
            </button>
          )}
        </div>
      </form>
    </>
  )
}

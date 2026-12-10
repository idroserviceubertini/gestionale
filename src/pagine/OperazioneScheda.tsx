import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SceltaLavoro } from '../componenti/SceltaLavoro'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { numeroInTesto } from '../lib/articoli'
import { formattaDataOra, formattaEuro } from '../lib/formato'
import { caricaLavori, type LavoroElenco } from '../lib/lavori'
import {
  caricaOperazione,
  correggiOperazione,
  eliminaOperazione,
  ETICHETTE_OPERAZIONE,
  etichettaOperazione,
  prezziDiOggi,
  prezzoValido,
  quantitaValida,
  type Operazione,
  type TipoOperazione,
} from '../lib/operazioniMagazzino'
import { caricaPersonale, nomeCompleto, ordinaPersone, type PersonaConSoprannomi } from '../lib/personale'
import { lavoriDaScritte } from '../lib/rapportini'
import { unitaIntera } from '../lib/terminale'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface RigaModulo {
  id: string
  articoloId: string
  codice: string
  descrizione: string
  unita: string
  quantita: string
  prezzo: string
  togli: boolean
}

interface Modulo {
  tipo: TipoOperazione
  personaId: string
  lavoroId: string | null
  daAssegnare: string
  note: string
  ricordaNome: boolean
  righe: RigaModulo[]
}

type Esito = { tipo: 'ok' | 'avviso' | 'errore'; testo: string }

function moduloDa(o: Operazione): Modulo {
  return {
    tipo: o.testa.tipo === 'rientro' ? 'rientro' : 'uscita',
    personaId: o.testa.personale_id ?? '',
    lavoroId: o.testa.lavoro_id,
    daAssegnare: o.testa.da_assegnare ?? '',
    note: o.testa.note ?? '',
    ricordaNome: true,
    righe: o.righe.map((r) => ({
      id: r.id,
      articoloId: r.articoloId,
      codice: r.codice,
      descrizione: r.descrizione,
      unita: r.unita,
      quantita: numeroInTesto(r.quantita, 0, 3),
      prezzo: r.prezzo === null ? '' : numeroInTesto(r.prezzo, 2, 4),
      togli: false,
    })),
  }
}

/** Un'operazione del terminale: articoli usciti o rientrati, con la correzione dall'ufficio e l'assegnazione a un lavoro. */
export function OperazioneScheda() {
  const { id } = useParams()
  const naviga = useNavigate()
  const [operazione, setOperazione] = useState<Operazione | null>(null)
  const [modulo, setModulo] = useState<Modulo | null>(null)
  const [modificato, setModificato] = useState(false)
  const [persone, setPersone] = useState<PersonaConSoprannomi[]>([])
  const [lavori, setLavori] = useState<LavoroElenco[] | null>(null)
  const [erroreLettura, setErroreLettura] = useState('')
  const [esito, setEsito] = useState<Esito | null>(null)
  const [inCorso, setInCorso] = useState(false)
  const [versione, setVersione] = useState(0)

  useAvvisoUscita(modificato)

  useEffect(() => {
    if (!id) return
    let attivo = true
    caricaOperazione(id).then(
      (o) => {
        if (!attivo) return
        if (!o) {
          setErroreLettura('Operazione non trovata: forse è stata eliminata.')
          return
        }
        setOperazione(o)
        setModulo(moduloDa(o))
        setModificato(false)
      },
      (e: Error) => attivo && setErroreLettura(e.message),
    )
    return () => {
      attivo = false
    }
  }, [id, versione])

  const rileggiLavori = useCallback(() => {
    caricaLavori().then(setLavori, () => setLavori([]))
  }, [])
  useEffect(rileggiLavori, [rileggiLavori])
  useEffect(() => {
    caricaPersonale().then((p) => setPersone(ordinaPersone(p)), () => setPersone([]))
  }, [])

  const scritto = operazione?.testa.da_assegnare?.trim() ?? ''
  const proposte = useMemo(() => (lavori && scritto ? lavoriDaScritte(lavori, [scritto]) : []), [lavori, scritto])

  if (erroreLettura) {
    return (
      <>
        <IntestazionePagina titolo="Uscita o rientro" guida="uso/06-magazzino" />
        <SchedeMagazzino />
        <p className="messaggio messaggio--errore" role="alert">
          {erroreLettura} <Link to="/magazzino/uscite">Torna a Uscite e rientri</Link>
        </p>
      </>
    )
  }
  if (!operazione || !modulo) return <Caricamento />

  const testa = operazione.testa
  const lavoro = modulo.lavoroId ? (lavori?.find((l) => l.id === modulo.lavoroId) ?? null) : null
  const segno = modulo.tipo === 'uscita' ? 1 : -1

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => (m ? { ...m, [campo]: valore } : m))
    setModificato(true)
    setEsito(null)
  }
  function cambiaRiga(rigaId: string, modifica: Partial<RigaModulo>) {
    if (!modulo) return
    cambia(
      'righe',
      modulo.righe.map((r) => (r.id === rigaId ? { ...r, ...modifica } : r)),
    )
  }

  const letture = modulo.righe.map((r) => ({ r, q: quantitaValida(r.quantita, r.unita), p: prezzoValido(r.prezzo) }))
  const restano = letture.filter((x) => !x.r.togli)
  const totale = restano.reduce((t, x) => t + (x.q !== null && typeof x.p === 'number' ? Math.round(x.q * x.p * 100) / 100 : 0), 0)
  const senzaPrezzo = restano.filter((x) => x.p === null)

  async function prendiPrezzi() {
    if (!modulo) return
    const daCercare = modulo.righe.filter((r) => !r.togli && !r.prezzo.trim())
    try {
      const prezzi = await prezziDiOggi([...new Set(daCercare.map((r) => r.articoloId))])
      const trovati = daCercare.filter((r) => prezzi.has(r.articoloId)).length
      cambia(
        'righe',
        modulo.righe.map((r) =>
          !r.togli && !r.prezzo.trim() && prezzi.has(r.articoloId)
            ? { ...r, prezzo: numeroInTesto(prezzi.get(r.articoloId), 2, 4) }
            : r,
        ),
      )
      setEsito(
        trovati === daCercare.length
          ? { tipo: 'ok', testo: 'Prezzi di oggi scritti nelle righe senza prezzo: salva per tenerli.' }
          : {
              tipo: 'avviso',
              testo: `${trovati === 0 ? 'Questi articoli non hanno ancora un prezzo' : `Solo ${trovati} su ${daCercare.length} hanno un prezzo oggi`}: manca il costo d'acquisto, che arriva con la fattura. Intanto puoi scrivere il prezzo a mano.`,
            },
      )
    } catch (e) {
      setEsito({ tipo: 'errore', testo: `Impossibile leggere i prezzi: ${(e as Error).message}` })
    }
  }

  async function salva(e: FormEvent) {
    e.preventDefault()
    if (!modulo || !operazione) return
    const errori: string[] = []
    if (!modulo.personaId) errori.push('Scegli chi ha preso o riportato il materiale.')
    if (!modulo.lavoroId && !modulo.daAssegnare.trim()) errori.push('Scegli il lavoro o scrivi il nome del cantiere da assegnare.')
    if (restano.length === 0) errori.push("Hai tolto tutte le righe: per togliere l'operazione intera usa Elimina l'operazione.")
    letture.forEach(({ r, q, p }, i) => {
      if (r.togli) return
      if (q === null)
        errori.push(
          `Riga ${i + 1}, ${r.codice}: quantità non valida${unitaIntera(r.unita) ? ` (in ${r.unita} solo numeri interi)` : ''}.`,
        )
      if (p === undefined) errori.push(`Riga ${i + 1}, ${r.codice}: prezzo non valido.`)
    })
    if (errori.length > 0) {
      setEsito({ tipo: 'errore', testo: errori.join(' ') })
      return
    }
    setInCorso(true)
    setEsito(null)
    try {
      const fatto = await correggiOperazione({
        operazioneId: operazione.testa.id as string,
        tipo: modulo.tipo,
        personaId: modulo.personaId,
        lavoroId: modulo.lavoroId,
        daAssegnare: modulo.daAssegnare,
        note: modulo.note,
        ricordaNome: modulo.ricordaNome && Boolean(modulo.lavoroId) && !testa.lavoro_id && Boolean(scritto),
        righe: letture
          .filter((x) => !x.r.togli)
          .map(({ r, q, p }) => ({ id: r.id, quantita: q as number, prezzo: p as number | null })),
        togli: modulo.righe.filter((r) => r.togli).map((r) => r.id),
      })
      setEsito({
        tipo: 'ok',
        testo:
          `Correzione salvata.${fatto.tolte > 0 ? ` ${fatto.tolte === 1 ? '1 riga tolta' : `${fatto.tolte} righe tolte`}: la giacenza torna come prima per quegli articoli.` : ''}` +
          (!testa.lavoro_id && modulo.lavoroId ? " L'operazione non è più da assegnare." : ''),
      })
      setModificato(false)
      setVersione((v) => v + 1)
      window.scrollTo({ top: 0 })
    } catch (err) {
      setEsito({ tipo: 'errore', testo: `Correzione non salvata: ${(err as Error).message}` })
    }
    setInCorso(false)
  }

  async function elimina() {
    if (!operazione) return
    const n = operazione.righe.length
    const domanda =
      `Eliminare questa ${etichettaOperazione(testa.tipo).toLowerCase()} con ${n === 1 ? '1 riga' : `${n} righe`}? ` +
      'La giacenza degli articoli torna come prima e non si può annullare.'
    if (!window.confirm(domanda)) return
    setInCorso(true)
    try {
      await eliminaOperazione(operazione.testa.id as string)
      setModificato(false)
      naviga('/magazzino/uscite?vista=tutte', { replace: true })
    } catch (err) {
      setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${(err as Error).message}` })
      setInCorso(false)
    }
  }

  const titolo = `${etichettaOperazione(testa.tipo)} del ${testa.avvenuto_il ? formattaDataOra(testa.avvenuto_il) : ''}`

  return (
    <>
      <IntestazionePagina titolo={titolo} sopra={testa.persona ?? undefined} guida="uso/06-magazzino">
        <Link to="/magazzino/uscite" className="pulsante pulsante--secondario">
          Tutte le uscite e i rientri
        </Link>
      </IntestazionePagina>

      <SchedeMagazzino aggiorna={versione} />

      {esito && (
        <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
          {esito.testo}
        </p>
      )}

      {!testa.lavoro_id && (
        <p className="messaggio messaggio--avviso">
          Da assegnare: il tecnico non ha trovato il lavoro sul terminale e ha scritto <strong>"{scritto}"</strong>. Scegli il
          lavoro qui sotto e salva.
        </p>
      )}

      <form className="scheda" onSubmit={(e) => void salva(e)} noValidate>
        <h2>Operazione</h2>
        <div className="gruppo__campi">
          <div className="campo" role="radiogroup" aria-label="Cosa">
            <span>Cosa</span>
            <div className="scelta-durata">
              {(Object.keys(ETICHETTE_OPERAZIONE) as TipoOperazione[]).map((t) => (
                <label key={t} className="spunta">
                  <input type="radio" name="tipo" checked={modulo.tipo === t} onChange={() => cambia('tipo', t)} />
                  {ETICHETTE_OPERAZIONE[t]}
                </label>
              ))}
            </div>
          </div>
          <label className="campo">
            <span>Chi</span>
            <select value={modulo.personaId} onChange={(e) => cambia('personaId', e.target.value)}>
              <option value="">Scegli</option>
              {persone
                .filter((p) => (p.attivo && p.interno) || p.id === modulo.personaId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {nomeCompleto(p)}
                  </option>
                ))}
            </select>
          </label>
          <SceltaLavoro
            etichetta="Lavoro"
            lavori={lavori}
            valore={modulo.lavoroId}
            onChange={(l) => cambia('lavoroId', l?.id ?? null)}
            proposte={proposte}
            togli="Nessun lavoro"
            onRileggi={rileggiLavori}
            aiuto={testa.lavoro_id && scritto ? `Scritto dal tecnico sul terminale: "${scritto}".` : undefined}
          />
          {!modulo.lavoroId && (
            <label className="campo campo--largo">
              <span>
                Nome del cantiere da assegnare <span className="obbligatorio">(senza lavoro)</span>
              </span>
              <input value={modulo.daAssegnare} maxLength={200} onChange={(e) => cambia('daAssegnare', e.target.value)} />
            </label>
          )}
          {modulo.lavoroId && !testa.lavoro_id && scritto && (
            <label className="spunta campo--largo">
              <input type="checkbox" checked={modulo.ricordaNome} onChange={(e) => cambia('ricordaNome', e.target.checked)} />
              Ricorda "{scritto}" tra i nomi del lavoro: la prossima volta il terminale lo trova cercando questo nome
            </label>
          )}
          {lavoro && ['fatturato', 'incassato'].includes(lavoro.stato) && (
            <p className="messaggio messaggio--avviso campo--largo">
              Il lavoro è già {lavoro.stato}: questi materiali non sono nelle fatture già registrate.
            </p>
          )}
          <label className="campo campo--largo">
            <span>Note</span>
            <input value={modulo.note} onChange={(e) => cambia('note', e.target.value)} />
          </label>
        </div>

        <h2>Articoli</h2>
        <div className="tabella-scorrevole">
          <table className="tabella tabella--compatta">
            <thead>
              <tr>
                <th className="numero colonna-posizione">#</th>
                <th>Articolo</th>
                <th className="numero">Quantità</th>
                <th className="numero">Prezzo cad.</th>
                <th className="numero">Valore</th>
                <th>
                  <span className="nascosto">Azioni</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {letture.map(({ r, q, p }, i) => (
                <tr key={r.id} className={r.togli ? 'riga--tenue' : undefined}>
                  <td className="numero colonna-posizione">{i + 1}</td>
                  <td>
                    <Link to={`/magazzino/articoli/${r.articoloId}`} className="forte codice">
                      {r.codice}
                    </Link>
                    <span className="sotto">{r.descrizione}</span>
                    {r.togli && <span className="sotto sotto--avviso">Da togliere al salvataggio</span>}
                  </td>
                  <td className="numero non-a-capo">
                    <input
                      className="campo-importo"
                      inputMode="decimal"
                      aria-label={`Quantità di ${r.codice}`}
                      aria-invalid={q === null}
                      value={r.quantita}
                      disabled={r.togli}
                      onChange={(e) => cambiaRiga(r.id, { quantita: e.target.value })}
                    />{' '}
                    {r.unita}
                  </td>
                  <td className="numero non-a-capo">
                    <input
                      className="campo-importo"
                      inputMode="decimal"
                      aria-label={`Prezzo di ${r.codice}`}
                      aria-invalid={p === undefined}
                      placeholder="Senza prezzo"
                      value={r.prezzo}
                      disabled={r.togli}
                      onChange={(e) => cambiaRiga(r.id, { prezzo: e.target.value })}
                    />{' '}
                    €
                  </td>
                  <td className="numero non-a-capo">
                    {r.togli || q === null || typeof p !== 'number' ? '' : formattaEuro(Math.round(q * p * 100) / 100)}
                  </td>
                  <td>
                    <button type="button" className="collegamento" onClick={() => cambiaRiga(r.id, { togli: !r.togli })}>
                      {r.togli ? 'Rimetti' : 'Togli'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {modulo.tipo === 'uscita' ? 'Valore uscito' : 'Valore rientrato'}: <strong>{formattaEuro(totale)}</strong>
          {senzaPrezzo.length > 0 && (
            <span className="testo-tenue">
              {' '}
              ({senzaPrezzo.length === 1 ? '1 riga senza prezzo, fuori dal conto' : `${senzaPrezzo.length} righe senza prezzo, fuori dal conto`})
            </span>
          )}
        </p>
        {senzaPrezzo.length > 0 && (
          <p className="testo-tenue">
            Una riga è senza prezzo quando all'uscita l'articolo non aveva un costo d'acquisto.{' '}
            <button type="button" className="collegamento" onClick={() => void prendiPrezzi()}>
              Prendi i prezzi di oggi
            </button>{' '}
            per scrivere il prezzo di vendita attuale degli articoli che ora ce l'hanno.
          </p>
        )}
        <p className="testo-tenue">
          Le quantità {segno > 0 ? 'escono dalla' : 'rientrano nella'} giacenza degli articoli: correggendole, la giacenza cambia
          di conseguenza. Per aggiungere un articolo dimenticato registra un'altra operazione dal{' '}
          <Link to="/terminale">Terminale</Link>.
        </p>

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || !modificato}>
            {inCorso ? 'Un momento' : 'Salva le correzioni'}
          </button>
          {modificato && (
            <button
              type="button"
              className="pulsante pulsante--secondario"
              disabled={inCorso}
              onClick={() => {
                setModulo(moduloDa(operazione))
                setModificato(false)
                setEsito(null)
              }}
            >
              Annulla le modifiche
            </button>
          )}
          <button type="button" className="pulsante pulsante--pericolo" disabled={inCorso} onClick={() => void elimina()}>
            Elimina l'operazione
          </button>
        </div>
        <p className="testo-tenue">
          Registrata il {testa.creato_il ? formattaDataOra(testa.creato_il) : ''}
          {testa.aggiornato_il && testa.creato_il && new Date(testa.aggiornato_il).getTime() - new Date(testa.creato_il).getTime() > 1000
            ? `, ultima correzione il ${formattaDataOra(testa.aggiornato_il)}`
            : ''}
          .
        </p>
      </form>
    </>
  )
}

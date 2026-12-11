import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Campo, Gruppo } from '../componenti/Modulo'
import { ScadenzeCollegate } from '../componenti/ScadenzeCollegate'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaDataOra } from '../lib/formato'
import { caricaMezzi, normalizzaTarga, type Mezzo } from '../lib/scadenze'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Modulo {
  targa: string
  descrizione: string
  note: string
}

const MODULO_VUOTO: Modulo = { targa: '', descrizione: '', note: '' }

function daMezzo(m: Mezzo): Modulo {
  return { targa: m.targa, descrizione: m.descrizione ?? '', note: m.note ?? '' }
}

type Lettura = { stato: 'caricamento' } | { stato: 'pronto'; mezzo: Mezzo | null; altri: Mezzo[] } | { stato: 'errore'; messaggio: string }

/** Scheda del furgone: targa, descrizione, note e le sue scadenze. */
export function MezzoScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const appenaCreato = (posizione.state as { salvato?: boolean } | null)?.salvato === true
  const [lettura, setLettura] = useState<Lettura>({ stato: 'caricamento' })
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  const [iniziale, setIniziale] = useState<Modulo>(MODULO_VUOTO)
  const [provato, setProvato] = useState(false)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreato ? { tipo: 'ok', testo: 'Furgone salvato. Ora aggiungi le sue scadenze.' } : null,
  )

  useEffect(() => {
    let attivo = true
    caricaMezzi().then(
      (mezzi) => {
        if (!attivo) return
        if (nuovo) {
          setLettura({ stato: 'pronto', mezzo: null, altri: mezzi })
          setModulo(MODULO_VUOTO)
          setIniziale(MODULO_VUOTO)
          return
        }
        const mezzo = mezzi.find((m) => m.id === id)
        if (!mezzo) return setLettura({ stato: 'errore', messaggio: 'Furgone non trovato.' })
        setLettura({ stato: 'pronto', mezzo, altri: mezzi.filter((m) => m.id !== id) })
        setModulo(daMezzo(mezzo))
        setIniziale(daMezzo(mezzo))
      },
      (errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }),
    )
    return () => {
      attivo = false
    }
  }, [id, nuovo])

  const modificato = (Object.keys(MODULO_VUOTO) as (keyof Modulo)[]).some((c) => modulo[c] !== iniziale[c])
  useAvvisoUscita(modificato)

  function cambia(campo: keyof Modulo, valore: string) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  const targa = normalizzaTarga(modulo.targa)
  const altri = lettura.stato === 'pronto' ? lettura.altri : []
  const erroreTarga = !targa
    ? 'Scrivi la targa.'
    : altri.some((m) => m.targa === targa)
      ? `C'è già un furgone con la targa ${targa}.`
      : undefined

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setProvato(true)
    if (erroreTarga) return setEsito({ tipo: 'errore', testo: erroreTarga })
    const dati = { targa, descrizione: modulo.descrizione.trim() || null, note: modulo.note.trim() || null }
    setInCorso(true)
    setEsito(null)
    if (nuovo) {
      const { data, error } = await supabase.from('mezzi').insert(dati).select('id').single()
      setInCorso(false)
      if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
      setIniziale(modulo)
      naviga(`/scadenze/furgoni/${data.id}`, { replace: true, state: { salvato: true } })
      return
    }
    const { data, error } = await supabase.from('mezzi').update(dati).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
    setLettura({ stato: 'pronto', mezzo: data, altri })
    setModulo(daMezzo(data))
    setIniziale(daMezzo(data))
    setProvato(false)
    setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
  }

  async function cambiaAttivo(attivo: boolean) {
    if (!id) return
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase.from('mezzi').update({ attivo }).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setLettura({ stato: 'pronto', mezzo: data, altri })
    setEsito({
      tipo: 'ok',
      testo: attivo ? 'Furgone riattivato.' : 'Furgone disattivato: non si propone più nelle scadenze nuove. Le sue scadenze restano.',
    })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Furgone" guida="uso/09-scadenze" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/scadenze/furgoni">Torna ai furgoni</Link>
        </p>
      </>
    )
  }

  const mezzo = lettura.mezzo

  return (
    <>
      <p className="briciole">
        <Link to="/scadenze/furgoni">Furgoni</Link>
      </p>
      <IntestazionePagina
        titolo={nuovo ? 'Nuovo furgone' : [mezzo?.targa, mezzo?.descrizione].filter(Boolean).join(' ')}
        guida="uso/09-scadenze"
      >
        {mezzo && (
          <button type="button" className="pulsante pulsante--secondario" disabled={inCorso} onClick={() => void cambiaAttivo(!mezzo.attivo)}>
            {mezzo.attivo ? 'Disattiva' : 'Riattiva'}
          </button>
        )}
      </IntestazionePagina>

      {mezzo && !mezzo.attivo && <p className="messaggio messaggio--avviso">Furgone non attivo.</p>}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati del furgone">
          <Campo
            etichetta="Targa"
            obbligatorio="obbligatoria"
            valore={modulo.targa}
            onChange={(v) => cambia('targa', v)}
            segnaposto="AB123CD"
            errore={provato || (targa && erroreTarga) ? erroreTarga : undefined}
          />
          <Campo
            etichetta="Descrizione"
            valore={modulo.descrizione}
            onChange={(v) => cambia('descrizione', v)}
            segnaposto="Per esempio: Fiat Ducato bianco"
          />
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea
              rows={3}
              value={modulo.note}
              placeholder="Per esempio: chi lo usa di solito, compagnia assicurativa, officina"
              onChange={(e) => cambia('note', e.target.value)}
            />
          </label>
        </Gruppo>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva il furgone' : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/scadenze/furgoni" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {mezzo && (
          <p className="testo-tenue">
            Creato il {formattaDataOra(mezzo.creato_il)}, ultima modifica il {formattaDataOra(mezzo.aggiornato_il)}.
          </p>
        )}
      </form>

      {mezzo && <ScadenzeCollegate filtro={{ mezzo_id: mezzo.id }} nuova={`mezzo=${mezzo.id}`} titolo="Scadenze del furgone" />}
    </>
  )
}

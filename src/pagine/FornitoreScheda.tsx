import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Campo, Gruppo } from '../componenti/Modulo'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  emailValida,
  normalizzaEmail,
  normalizzaPartitaIva,
  normalizzaTelefono,
  partitaIvaValida,
  pulisciTesto,
} from '../lib/clienti'
import { formattaDataOra } from '../lib/formato'
import { caricaFornitori, chiaveFornitore, type Fornitore } from '../lib/fornitori'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Modulo {
  denominazione: string
  partita_iva: string
  telefono: string
  email: string
  note: string
}

const MODULO_VUOTO: Modulo = { denominazione: '', partita_iva: '', telefono: '', email: '', note: '' }

function daFornitore(f: Fornitore): Modulo {
  return {
    denominazione: f.denominazione,
    partita_iva: f.partita_iva ?? '',
    telefono: f.telefono ?? '',
    email: f.email ?? '',
    note: f.note ?? '',
  }
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; fornitore: Fornitore | null; articoli: number }
  | { stato: 'errore'; messaggio: string }

export function FornitoreScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const appenaCreato = (posizione.state as { salvato?: boolean } | null)?.salvato === true
  const [lettura, setLettura] = useState<Lettura>(nuovo ? { stato: 'pronto', fornitore: null, articoli: 0 } : { stato: 'caricamento' })
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  const [iniziale, setIniziale] = useState<Modulo>(MODULO_VUOTO)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreato ? { tipo: 'ok', testo: 'Fornitore salvato.' } : null,
  )

  useEffect(() => {
    if (nuovo) {
      setLettura({ stato: 'pronto', fornitore: null, articoli: 0 })
      setModulo(MODULO_VUOTO)
      setIniziale(MODULO_VUOTO)
      return
    }
    let attivo = true
    setLettura({ stato: 'caricamento' })
    caricaFornitori().then(
      (fornitori) => {
        if (!attivo) return
        const trovato = fornitori.find((f) => f.id === id)
        if (!trovato) return setLettura({ stato: 'errore', messaggio: 'Fornitore non trovato.' })
        const { articoli, ...fornitore } = trovato
        setLettura({ stato: 'pronto', fornitore, articoli })
        setModulo(daFornitore(fornitore))
        setIniziale(daFornitore(fornitore))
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

  const dati = {
    denominazione: pulisciTesto(modulo.denominazione) ?? '',
    partita_iva: normalizzaPartitaIva(modulo.partita_iva),
    telefono: normalizzaTelefono(modulo.telefono),
    email: normalizzaEmail(modulo.email),
    note: modulo.note.trim() || null,
  }
  const avvisi = [
    ...(dati.partita_iva && !partitaIvaValida(dati.partita_iva) ? ['Partita IVA non valida.'] : []),
    ...(dati.email && !emailValida(dati.email) ? ['Email non valida.'] : []),
  ]

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!dati.denominazione) return setEsito({ tipo: 'errore', testo: 'Il nome del fornitore è obbligatorio.' })
    setInCorso(true)
    setEsito(null)
    try {
      const altri = await caricaFornitori()
      const doppione = altri.find((f) => f.id !== id && chiaveFornitore(f.denominazione) === chiaveFornitore(dati.denominazione))
      if (doppione) {
        setEsito({ tipo: 'errore', testo: `C'è già il fornitore "${doppione.denominazione}": usa quello.` })
        setInCorso(false)
        return
      }
      if (nuovo) {
        const { data, error } = await supabase.from('fornitori').insert(dati).select('id').single()
        if (error) throw new Error(error.message)
        setIniziale(modulo)
        naviga(`/magazzino/fornitori/${data.id}`, { replace: true, state: { salvato: true } })
        return
      }
      const { data, error } = await supabase.from('fornitori').update(dati).eq('id', id).select('*').single()
      if (error) throw new Error(error.message)
      setLettura({ stato: 'pronto', fornitore: data, articoli: lettura.stato === 'pronto' ? lettura.articoli : 0 })
      setModulo(daFornitore(data))
      setIniziale(daFornitore(data))
      setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  async function cambiaAttivo(attivo: boolean) {
    if (!id || lettura.stato !== 'pronto' || !lettura.fornitore) return
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase.from('fornitori').update({ attivo }).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setLettura({ ...lettura, fornitore: data })
    setEsito({
      tipo: 'ok',
      testo: attivo ? 'Fornitore riattivato.' : 'Fornitore disattivato: non si propone più nelle schede. Articoli e bolle restano collegati.',
    })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Fornitore" guida="uso/06-magazzino" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/magazzino/fornitori">Torna ai fornitori</Link>
        </p>
      </>
    )
  }

  const fornitore = lettura.fornitore

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino/fornitori">Fornitori</Link>
      </p>
      <IntestazionePagina titolo={nuovo ? 'Nuovo fornitore' : (fornitore?.denominazione ?? 'Fornitore')} guida="uso/06-magazzino">
        {fornitore && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={inCorso}
            onClick={() => void cambiaAttivo(!fornitore.attivo)}
          >
            {fornitore.attivo ? 'Disattiva' : 'Riattiva'}
          </button>
        )}
      </IntestazionePagina>

      <SchedeMagazzino />

      {fornitore && !fornitore.attivo && <p className="messaggio messaggio--avviso">Fornitore non attivo.</p>}
      {avvisi.length > 0 && (
        <div className="messaggio messaggio--avviso avvisi">
          {avvisi.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati del fornitore">
          <Campo
            etichetta="Nome"
            obbligatorio="obbligatorio"
            valore={modulo.denominazione}
            onChange={(v) => cambia('denominazione', v)}
          />
          <Campo etichetta="Partita IVA" valore={modulo.partita_iva} onChange={(v) => cambia('partita_iva', v)} />
          <Campo etichetta="Telefono" tipo="tel" valore={modulo.telefono} onChange={(v) => cambia('telefono', v)} />
          <Campo etichetta="Email" tipo="email" valore={modulo.email} onChange={(v) => cambia('email', v)} />
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea
              rows={3}
              value={modulo.note}
              placeholder="Per esempio: agente di zona, giorni di consegna, sconti concordati"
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
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva il fornitore' : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/magazzino/fornitori" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {fornitore && (
          <p className="testo-tenue">
            {lettura.articoli > 0 ? (
              <>
                È il fornitore abituale di <Link to={`/magazzino?fornitore=${fornitore.id}`}>{lettura.articoli} articoli</Link>.
              </>
            ) : (
              'Non è ancora il fornitore abituale di nessun articolo.'
            )}{' '}
            Creato il {formattaDataOra(fornitore.creato_il)}, ultima modifica il {formattaDataOra(fornitore.aggiornato_il)}.
          </p>
        )}
      </form>
    </>
  )
}

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { DocumentiPersona } from '../componenti/DocumentiPersona'
import { Campo, Gruppo } from '../componenti/Modulo'
import { Caricamento } from '../componenti/SchermataSemplice'
import { emailValida, normalizzaEmail, normalizzaTelefono, pulisciTesto } from '../lib/clienti'
import { formattaDataOra } from '../lib/formato'
import {
  avvisiPersona,
  mostraSoprannome,
  nomeCognome,
  normalizzaSoprannomi,
  salvaSoprannomi,
  soprannomiDi,
  soprannomiDiAltri,
  type Persona,
} from '../lib/personale'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Modulo {
  nome: string
  cognome: string
  qualifica: string
  interno: 'si' | 'no'
  alCommercialista: 'si' | 'no'
  telefono: string
  email: string
  note: string
  soprannomi: string
}

const MODULO_VUOTO: Modulo = {
  nome: '',
  cognome: '',
  qualifica: '',
  interno: 'si',
  alCommercialista: 'si',
  telefono: '',
  email: '',
  note: '',
  soprannomi: '',
}

function daPersona(p: Persona, soprannomi: string[]): Modulo {
  return {
    nome: p.nome,
    cognome: p.cognome ?? '',
    qualifica: p.qualifica ?? '',
    interno: p.interno ? 'si' : 'no',
    alCommercialista: p.al_commercialista ? 'si' : 'no',
    telefono: p.telefono ?? '',
    email: p.email ?? '',
    note: p.note ?? '',
    soprannomi: soprannomi.map(mostraSoprannome).join('\n'),
  }
}

/** Pulisce i valori prima del salvataggio, con gli stessi formati dei clienti. */
function normalizza(m: Modulo) {
  const note = m.note.trim()
  return {
    nome: pulisciTesto(m.nome) ?? '',
    cognome: pulisciTesto(m.cognome),
    qualifica: pulisciTesto(m.qualifica),
    interno: m.interno === 'si',
    al_commercialista: m.alCommercialista === 'si',
    telefono: normalizzaTelefono(m.telefono),
    email: normalizzaEmail(m.email),
    note: note === '' ? null : note,
  }
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; persona: Persona | null; soprannomi: string[] }
  | { stato: 'errore'; messaggio: string }

export function PersonaScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const appenaCreata = (posizione.state as { salvato?: boolean } | null)?.salvato === true
  const [lettura, setLettura] = useState<Lettura>(nuovo ? { stato: 'pronto', persona: null, soprannomi: [] } : { stato: 'caricamento' })
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  const [iniziale, setIniziale] = useState<Modulo>(MODULO_VUOTO)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreata ? { tipo: 'ok', testo: 'Persona salvata.' } : null,
  )

  useEffect(() => {
    if (nuovo) {
      setLettura({ stato: 'pronto', persona: null, soprannomi: [] })
      setModulo(MODULO_VUOTO)
      setIniziale(MODULO_VUOTO)
      return
    }
    let attivo = true
    setLettura({ stato: 'caricamento' })
    Promise.all([supabase.from('personale').select('*').eq('id', id).maybeSingle(), soprannomiDi(id)]).then(
      ([{ data, error }, soprannomi]) => {
        if (!attivo) return
        if (error) return setLettura({ stato: 'errore', messaggio: error.message })
        if (!data) return setLettura({ stato: 'errore', messaggio: 'Persona non trovata.' })
        setLettura({ stato: 'pronto', persona: data, soprannomi })
        setModulo(daPersona(data, soprannomi))
        setIniziale(daPersona(data, soprannomi))
      },
      (errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }),
    )
    return () => {
      attivo = false
    }
  }, [id, nuovo])

  const modificato = (Object.keys(MODULO_VUOTO) as (keyof Modulo)[]).some((c) => modulo[c] !== iniziale[c])
  useAvvisoUscita(modificato)

  const dati = useMemo(() => normalizza(modulo), [modulo])
  const soprannomi = useMemo(() => normalizzaSoprannomi(modulo.soprannomi), [modulo.soprannomi])
  const persona = lettura.stato === 'pronto' ? lettura.persona : null
  const avvisi = [
    ...avvisiPersona({ ...dati, soprannomi, attivo: persona?.attivo ?? true }),
    ...(dati.email && !emailValida(dati.email) ? ['Email non valida.'] : []),
  ]

  function cambia(campo: keyof Modulo, valore: string) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (lettura.stato !== 'pronto') return
    if (!dati.nome) {
      setEsito({ tipo: 'errore', testo: 'Il nome è obbligatorio.' })
      return
    }
    setInCorso(true)
    setEsito(null)
    try {
      // Ogni soprannome riconosce una sola persona: se è già di qualcun altro si sceglie un soprannome diverso.
      const occupati = await soprannomiDiAltri(soprannomi, id)
      if (occupati.length > 0) {
        setEsito({
          tipo: 'errore',
          testo: `${occupati.map((o) => `"${mostraSoprannome(o.soprannome)}" è già di ${o.persona}`).join('; ')}. Ogni soprannome deve indicare una sola persona: usane uno diverso, per esempio con l'iniziale del cognome.`,
        })
        setInCorso(false)
        return
      }

      if (nuovo) {
        const { data, error } = await supabase.from('personale').insert(dati).select('id').single()
        if (error) throw new Error(error.message)
        await salvaSoprannomi(data.id, soprannomi, [])
        setIniziale(modulo)
        naviga(`/personale/${data.id}`, { replace: true, state: { salvato: true } })
        return
      }

      const { data, error } = await supabase.from('personale').update(dati).eq('id', id).select('*').single()
      if (error) throw new Error(error.message)
      await salvaSoprannomi(data.id, soprannomi, lettura.soprannomi)
      const salvati = await soprannomiDi(data.id)
      setLettura({ stato: 'pronto', persona: data, soprannomi: salvati })
      setModulo(daPersona(data, salvati))
      setIniziale(daPersona(data, salvati))
      setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  async function cambiaAttivo(attivo: boolean) {
    if (!id || lettura.stato !== 'pronto') return
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase.from('personale').update({ attivo }).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setLettura({ ...lettura, persona: data })
    setEsito({
      tipo: 'ok',
      testo: attivo
        ? 'Persona riattivata.'
        : 'Persona disattivata: non compare nell\'elenco, salvo con "Mostra non attivi", e il terminale di magazzino non la vede più. Le ore già registrate restano.',
    })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Persona" guida="uso/05-personale" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/personale">Torna al personale</Link>
        </p>
      </>
    )
  }

  return (
    <>
      <p className="briciole">
        <Link to="/personale">Ore e personale</Link>
      </p>
      <IntestazionePagina
        titolo={nuovo ? 'Nuova persona' : persona ? nomeCognome(persona) : 'Persona'}
        sopra={persona ? [persona.interno ? 'Interno' : 'Esterno', persona.qualifica].filter(Boolean).join(', ') : undefined}
        guida="uso/05-personale"
      >
        {persona && (
          <Link
            to={`/personale/ore?persona=${persona.id}&mese=${new Date().getMonth() + 1}`}
            className="pulsante pulsante--secondario"
          >
            Ore
          </Link>
        )}
        {persona && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={inCorso}
            onClick={() => void cambiaAttivo(!persona.attivo)}
          >
            {persona.attivo ? 'Disattiva' : 'Riattiva'}
          </button>
        )}
      </IntestazionePagina>

      {persona && !persona.attivo && (
        <p className="messaggio messaggio--avviso">Persona non attiva: si consulta ma non compare nell'elenco.</p>
      )}

      {!nuovo && avvisi.length > 0 && (
        <div className="messaggio messaggio--avviso avvisi">
          {avvisi.map((a) => (
            <p key={a}>{a}</p>
          ))}
        </div>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati principali">
          <Campo etichetta="Nome" valore={modulo.nome} onChange={(v) => cambia('nome', v)} obbligatorio="obbligatorio" />
          <Campo etichetta="Cognome" valore={modulo.cognome} onChange={(v) => cambia('cognome', v)} />
          <Campo
            etichetta="Qualifica"
            aiuto="Per esempio idraulico, frigorista, segreteria"
            valore={modulo.qualifica}
            onChange={(v) => cambia('qualifica', v)}
          />
          <label className="campo">
            <span>Rapporto</span>
            <select value={modulo.interno} onChange={(e) => cambia('interno', e.target.value)}>
              <option value="si">Interno (dipendente o titolare)</option>
              <option value="no">Esterno</option>
            </select>
            <small className="campo__aiuto">Il terminale di magazzino vede solo il personale interno e attivo</small>
          </label>
          <label className="campo">
            <span>Mail delle ore al commercialista</span>
            <select value={modulo.alCommercialista} onChange={(e) => cambia('alCommercialista', e.target.value)}>
              <option value="si">Compresa di partenza</option>
              <option value="no">Esclusa di partenza</option>
            </select>
            <small className="campo__aiuto">In Mese per le paghe, Manda al commercialista la spunta o no; si può sempre cambiare prima di mandare</small>
          </label>
        </Gruppo>

        <Gruppo titolo="Soprannomi sui rapportini">
          <label className="campo campo--largo">
            <span>Come si firma sui rapportini</span>
            <textarea
              rows={3}
              value={modulo.soprannomi}
              placeholder={'Per esempio:\nSte\nStefano G.'}
              onChange={(e) => cambia('soprannomi', e.target.value)}
            />
            <small className="campo__aiuto">
              Uno per riga. Maiuscole e minuscole non contano. Ogni soprannome può appartenere a una sola persona: servono alla
              lettura dei rapportini, dalla fase 2, per sapere di chi sono le ore.
            </small>
          </label>
        </Gruppo>

        <Gruppo titolo="Recapiti, facoltativi">
          <Campo etichetta="Telefono" tipo="tel" valore={modulo.telefono} onChange={(v) => cambia('telefono', v)} />
          <Campo etichetta="Email" tipo="email" valore={modulo.email} onChange={(v) => cambia('email', v)} />
        </Gruppo>

        <Gruppo titolo="Altro">
          <label className="campo campo--largo">
            <span>Note</span>
            <textarea rows={3} value={modulo.note} onChange={(e) => cambia('note', e.target.value)} />
          </label>
        </Gruppo>

        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso || (!nuovo && !modificato)}>
            {inCorso ? 'Salvataggio in corso' : nuovo ? 'Salva la persona' : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/personale" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {persona && (
          <p className="testo-tenue">
            Creata il {formattaDataOra(persona.creato_il)}, ultima modifica il {formattaDataOra(persona.aggiornato_il)}. Le ore
            sono nella scheda Ore.
          </p>
        )}
      </form>

      {persona && <DocumentiPersona personaleId={persona.id} />}
    </>
  )
}

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useStampaEtichette } from '../componenti/Etichette'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { ScadenzeCollegate } from '../componenti/ScadenzeCollegate'
import { Campo, Gruppo } from '../componenti/Modulo'
import { Caricamento } from '../componenti/SchermataSemplice'
import { codiceOccupato } from '../lib/articoli'
import {
  caricaContenuto,
  caricaPrestiti,
  chiELHa,
  contenutoInTesto,
  etichettaTipoAttrezzatura,
  lavoriPerUscita,
  leggiContenuto,
  salvaContenuto,
  TIPI_ATTREZZATURA,
  totalePezzi,
  type Attrezzatura,
  type PrestitoCompleto,
} from '../lib/attrezzature'
import { pulisciTesto } from '../lib/clienti'
import { formattaData, formattaDataOra } from '../lib/formato'
import { caricaPersonale, nomeCompleto, type PersonaConSoprannomi } from '../lib/personale'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Modulo {
  codice: string
  descrizione: string
  tipo: string
  numero_serie: string
  ubicazione: string
  contenuto: string
  note: string
}

const MODULO_VUOTO: Modulo = { codice: '', descrizione: '', tipo: 'singola', numero_serie: '', ubicazione: '', contenuto: '', note: '' }

function daAttrezzatura(a: Attrezzatura, contenuto: string): Modulo {
  return {
    codice: a.codice,
    descrizione: a.descrizione,
    tipo: a.tipo,
    numero_serie: a.numero_serie ?? '',
    ubicazione: a.ubicazione ?? '',
    contenuto,
    note: a.note ?? '',
  }
}

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; attrezzatura: Attrezzatura | null }
  | { stato: 'errore'; messaggio: string }

export function AttrezzaturaScheda() {
  const { id } = useParams()
  const nuovo = id === undefined
  const naviga = useNavigate()
  const posizione = useLocation()
  const appenaCreata = (posizione.state as { salvato?: boolean } | null)?.salvato === true
  const [lettura, setLettura] = useState<Lettura>(nuovo ? { stato: 'pronto', attrezzatura: null } : { stato: 'caricamento' })
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO)
  const [iniziale, setIniziale] = useState<Modulo>(MODULO_VUOTO)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(
    appenaCreata ? { tipo: 'ok', testo: 'Attrezzatura salvata.' } : null,
  )

  useEffect(() => {
    if (nuovo) {
      setLettura({ stato: 'pronto', attrezzatura: null })
      setModulo(MODULO_VUOTO)
      setIniziale(MODULO_VUOTO)
      return
    }
    let attivo = true
    setLettura({ stato: 'caricamento' })
    Promise.all([supabase.from('attrezzature').select('*').eq('id', id).maybeSingle(), caricaContenuto(id)]).then(
      ([{ data, error }, pezzi]) => {
        if (!attivo) return
        if (error) return setLettura({ stato: 'errore', messaggio: error.message })
        if (!data) return setLettura({ stato: 'errore', messaggio: 'Attrezzatura non trovata.' })
        setLettura({ stato: 'pronto', attrezzatura: data })
        setModulo(daAttrezzatura(data, contenutoInTesto(pezzi)))
        setIniziale(daAttrezzatura(data, contenutoInTesto(pezzi)))
      },
      (errore: Error) => attivo && setLettura({ stato: 'errore', messaggio: errore.message }),
    )
    return () => {
      attivo = false
    }
  }, [id, nuovo])

  const modificato = (Object.keys(MODULO_VUOTO) as (keyof Modulo)[]).some((c) => modulo[c] !== iniziale[c])
  useAvvisoUscita(modificato)
  const pezzi = useMemo(() => leggiContenuto(modulo.contenuto), [modulo.contenuto])
  const attrezzatura = lettura.stato === 'pronto' ? lettura.attrezzatura : null
  const etichette = useStampaEtichette()

  function cambia(campo: keyof Modulo, valore: string) {
    setModulo((m) => ({ ...m, [campo]: valore }))
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const descrizione = pulisciTesto(modulo.descrizione)
    if (!descrizione) return setEsito({ tipo: 'errore', testo: 'La descrizione è obbligatoria.' })
    const gruppo = modulo.tipo === 'gruppo'
    const dati = {
      codice: modulo.codice.trim(),
      descrizione,
      tipo: modulo.tipo,
      numero_serie: gruppo ? null : pulisciTesto(modulo.numero_serie),
      ubicazione: pulisciTesto(modulo.ubicazione),
      note: modulo.note.trim() || null,
    }
    setInCorso(true)
    setEsito(null)
    try {
      if (dati.codice) {
        const occupato = await codiceOccupato(dati.codice, id)
        if (occupato) {
          setEsito({ tipo: 'errore', testo: `Il codice ${dati.codice} è già usato da ${occupato}. Ogni etichetta deve indicare una cosa sola.` })
          setInCorso(false)
          return
        }
      }
      // Codice vuoto: lo assegna il database (ATT0001, ATT0002...).
      const { data, error } = nuovo
        ? await supabase.from('attrezzature').insert(dati).select('*').single()
        : await supabase.from('attrezzature').update(dati).eq('id', id).select('*').single()
      if (error) throw new Error(error.message)
      await salvaContenuto(data.id, gruppo ? pezzi : [])
      if (nuovo) {
        setIniziale(modulo)
        naviga(`/magazzino/attrezzature/${data.id}`, { replace: true, state: { salvato: true } })
        return
      }
      const salvato = contenutoInTesto(gruppo ? pezzi : [])
      setLettura({ stato: 'pronto', attrezzatura: data })
      setModulo(daAttrezzatura(data, salvato))
      setIniziale(daAttrezzatura(data, salvato))
      setEsito({ tipo: 'ok', testo: 'Modifiche salvate.' })
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${(errore as Error).message}` })
    }
    setInCorso(false)
  }

  async function cambiaAttiva(attiva: boolean) {
    if (!id || !attrezzatura) return
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase.from('attrezzature').update({ attiva }).eq('id', id).select('*').single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setLettura({ stato: 'pronto', attrezzatura: data })
    setEsito({
      tipo: 'ok',
      testo: attiva ? 'Attrezzatura riattivata.' : 'Attrezzatura disattivata: il terminale non la vede più. Lo storico resta.',
    })
  }

  if (lettura.stato === 'caricamento') return <Caricamento />
  if (lettura.stato === 'errore') {
    return (
      <>
        <IntestazionePagina titolo="Attrezzatura" guida="uso/06-magazzino" />
        <p className="messaggio messaggio--errore" role="alert">
          {lettura.messaggio}
        </p>
        <p>
          <Link to="/magazzino/attrezzature">Torna alle attrezzature</Link>
        </p>
      </>
    )
  }

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino/attrezzature">Attrezzature</Link>
      </p>
      <IntestazionePagina
        titolo={nuovo ? 'Nuova attrezzatura' : (attrezzatura?.descrizione ?? 'Attrezzatura')}
        sopra={attrezzatura ? `${etichettaTipoAttrezzatura(attrezzatura.tipo)} · codice ${attrezzatura.codice}` : undefined}
        guida="uso/06-magazzino"
      >
        {attrezzatura && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            onClick={() =>
              etichette.stampa([
                {
                  codice: attrezzatura.codice,
                  descrizione: attrezzatura.tipo === 'gruppo' ? `${attrezzatura.descrizione} (gruppo)` : attrezzatura.descrizione,
                },
              ])
            }
          >
            Stampa etichetta
          </button>
        )}
        {attrezzatura && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={inCorso}
            onClick={() => void cambiaAttiva(!attrezzatura.attiva)}
          >
            {attrezzatura.attiva ? 'Disattiva' : 'Riattiva'}
          </button>
        )}
      </IntestazionePagina>
      {etichette.elemento}


      {attrezzatura && !attrezzatura.attiva && (
        <p className="messaggio messaggio--avviso">Attrezzatura non attiva: si consulta ma non compare nell'elenco.</p>
      )}

      <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
        <Gruppo titolo="Dati principali">
          <Campo
            etichetta="Codice"
            aiuto={nuovo ? "Vuoto: lo assegna l'app, per esempio ATT0001. È quello da stampare sull'etichetta" : "Quello dell'etichetta e del codice a barre"}
            valore={modulo.codice}
            onChange={(v) => cambia('codice', v)}
          />
          <label className="campo">
            <span>Tipo</span>
            <select value={modulo.tipo} onChange={(e) => cambia('tipo', e.target.value)}>
              {TIPI_ATTREZZATURA.map((t) => (
                <option key={t.valore} value={t.valore}>
                  {t.etichetta}
                </option>
              ))}
            </select>
            <small className="campo__aiuto">Un gruppo esce e rientra con un solo codice</small>
          </label>
          <Campo
            etichetta="Descrizione"
            obbligatorio="obbligatoria"
            largo
            segnaposto={modulo.tipo === 'gruppo' ? 'Per esempio: cassetta attrezzi caldaie' : 'Per esempio: pressatrice Viega Pressgun'}
            valore={modulo.descrizione}
            onChange={(v) => cambia('descrizione', v)}
          />
          {modulo.tipo === 'singola' && (
            <Campo etichetta="Numero di serie" valore={modulo.numero_serie} onChange={(v) => cambia('numero_serie', v)} />
          )}
          <Campo etichetta="Ubicazione" aiuto="Dove sta quando è in magazzino" valore={modulo.ubicazione} onChange={(v) => cambia('ubicazione', v)} />
        </Gruppo>

        {modulo.tipo === 'gruppo' && (
          <Gruppo titolo="Cosa contiene il gruppo">
            <label className="campo campo--largo">
              <span>Un attrezzo per riga</span>
              <textarea
                rows={8}
                value={modulo.contenuto}
                placeholder={'Per esempio:\nAvvitatore Makita\n2 x chiave a pappagallo\nSet punte 4-12 mm'}
                onChange={(e) => cambia('contenuto', e.target.value)}
              />
              <small className="campo__aiuto">
                Per più pezzi uguali scrivi la quantità con una x davanti: "2 x chiave a pappagallo". Al rientro serve a
                controllare che torni tutto.
                {pezzi.length > 0 && ` Ora: ${pezzi.length} ${pezzi.length === 1 ? 'voce' : 'voci'}, ${totalePezzi(pezzi)} pezzi.`}
              </small>
            </label>
          </Gruppo>
        )}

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
            {inCorso ? 'Salvataggio in corso' : nuovo ? "Salva l'attrezzatura" : 'Salva le modifiche'}
          </button>
          {!nuovo && modificato && (
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)} disabled={inCorso}>
              Annulla le modifiche
            </button>
          )}
          {nuovo && (
            <Link to="/magazzino/attrezzature" className="pulsante pulsante--secondario">
              Annulla
            </Link>
          )}
        </div>
        {attrezzatura && (
          <p className="testo-tenue">
            Creata il {formattaDataOra(attrezzatura.creato_il)}, ultima modifica il {formattaDataOra(attrezzatura.aggiornato_il)}.
          </p>
        )}
      </form>

      {attrezzatura && <UsciteRientri attrezzatura={attrezzatura} />}
      {attrezzatura && (
        <ScadenzeCollegate filtro={{ attrezzatura_id: attrezzatura.id }} nuova={`attrezzatura=${attrezzatura.id}`} titolo="Scadenze e tarature" />
      )}
    </>
  )
}

/** Chi ha preso l'attrezzatura, per quale lavoro, e quando l'ha riportata. */
function UsciteRientri({ attrezzatura }: { attrezzatura: Attrezzatura }) {
  const [prestiti, setPrestiti] = useState<PrestitoCompleto[] | null>(null)
  const [persone, setPersone] = useState<PersonaConSoprannomi[]>([])
  const [lavori, setLavori] = useState<{ id: string; codice: string | null; titolo: string }[]>([])
  const [persona, setPersona] = useState('')
  const [lavoro, setLavoro] = useState('')
  const [nota, setNota] = useState('')
  const [chiRiporta, setChiRiporta] = useState('')
  const [mancanti, setMancanti] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'avviso' | 'errore'; testo: string } | null>(null)

  const leggi = useCallback(() => {
    caricaPrestiti(attrezzatura.id).then(setPrestiti, (e: Error) => setEsito({ tipo: 'errore', testo: e.message }))
  }, [attrezzatura.id])

  useEffect(() => {
    leggi()
    caricaPersonale().then((p) => setPersone(p.filter((x) => x.attivo)), () => setPersone([]))
    lavoriPerUscita().then(setLavori, () => setLavori([]))
  }, [leggi])

  const aperto = prestiti?.find((p) => p.riportato_il === null) ?? null
  // Cosa mancava all'ultimo rientro, finché l'ufficio non segna che è stato ritrovato o sistemato.
  const ultimo = prestiti?.[0] ?? null
  const incompleta = ultimo && ultimo.riportato_il && ultimo.mancanti && !ultimo.mancanti_ritrovati_il ? ultimo : null

  async function registraUscita(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!persona) return setEsito({ tipo: 'errore', testo: "Scegli chi prende l'attrezzatura." })
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase
      .from('prestiti_attrezzature')
      .insert({ attrezzatura_id: attrezzatura.id, personale_id: persona, lavoro_id: lavoro || null, note: nota.trim() || null })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Uscita non registrata: ${error.message}` })
    setPersona('')
    setLavoro('')
    setNota('')
    setEsito({ tipo: 'ok', testo: 'Uscita registrata.' })
    leggi()
  }

  async function registraRientro(prestito: PrestitoCompleto) {
    setInCorso(true)
    setEsito(null)
    const manca = attrezzatura.tipo === 'gruppo' ? mancanti.trim() || null : null
    const { error } = await supabase
      .from('prestiti_attrezzature')
      .update({ riportato_il: new Date().toISOString(), riportato_da: chiRiporta || null, mancanti: manca })
      .eq('id', prestito.id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Rientro non registrato: ${error.message}` })
    setChiRiporta('')
    setMancanti('')
    setEsito({
      tipo: manca ? 'avviso' : 'ok',
      testo: manca ? `Rientro registrato, con i pezzi che mancano: ${manca}.` : 'Rientro registrato: è di nuovo in magazzino.',
    })
    leggi()
  }

  async function segnaRitrovati(prestito: PrestitoCompleto) {
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase
      .from('prestiti_attrezzature')
      .update({ mancanti_ritrovati_il: new Date().toISOString() })
      .eq('id', prestito.id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non riuscita: ${error.message}` })
    setEsito({ tipo: 'ok', testo: "Segnato: l'attrezzatura è di nuovo completa. Il rientro resta nello storico." })
    leggi()
  }

  return (
    <section className="scheda">
      <h2>Uscite e rientri</h2>
      {prestiti === null && <Caricamento />}
      {prestiti && (
        <>
          {aperto ? (
            <div className="messaggio messaggio--avviso">
              <p>
                <strong>Fuori dal magazzino</strong>: presa da {chiELHa(aperto)} il {formattaDataOra(aperto.preso_il)}.
              </p>
              <form
                className="riga-aggiunta"
                onSubmit={(e) => {
                  e.preventDefault()
                  void registraRientro(aperto)
                }}
                noValidate
              >
                <label className="campo">
                  <span>Chi la riporta</span>
                  <select value={chiRiporta} onChange={(e) => setChiRiporta(e.target.value)}>
                    <option value="">Non specificato</option>
                    {persone.map((p) => (
                      <option key={p.id} value={p.id}>
                        {nomeCompleto(p)}
                      </option>
                    ))}
                  </select>
                </label>
                {attrezzatura.tipo === 'gruppo' && (
                  <label className="campo">
                    <span>Cosa manca</span>
                    <input value={mancanti} onChange={(e) => setMancanti(e.target.value)} placeholder="Vuoto se c'è tutto" maxLength={1000} />
                  </label>
                )}
                <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
                  Registra il rientro
                </button>
              </form>
            </div>
          ) : (
            <>
              <p>
                <span className="etichetta etichetta--ok">In magazzino</span>
              </p>
              {incompleta && (
                <div className="messaggio messaggio--avviso">
                  <p>
                    <strong>All'ultimo rientro mancava</strong>: {incompleta.mancanti}
                    {incompleta.riportato_il && ` (rientro del ${formattaDataOra(incompleta.riportato_il)}`}
                    {incompleta.riportatoDa ? `, riportata da ${incompleta.riportatoDa})` : ')'}.
                  </p>
                  <p>
                    <button
                      type="button"
                      className="pulsante pulsante--secondario"
                      disabled={inCorso}
                      onClick={() => void segnaRitrovati(incompleta)}
                    >
                      Ritrovato tutto
                    </button>
                  </p>
                </div>
              )}
              {attrezzatura.attiva && (
                <form className="riga-aggiunta riga-aggiunta--uscita" onSubmit={(e) => void registraUscita(e)} noValidate>
                  <label className="campo">
                    <span>Chi la prende</span>
                    <select value={persona} onChange={(e) => setPersona(e.target.value)}>
                      <option value="">Scegli</option>
                      {persone.map((p) => (
                        <option key={p.id} value={p.id}>
                          {nomeCompleto(p)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="campo">
                    <span>Per quale lavoro</span>
                    <select value={lavoro} onChange={(e) => setLavoro(e.target.value)}>
                      <option value="">Nessuno in particolare</option>
                      {lavori.map((l) => (
                        <option key={l.id} value={l.id}>
                          {[l.codice, l.titolo].filter(Boolean).join(' ')}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="campo">
                    <span>Nota</span>
                    <input value={nota} onChange={(e) => setNota(e.target.value)} />
                  </label>
                  <button type="submit" className="pulsante pulsante--secondario" disabled={inCorso || !persona}>
                    Registra l'uscita
                  </button>
                </form>
              )}
            </>
          )}
          {esito && (
            <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
              {esito.testo}
            </p>
          )}
          {prestiti.length === 0 ? (
            <p className="testo-tenue">Nessuna uscita registrata.</p>
          ) : (
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th>Uscita</th>
                    <th>Chi e per quale lavoro</th>
                    <th>Rientro</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {prestiti.map((p) => (
                    <tr key={p.id}>
                      <td className="non-a-capo">{formattaDataOra(p.preso_il)}</td>
                      <td>
                        {p.lavoro ? (
                          <>
                            {chiELHa({ ...p, lavoro: null })} per{' '}
                            <Link to={`/lavori/${p.lavoro.id}`}>{[p.lavoro.codice, p.lavoro.titolo].filter(Boolean).join(' ')}</Link>
                          </>
                        ) : (
                          chiELHa(p)
                        )}
                      </td>
                      <td>
                        {p.riportato_il ? (
                          <>
                            <span className="non-a-capo">{formattaDataOra(p.riportato_il)}</span>
                            {p.riportatoDa && <span className="sotto">da {p.riportatoDa}</span>}
                            {p.mancanti && (
                              <span className={p.mancanti_ritrovati_il ? 'sotto' : 'sotto sotto--avviso'}>
                                Mancava: {p.mancanti}
                                {p.mancanti_ritrovati_il && ` (ritrovato il ${formattaData(p.mancanti_ritrovati_il)})`}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="etichetta etichetta--attesa">Ancora fuori</span>
                        )}
                      </td>
                      <td>{p.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="testo-tenue">
            Uscite e rientri si registrano dal terminale di magazzino TC22 leggendo l'etichetta: qui si vedono tutti, e
            l'ufficio può registrarli a mano.
          </p>
        </>
      )}
    </section>
  )
}

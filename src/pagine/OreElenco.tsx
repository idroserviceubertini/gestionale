import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { SchedePersonale } from '../componenti/SchedePersonale'
import { oggiInItalia } from '../lib/articoli'
import { formattaData } from '../lib/formato'
import { caricaPersonale, nomeCompleto, type PersonaConSoprannomi } from '../lib/personale'
import { testoAssenza, type Assenza } from '../lib/oreMese'
import { leggiOre, numeroCampo, testoOre } from '../lib/rapportini'
import { supabase, type RigaVista } from '../lib/supabase'

const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre']

type Mensile = RigaVista<'v_ore_mensili'>

interface OraUfficio {
  id: string
  personale_id: string
  data: string
  ore: number | null
  descrizione: string | null
}

interface OraDettaglio {
  id: string
  data: string
  tipo: string
  entrata: string | null
  inizio_pausa: string | null
  fine_pausa: string | null
  uscita: string | null
  ore: number | null
  descrizione: string | null
  lavoro: { id: string; codice: string | null; titolo: string } | null
  rapportino: { id: string; numero: number } | null
}

type Esito = { tipo: 'ok' | 'errore'; testo: string } | null

const ETICHETTE_TIPO: Record<string, string> = { lavoro: 'Lavoro', magazzino: 'Magazzino', ufficio: 'Ufficio', altro: 'Altro' }

const PAGINA = 1000

async function caricaOreUfficio(anno: number): Promise<OraUfficio[]> {
  const tutte: OraUfficio[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('ore')
      .select('id, personale_id, data, ore, descrizione')
      .eq('tipo', 'ufficio')
      .gte('data', `${anno}-01-01`)
      .lte('data', `${anno}-12-31`)
      .order('data', { ascending: false })
      .order('creato_il', { ascending: false })
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutte.push(...data)
    if (data.length < PAGINA) return tutte
  }
}

function fineMese(anno: number, mese: number): string {
  const giorni = new Date(anno, mese, 0).getDate()
  return `${anno}-${String(mese).padStart(2, '0')}-${String(giorni).padStart(2, '0')}`
}

const ora = (t: string | null) => (t ? t.slice(0, 5) : '')

/** Ore per persona e mese, con le ore d'ufficio indicate come quantità e il riepilogo dell'anno. */
export function OreElenco() {
  const [parametri, setParametri] = useSearchParams()
  const annoCorrente = Number(oggiInItalia().slice(0, 4))
  const anno = Number(parametri.get('anno')) || annoCorrente
  const mese = Number(parametri.get('mese')) || 0
  const persona = parametri.get('persona') ?? ''

  const [persone, setPersone] = useState<PersonaConSoprannomi[] | null>(null)
  const [mensili, setMensili] = useState<Mensile[] | null>(null)
  const [ufficio, setUfficio] = useState<OraUfficio[] | null>(null)
  const [dettaglio, setDettaglio] = useState<OraDettaglio[] | null>(null)
  const [assenzeMese, setAssenzeMese] = useState<Assenza[]>([])
  const [errore, setErrore] = useState('')
  const [versione, setVersione] = useState(0)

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

  useEffect(() => {
    caricaPersonale().then(setPersone, (e: Error) => setErrore(e.message))
  }, [])

  useEffect(() => {
    let attivo = true
    setMensili(null)
    setUfficio(null)
    Promise.all([supabase.from('v_ore_mensili').select('*').eq('anno', anno), caricaOreUfficio(anno)]).then(
      ([m, u]) => {
        if (!attivo) return
        if (m.error) return setErrore(m.error.message)
        setMensili(m.data)
        setUfficio(u)
      },
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [anno, versione])

  useEffect(() => {
    if (!persona || !mese) {
      setDettaglio(null)
      setAssenzeMese([])
      return
    }
    let attivo = true
    setDettaglio(null)
    setAssenzeMese([])
    supabase
      .from('assenze')
      .select('id, personale_id, data, tipo, ore, descrizione')
      .eq('personale_id', persona)
      .gte('data', `${anno}-${String(mese).padStart(2, '0')}-01`)
      .lte('data', fineMese(anno, mese))
      .order('data')
      .then(({ data }) => attivo && setAssenzeMese(data ?? []))
    supabase
      .from('ore')
      .select(
        'id, data, tipo, entrata, inizio_pausa, fine_pausa, uscita, ore, descrizione, lavoro:lavori(id, codice, titolo), rapportino:rapportini(id, numero)',
      )
      .eq('personale_id', persona)
      .gte('data', `${anno}-${String(mese).padStart(2, '0')}-01`)
      .lte('data', fineMese(anno, mese))
      .order('data')
      .order('entrata', { nullsFirst: false })
      .then(({ data, error }) => {
        if (!attivo) return
        if (error) return setErrore(error.message)
        setDettaglio(data as unknown as OraDettaglio[])
      })
    return () => {
      attivo = false
    }
  }, [persona, mese, anno, versione])

  const perId = useMemo(() => new Map((persone ?? []).map((p) => [p.id, p])), [persone])
  const nome = useCallback(
    (id: string) => {
      const p = perId.get(id)
      return p ? nomeCompleto(p) : 'Persona non trovata'
    },
    [perId],
  )

  const anni = useMemo(() => {
    const elenco = new Set([annoCorrente, annoCorrente - 1, anno])
    return [...elenco].sort((a, b) => b - a)
  }, [annoCorrente, anno])

  // Riepilogo del periodo scelto (anno intero o un mese), per persona.
  const riepilogo = useMemo(() => {
    const perPersona = new Map<string, { lavori: number; magazzino: number; ufficio: number; altro: number; totale: number }>()
    for (const m of mensili ?? []) {
      if (!m.personale_id || (mese && m.mese !== mese)) continue
      if (persona && m.personale_id !== persona) continue
      const t = perPersona.get(m.personale_id) ?? { lavori: 0, magazzino: 0, ufficio: 0, altro: 0, totale: 0 }
      t.lavori += m.ore_lavori ?? 0
      t.magazzino += m.ore_magazzino ?? 0
      t.ufficio += m.ore_ufficio ?? 0
      t.altro += m.ore_altro ?? 0
      t.totale += m.ore_totali ?? 0
      perPersona.set(m.personale_id, t)
    }
    return [...perPersona.entries()].sort((a, b) => nome(a[0]).localeCompare(nome(b[0]), 'it'))
  }, [mensili, mese, persona, nome])

  // Ore d'ufficio mese per mese nell'anno: quante ore costa l'ufficio.
  const ufficioPerMese = useMemo(() => {
    const perPersona = new Map<string, number[]>()
    for (const m of mensili ?? []) {
      if (!m.personale_id || !m.mese || !(m.ore_ufficio ?? 0)) continue
      if (persona && m.personale_id !== persona) continue
      const mesi = perPersona.get(m.personale_id) ?? Array<number>(12).fill(0)
      mesi[m.mese - 1] += m.ore_ufficio ?? 0
      perPersona.set(m.personale_id, mesi)
    }
    return [...perPersona.entries()].sort((a, b) => nome(a[0]).localeCompare(nome(b[0]), 'it'))
  }, [mensili, persona, nome])

  const somma = (valori: number[]) => valori.reduce((s, v) => s + v, 0)
  const periodo = mese ? `${MESI[mese - 1].toLowerCase()} ${anno}` : `${anno}`
  const aggiorna = useCallback(() => setVersione((v) => v + 1), [])

  return (
    <>
      <IntestazionePagina titolo="Ore e personale" guida="uso/05-personale" />
      <SchedePersonale />

      <section className="scheda">
        <div className="filtri filtri--ore">
          <label className="campo">
            <span>Anno</span>
            <select value={anno} onChange={(e) => cambiaParametro('anno', e.target.value === String(annoCorrente) ? '' : e.target.value)}>
              {anni.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Mese</span>
            <select value={mese} onChange={(e) => cambiaParametro('mese', e.target.value === '0' ? '' : e.target.value)}>
              <option value={0}>Tutto l'anno</option>
              {MESI.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Persona</span>
            <select value={persona} onChange={(e) => cambiaParametro('persona', e.target.value)}>
              <option value="">Tutte</option>
              {(persone ?? [])
                .filter((p) => p.attivo || p.id === persona)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {nomeCompleto(p)}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {errore && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le ore: {errore}
          </p>
        )}
      </section>

      <OreUfficio
        persone={persone}
        righe={ufficio}
        anno={anno}
        mese={mese}
        persona={persona}
        nome={nome}
        onCambio={aggiorna}
      />

      <section className="scheda">
        <h2>Riepilogo {periodo}</h2>
        <p className="testo-tenue">
          Ore di ogni persona: sui lavori e in magazzino dai rapportini, in ufficio da quelle scritte qui sopra. Per le buste paga, con
          straordinari, buoni pasto e assenze, apri <Link to={`/personale/mese?anno=${anno}&mese=${mese || Number(oggiInItalia().slice(5, 7))}`}>Mese per le paghe</Link>.
        </p>
        {mensili === null && !errore && <Caricamento />}
        {mensili && riepilogo.length === 0 && <p className="testo-tenue">Nessuna ora registrata in questo periodo.</p>}
        {riepilogo.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta">
              <thead>
                <tr>
                  <th>Persona</th>
                  <th className="numero">Lavori</th>
                  <th className="numero">Magazzino</th>
                  <th className="numero">Ufficio</th>
                  <th className="numero">Totale</th>
                </tr>
              </thead>
              <tbody>
                {riepilogo.map(([id, t]) => (
                  <tr key={id}>
                    <td>
                      <button type="button" className="collegamento" onClick={() => cambiaParametro('persona', id)}>
                        {nome(id)}
                      </button>
                    </td>
                    <td className="numero">{testoOre(t.lavori)}</td>
                    <td className="numero">{testoOre(t.magazzino)}</td>
                    <td className="numero">{testoOre(t.ufficio)}</td>
                    <td className="numero forte">{testoOre(t.totale)}</td>
                  </tr>
                ))}
              </tbody>
              {riepilogo.length > 1 && (
                <tfoot>
                  <tr>
                    <td className="forte">Totale</td>
                    <td className="numero forte">{testoOre(somma(riepilogo.map(([, t]) => t.lavori)))}</td>
                    <td className="numero forte">{testoOre(somma(riepilogo.map(([, t]) => t.magazzino)))}</td>
                    <td className="numero forte">{testoOre(somma(riepilogo.map(([, t]) => t.ufficio)))}</td>
                    <td className="numero forte">{testoOre(somma(riepilogo.map(([, t]) => t.totale)))}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </section>

      <section className="scheda">
        <h2>Ufficio mese per mese, {anno}</h2>
        <p className="testo-tenue">Le ore d'ufficio di ogni persona nell'anno: a fine anno dicono quante ore è costato l'ufficio.</p>
        {mensili && ufficioPerMese.length === 0 && <p className="testo-tenue">Nessuna ora d'ufficio nel {anno}.</p>}
        {ufficioPerMese.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta">
              <thead>
                <tr>
                  <th>Persona</th>
                  {MESI.map((m) => (
                    <th key={m} className="numero">
                      {m.slice(0, 3)}
                    </th>
                  ))}
                  <th className="numero">Anno</th>
                </tr>
              </thead>
              <tbody>
                {ufficioPerMese.map(([id, mesi]) => (
                  <tr key={id}>
                    <td className="non-a-capo">{nome(id)}</td>
                    {mesi.map((v, i) => (
                      <td key={i} className="numero">
                        {v ? testoOre(v) : ''}
                      </td>
                    ))}
                    <td className="numero forte">{testoOre(somma(mesi))}</td>
                  </tr>
                ))}
              </tbody>
              {ufficioPerMese.length > 1 && (
                <tfoot>
                  <tr>
                    <td className="forte">Totale</td>
                    {MESI.map((m, i) => (
                      <td key={m} className="numero forte">
                        {testoOre(somma(ufficioPerMese.map(([, mesi]) => mesi[i]))) || ''}
                      </td>
                    ))}
                    <td className="numero forte">{testoOre(somma(ufficioPerMese.map(([, mesi]) => somma(mesi))))}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </section>

      {persona && (
        <section className="scheda">
          <h2>
            {nome(persona)}, giorno per giorno{mese ? `: ${periodo}` : ''}
          </h2>
          {!mese && <p className="testo-tenue">Scegli un mese per vedere le ore di {nome(persona)} giorno per giorno.</p>}
          {mese > 0 && dettaglio === null && !errore && <Caricamento />}
          {dettaglio && dettaglio.length === 0 && <p className="testo-tenue">Nessuna ora in questo mese.</p>}
          {mese > 0 && assenzeMese.length > 0 && (
            <p className="testo-tenue">
              Assenze del mese: {assenzeMese.map((a) => `${formattaData(a.data)} ${testoAssenza(a, true)}`).join('; ')}.{' '}
              <Link to={`/personale/assenze?anno=${anno}&mese=${mese}&persona=${persona}`}>Vai alle assenze</Link>
            </p>
          )}
          {dettaglio && dettaglio.length > 0 && (
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Dove</th>
                    <th>Orari</th>
                    <th className="numero">Ore</th>
                  </tr>
                </thead>
                <tbody>
                  {dettaglio.map((o) => (
                    <tr key={o.id}>
                      <td className="non-a-capo">{formattaData(o.data)}</td>
                      <td>{ETICHETTE_TIPO[o.tipo] ?? o.tipo}</td>
                      <td>
                        {o.lavoro && (
                          <Link to={`/lavori/${o.lavoro.id}`}>
                            {o.lavoro.codice} {o.lavoro.titolo}
                          </Link>
                        )}
                        {o.rapportino && (
                          <span className="sotto">
                            <Link to={`/rapportini/${o.rapportino.id}`}>Rapportino n. {o.rapportino.numero}</Link>
                          </span>
                        )}
                        {o.descrizione && <span className="sotto">{o.descrizione}</span>}
                      </td>
                      <td className="non-a-capo">
                        {o.entrata
                          ? `${ora(o.entrata)}-${ora(o.uscita)}${o.inizio_pausa ? `, pausa ${ora(o.inizio_pausa)}-${ora(o.fine_pausa)}` : ''}`
                          : ''}
                      </td>
                      <td className="numero">{testoOre(o.ore)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4} className="forte">
                      Totale del mese
                    </td>
                    <td className="numero forte">{testoOre(somma(dettaglio.map((o) => o.ore ?? 0)))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Ore d'ufficio: persona, giorno e quantità di ore, senza orari
// ---------------------------------------------------------------------------

interface InModifica {
  id: string
  personale_id: string
  data: string
  ore: string
  descrizione: string
}

function OreUfficio({
  persone,
  righe,
  anno,
  mese,
  persona,
  nome,
  onCambio,
}: {
  persone: PersonaConSoprannomi[] | null
  righe: OraUfficio[] | null
  anno: number
  mese: number
  persona: string
  nome: (id: string) => string
  onCambio: () => void
}) {
  const [chi, setChi] = useState(persona)
  const [data, setData] = useState(oggiInItalia())
  const [ore, setOre] = useState('')
  const [descrizione, setDescrizione] = useState('')
  const [modifica, setModifica] = useState<InModifica | null>(null)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  useEffect(() => {
    if (persona) setChi(persona)
  }, [persona])

  const visibili = (righe ?? []).filter(
    (r) => (!persona || r.personale_id === persona) && (!mese || Number(r.data.slice(5, 7)) === mese),
  )
  const totale = visibili.reduce((s, r) => s + (r.ore ?? 0), 0)

  /** Controlla persona, data e ore; restituisce l'errore da mostrare o le ore lette. */
  function controlla(personaId: string, giorno: string, testo: string): string | number {
    if (!personaId) return 'Scegli la persona.'
    if (!giorno) return 'Indica il giorno.'
    const valore = leggiOre(testo)
    if (valore === null || !Number.isFinite(valore) || valore <= 0 || valore > 24)
      return 'Scrivi le ore come numero, per esempio 3,5 oppure 3:30, fino a 24.'
    return Math.round(valore * 100) / 100
  }

  async function aggiungi(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const valore = controlla(chi, data, ore)
    if (typeof valore === 'string') return setEsito({ tipo: 'errore', testo: valore })
    const stessoGiorno = (righe ?? []).filter((r) => r.personale_id === chi && r.data === data)
    if (
      stessoGiorno.length > 0 &&
      !window.confirm(
        `${nome(chi)} ha già ${testoOre(stessoGiorno.reduce((s, r) => s + (r.ore ?? 0), 0))} ore d'ufficio il ${formattaData(data)}. Aggiungere anche queste?`,
      )
    )
      return
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('ore').insert({
      personale_id: chi,
      data,
      tipo: 'ufficio',
      ore_indicate: valore,
      descrizione: descrizione.replace(/\s+/g, ' ').trim() || null,
    })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Ore non salvate: ${error.message}` })
    setOre('')
    setDescrizione('')
    setEsito({ tipo: 'ok', testo: `Aggiunte ${testoOre(valore)} ore d'ufficio a ${nome(chi)} il ${formattaData(data)}.` })
    onCambio()
  }

  async function salvaModifica() {
    if (!modifica) return
    const valore = controlla(modifica.personale_id, modifica.data, modifica.ore)
    if (typeof valore === 'string') return setEsito({ tipo: 'errore', testo: valore })
    setInCorso(true)
    const { error } = await supabase
      .from('ore')
      .update({
        personale_id: modifica.personale_id,
        data: modifica.data,
        ore_indicate: valore,
        descrizione: modifica.descrizione.replace(/\s+/g, ' ').trim() || null,
      })
      .eq('id', modifica.id)
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non salvata: ${error.message}` })
    setModifica(null)
    setEsito({ tipo: 'ok', testo: 'Modifica salvata.' })
    onCambio()
  }

  async function elimina(r: OraUfficio) {
    if (!window.confirm(`Eliminare ${testoOre(r.ore)} ore d'ufficio di ${nome(r.personale_id)} del ${formattaData(r.data)}?`)) return
    const { error } = await supabase.from('ore').delete().eq('id', r.id)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    setEsito(null)
    onCambio()
  }

  const attive = (persone ?? []).filter((p) => p.attivo)

  return (
    <section className="scheda">
      <h2>Inserisci ore d'ufficio</h2>
      <p className="testo-tenue">
        Le ore passate in ufficio non sono sui rapportini: scegli la persona e il giorno, scrivi quante ore (per esempio 3,5) e premi
        Aggiungi le ore. Non si fatturano e non vanno sui lavori.
      </p>
      <form className="riga-aggiunta riga-aggiunta--ore" onSubmit={(e) => void aggiungi(e)} noValidate>
        <label className="campo">
          <span>Persona</span>
          <select value={chi} onChange={(e) => setChi(e.target.value)}>
            <option value="">Scegli</option>
            {attive.map((p) => (
              <option key={p.id} value={p.id}>
                {nomeCompleto(p)}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Giorno</span>
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        <label className="campo">
          <span>Ore</span>
          <input inputMode="decimal" value={ore} placeholder="3,5" onChange={(e) => setOre(e.target.value)} />
        </label>
        <label className="campo">
          <span>Cosa, facoltativo</span>
          <input value={descrizione} placeholder="Preventivi, fatture, telefonate" onChange={(e) => setDescrizione(e.target.value)} />
        </label>
        <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
          Aggiungi le ore
        </button>
      </form>
      {esito && (
        <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
          {esito.testo}
        </p>
      )}

      <h3 className="titolo-elenco">
        Ore d'ufficio inserite {persona ? `di ${nome(persona)} ` : ''}
        {mese ? `a ${MESI[mese - 1].toLowerCase()} ${anno}` : `nel ${anno}`}
      </h3>
      {righe === null && <Caricamento />}
      {righe && visibili.length === 0 && (
        <p className="testo-tenue">
          Nessuna ora d'ufficio {persona ? `di ${nome(persona)} ` : ''}
          {mese ? `a ${MESI[mese - 1].toLowerCase()} ${anno}` : `nel ${anno}`}.
        </p>
      )}
      {visibili.length > 0 && (
        <div className="tabella-scorrevole">
          <table className="tabella tabella--compatta tabella-modulo">
            <thead>
              <tr>
                <th>Giorno</th>
                <th>Persona</th>
                <th className="numero">Ore</th>
                <th>Cosa</th>
                <th>
                  <span className="nascosto">Azioni</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibili.map((r) =>
                modifica?.id === r.id ? (
                  <tr key={r.id}>
                    <td className="colonna-data">
                      <input
                        type="date"
                        aria-label="Giorno"
                        value={modifica.data}
                        onChange={(e) => setModifica({ ...modifica, data: e.target.value })}
                      />
                    </td>
                    <td className="colonna-persona">
                      <select
                        aria-label="Persona"
                        value={modifica.personale_id}
                        onChange={(e) => setModifica({ ...modifica, personale_id: e.target.value })}
                      >
                        {(persone ?? [])
                          .filter((p) => p.attivo || p.id === modifica.personale_id)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {nomeCompleto(p)}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td className="colonna-numero">
                      <input
                        inputMode="decimal"
                        aria-label="Ore"
                        value={modifica.ore}
                        onChange={(e) => setModifica({ ...modifica, ore: e.target.value })}
                      />
                    </td>
                    <td>
                      <input
                        aria-label="Cosa"
                        value={modifica.descrizione}
                        onChange={(e) => setModifica({ ...modifica, descrizione: e.target.value })}
                      />
                    </td>
                    <td className="non-a-capo">
                      <button type="button" className="collegamento" disabled={inCorso} onClick={() => void salvaModifica()}>
                        Salva
                      </button>{' '}
                      <button type="button" className="collegamento" onClick={() => setModifica(null)}>
                        Annulla
                      </button>
                    </td>
                  </tr>
                ) : (
                  <tr key={r.id}>
                    <td className="non-a-capo">{formattaData(r.data)}</td>
                    <td>{nome(r.personale_id)}</td>
                    <td className="numero">{testoOre(r.ore)}</td>
                    <td>{r.descrizione}</td>
                    <td className="non-a-capo">
                      <button
                        type="button"
                        className="collegamento"
                        onClick={() =>
                          setModifica({
                            id: r.id,
                            personale_id: r.personale_id,
                            data: r.data,
                            ore: numeroCampo(r.ore, 2),
                            descrizione: r.descrizione ?? '',
                          })
                        }
                      >
                        Modifica
                      </button>{' '}
                      <button type="button" className="collegamento" onClick={() => void elimina(r)}>
                        Elimina
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="forte">
                  Totale
                </td>
                <td className="numero forte">{testoOre(totale)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  )
}

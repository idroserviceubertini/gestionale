import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Caricamento } from '../componenti/SchermataSemplice'
import { SchedePersonale } from '../componenti/SchedePersonale'
import { oggiInItalia } from '../lib/articoli'
import { formattaData } from '../lib/formato'
import {
  MESI,
  TIPI_ASSENZA,
  etichettaAssenza,
  giornoSettimana,
  giorniDaSegnare,
  testoTotaleAssenza,
  type Assenza,
  type TipoAssenza,
} from '../lib/oreMese'
import { caricaPersonale, nomeCognome, nomeCompleto, type PersonaConSoprannomi } from '../lib/personale'
import { leggiOre, testoOre } from '../lib/rapportini'
import { supabase } from '../lib/supabase'

const PAGINA = 1000
const SIGLE = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab']

type Esito = { tipo: 'ok' | 'errore' | 'avviso'; testo: string } | null

async function caricaAssenze(anno: number): Promise<Assenza[]> {
  const tutte: Assenza[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('assenze')
      .select('id, personale_id, data, tipo, ore, descrizione')
      .gte('data', `${anno}-01-01`)
      .lte('data', `${anno}-12-31`)
      .order('data')
      .order('personale_id')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutte.push(...data)
    if (data.length < PAGINA) return tutte
  }
}

/** Ferie, permessi, malattia, maternità e paternità, corsi e fiere: per persona e giorno, anche più giorni in una volta. */
export function AssenzeElenco() {
  const [parametri, setParametri] = useSearchParams()
  const annoCorrente = Number(oggiInItalia().slice(0, 4))
  const anno = Number(parametri.get('anno')) || annoCorrente
  const mese = Number(parametri.get('mese')) || 0
  const persona = parametri.get('persona') ?? ''

  const [persone, setPersone] = useState<PersonaConSoprannomi[] | null>(null)
  const [assenze, setAssenze] = useState<Assenza[] | null>(null)
  const [errore, setErrore] = useState('')
  const [versione, setVersione] = useState(0)
  const [scelte, setScelte] = useState<Set<string>>(new Set())
  const [esitoElenco, setEsitoElenco] = useState<Esito>(null)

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
    setAssenze(null)
    caricaAssenze(anno).then(
      (a) => attivo && setAssenze(a),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [anno, versione])

  const perId = useMemo(() => new Map((persone ?? []).map((p) => [p.id, p])), [persone])
  const nome = useCallback(
    (id: string) => {
      const p = perId.get(id)
      return p ? nomeCompleto(p) : 'Persona non trovata'
    },
    [perId],
  )
  const aggiorna = useCallback(() => setVersione((v) => v + 1), [])

  const anni = useMemo(() => [...new Set([annoCorrente + 1, annoCorrente, annoCorrente - 1, anno])].sort((a, b) => b - a), [annoCorrente, anno])
  const periodo = mese ? `${MESI[mese - 1].toLowerCase()} ${anno}` : `${anno}`

  const visibili = useMemo(
    () =>
      (assenze ?? []).filter(
        (a) => (!persona || a.personale_id === persona) && (!mese || Number(a.data.slice(5, 7)) === mese),
      ),
    [assenze, persona, mese],
  )

  // Riepilogo del periodo per persona: giorni interi e ore per tipo.
  const riepilogo = useMemo(() => {
    const perPersona = new Map<string, Record<string, { giorni: number; ore: number }>>()
    for (const a of visibili) {
      const tipi = perPersona.get(a.personale_id) ?? {}
      const t = (tipi[a.tipo] ??= { giorni: 0, ore: 0 })
      if (a.ore === null) t.giorni += 1
      else t.ore = Math.round((t.ore + a.ore) * 100) / 100
      perPersona.set(a.personale_id, tipi)
    }
    return [...perPersona.entries()].sort((a, b) => nome(a[0]).localeCompare(nome(b[0]), 'it'))
  }, [visibili, nome])
  const tipiRiepilogo = TIPI_ASSENZA.filter((t) => riepilogo.some(([, tipi]) => tipi[t.valore]))

  useEffect(() => {
    setScelte(new Set())
  }, [anno, mese, persona, versione])

  async function eliminaScelte(ids: string[]) {
    if (ids.length === 0) return
    const testo = ids.length === 1 ? "Eliminare l'assenza scelta?" : `Eliminare le ${ids.length} assenze scelte?`
    if (!window.confirm(testo)) return
    const { error } = await supabase.from('assenze').delete().in('id', ids)
    if (error) return setEsitoElenco({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    setEsitoElenco({ tipo: 'ok', testo: ids.length === 1 ? 'Assenza eliminata.' : `${ids.length} assenze eliminate.` })
    aggiorna()
  }

  const tutteScelte = visibili.length > 0 && visibili.every((a) => scelte.has(a.id))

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
            Impossibile leggere le assenze: {errore}
          </p>
        )}
      </section>

      <SegnaAssenza persone={persone} persona={persona} onCambio={aggiorna} />

      <section className="scheda">
        <h2>Riepilogo {periodo}</h2>
        <p className="testo-tenue">I numeri sono giorni interi; le assenze a ore sono indicate con "h".</p>
        {assenze === null && !errore && <Caricamento />}
        {assenze && riepilogo.length === 0 && <p className="testo-tenue">Nessuna assenza in questo periodo.</p>}
        {riepilogo.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta">
              <thead>
                <tr>
                  <th>Persona</th>
                  {tipiRiepilogo.map((t) => (
                    <th key={t.valore} className="numero">
                      {t.valore === 'permesso' ? 'Permessi' : t.etichetta}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {riepilogo.map(([id, tipi]) => (
                  <tr key={id}>
                    <td>
                      <button type="button" className="collegamento" onClick={() => cambiaParametro('persona', id)}>
                        {nome(id)}
                      </button>
                    </td>
                    {tipiRiepilogo.map((t) => (
                      <td key={t.valore} className="numero">
                        {testoTotaleAssenza(tipi[t.valore])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="scheda">
        <h2>
          Assenze {persona ? `di ${nome(persona)} ` : ''}
          {mese ? `di ${periodo}` : `del ${anno}`}
        </h2>
        {esitoElenco && (
          <p className={`messaggio messaggio--${esitoElenco.tipo}`} role={esitoElenco.tipo === 'errore' ? 'alert' : 'status'}>
            {esitoElenco.testo}
          </p>
        )}
        {assenze === null && !errore && <Caricamento />}
        {assenze && visibili.length === 0 && <p className="testo-tenue">Nessuna assenza segnata.</p>}
        {visibili.length > 0 && (
          <>
            <div className="azioni azioni--elenco">
              <button
                type="button"
                className="pulsante pulsante--secondario"
                disabled={scelte.size === 0}
                onClick={() => void eliminaScelte([...scelte])}
              >
                Elimina le scelte{scelte.size > 0 ? ` (${scelte.size})` : ''}
              </button>
            </div>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Scegli tutte"
                        checked={tutteScelte}
                        onChange={() => setScelte(tutteScelte ? new Set() : new Set(visibili.map((a) => a.id)))}
                      />
                    </th>
                    <th>Giorno</th>
                    <th>Persona</th>
                    <th>Tipo</th>
                    <th className="numero">Durata</th>
                    <th>Note</th>
                    <th>
                      <span className="nascosto">Azioni</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibili.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Scegli ${etichettaAssenza(a.tipo)} del ${formattaData(a.data)}`}
                          checked={scelte.has(a.id)}
                          onChange={() =>
                            setScelte((attuali) => {
                              const nuove = new Set(attuali)
                              if (nuove.has(a.id)) nuove.delete(a.id)
                              else nuove.add(a.id)
                              return nuove
                            })
                          }
                        />
                      </td>
                      <td className="non-a-capo">
                        {SIGLE[giornoSettimana(a.data)]} {formattaData(a.data)}
                      </td>
                      <td>{nome(a.personale_id)}</td>
                      <td>{etichettaAssenza(a.tipo)}</td>
                      <td className="numero non-a-capo">{a.ore === null ? 'Giornata' : `${testoOre(a.ore)} h`}</td>
                      <td>{a.descrizione}</td>
                      <td>
                        <button type="button" className="collegamento" onClick={() => void eliminaScelte([a.id])}>
                          Elimina
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  )
}

// ---------------------------------------------------------------------------
// Segna un'assenza: una o più persone, uno o più giorni
// ---------------------------------------------------------------------------

function SegnaAssenza({
  persone,
  persona,
  onCambio,
}: {
  persone: PersonaConSoprannomi[] | null
  persona: string
  onCambio: () => void
}) {
  const [chi, setChi] = useState<Set<string>>(new Set(persona ? [persona] : []))
  const [tipo, setTipo] = useState<TipoAssenza>('ferie')
  const [dal, setDal] = useState(oggiInItalia())
  const [al, setAl] = useState('')
  const [aOre, setAOre] = useState(false)
  const [ore, setOre] = useState('')
  const [conSabato, setConSabato] = useState(false)
  const [descrizione, setDescrizione] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)
  const [avviso, setAvviso] = useState('')

  useEffect(() => {
    if (persona) setChi(new Set([persona]))
  }, [persona])

  const attive = (persone ?? []).filter((p) => p.attivo && p.interno)
  const nomeDi = (id: string) => {
    const p = (persone ?? []).find((x) => x.id === id)
    return p ? nomeCognome(p) : 'Persona non trovata'
  }
  const soloOre = tipo === 'permesso' || aOre
  const piuGiorni = Boolean(al) && al !== dal

  function cambiaChi(id: string) {
    setChi((attuali) => {
      const nuovi = new Set(attuali)
      if (nuovi.has(id)) nuovi.delete(id)
      else nuovi.add(id)
      return nuovi
    })
  }

  async function segna(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEsito(null)
    setAvviso('')
    if (chi.size === 0) return setEsito({ tipo: 'errore', testo: 'Scegli almeno una persona.' })
    if (!dal) return setEsito({ tipo: 'errore', testo: 'Indica il giorno.' })
    const fine = al || dal
    if (fine < dal) return setEsito({ tipo: 'errore', testo: 'Il giorno di fine viene prima di quello di inizio.' })
    let valoreOre: number | null = null
    if (soloOre) {
      const v = leggiOre(ore)
      if (v === null || !Number.isFinite(v) || v <= 0 || v > 24)
        return setEsito({ tipo: 'errore', testo: 'Scrivi le ore come numero, per esempio 0,5 oppure 2 o 1:30, fino a 24.' })
      valoreOre = Math.round(v * 100) / 100
    }
    const testoDescrizione = descrizione.replace(/\s+/g, ' ').trim()
    if (tipo === 'altro' && !testoDescrizione)
      return setEsito({ tipo: 'errore', testo: 'Per Altro scrivi cosa: è la parola che va nella cella del mese.' })
    // Un giorno solo si segna sempre; più giorni saltano domeniche, festivi e, se non richiesto, i sabati.
    const giorni = fine === dal ? [dal] : giorniDaSegnare(dal, fine, conSabato)
    if (giorni.length === 0)
      return setEsito({ tipo: 'errore', testo: 'Nessun giorno da segnare: controlla le date (al massimo un anno; domeniche e festivi si saltano).' })

    const righe = [...chi].flatMap((personale_id) =>
      giorni.map((data) => ({ personale_id, data, tipo, ore: valoreOre, descrizione: testoDescrizione || null })),
    )
    setInCorso(true)
    const { data, error } = await supabase
      .from('assenze')
      .upsert(righe, { onConflict: 'personale_id,data,tipo', ignoreDuplicates: true })
      .select('id')
    if (error) {
      setInCorso(false)
      return setEsito({ tipo: 'errore', testo: `Assenze non salvate: ${error.message}` })
    }
    const nuove = data?.length ?? 0
    const gia = righe.length - nuove
    const nomiScelti = [...chi].map(nomeDi)
    const quali = nomiScelti.length > 1 ? `${nomiScelti.slice(0, -1).join(', ')} e ${nomiScelti.at(-1)}` : nomiScelti[0]
    const periodo = fine === dal ? `il ${formattaData(dal)}` : `dal ${formattaData(dal)} al ${formattaData(fine)}`
    const parola = etichettaAssenza(tipo).toLowerCase()
    setEsito({
      tipo: 'ok',
      testo:
        `Segnate ${nuove === 1 ? '1 giornata' : `${nuove} giornate`} di ${parola}${valoreOre ? ` (${testoOre(valoreOre)} ore)` : ''} per ${quali}, ${periodo}.` +
        (gia > 0 ? ` ${gia === 1 ? "Una c'era già" : `${gia} c'erano già`} e non è cambiata.` : ''),
    })

    // Assenze di giornata intera in giorni con ore registrate: da controllare.
    if (valoreOre === null) {
      const { data: conOre } = await supabase
        .from('ore')
        .select('personale_id, data, ore')
        .in('personale_id', [...chi])
        .in('data', giorni)
      if (conOre && conOre.length > 0) {
        const perGiorno = new Map<string, number>()
        for (const o of conOre) perGiorno.set(`${o.personale_id}|${o.data}`, (perGiorno.get(`${o.personale_id}|${o.data}`) ?? 0) + (o.ore ?? 0))
        setAvviso(
          `Controlla: ${[...perGiorno.entries()]
            .map(([k, v]) => {
              const [id, giorno] = k.split('|')
              return `${nomeDi(id)} ha ${testoOre(v)} ore registrate il ${formattaData(giorno)}`
            })
            .join('; ')}.`,
        )
      }
    }
    setInCorso(false)
    setOre('')
    setDescrizione('')
    onCambio()
  }

  return (
    <section className="scheda">
      <h2>Segna un'assenza</h2>
      <p className="testo-tenue">
        Scegli una o più persone, il tipo e il giorno. Per più giorni (per esempio le ferie di Natale) indica anche il giorno di fine:
        domeniche e festivi si saltano da soli, i sabati solo se non li spunti. I permessi si segnano a ore.
      </p>
      <form className="modulo" onSubmit={(e) => void segna(e)} noValidate>
        <fieldset className="gruppo">
          <legend>Chi</legend>
          <div className="scelta-persone">
            {attive.map((p) => (
              <label key={p.id} className="spunta spunta--piccola">
                <input type="checkbox" checked={chi.has(p.id)} onChange={() => cambiaChi(p.id)} />
                <span>{nomeCompleto(p)}</span>
              </label>
            ))}
          </div>
          <div className="azioni azioni--strette">
            <button type="button" className="collegamento" onClick={() => setChi(new Set(attive.map((p) => p.id)))}>
              Tutti
            </button>
            <button type="button" className="collegamento" onClick={() => setChi(new Set())}>
              Nessuno
            </button>
          </div>
        </fieldset>
        <div className="gruppo__campi">
          <label className="campo">
            <span>Tipo</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoAssenza)}>
              {TIPI_ASSENZA.map((t) => (
                <option key={t.valore} value={t.valore}>
                  {t.etichetta}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Dal giorno</span>
            <input type="date" value={dal} onChange={(e) => setDal(e.target.value)} />
          </label>
          <label className="campo">
            <span>Al giorno, se più di uno</span>
            <input type="date" value={al} min={dal} onChange={(e) => setAl(e.target.value)} />
          </label>
        </div>
        <div className="scelta-durata">
          {tipo !== 'permesso' && (
            <label className="spunta spunta--piccola">
              <input type="checkbox" checked={aOre} onChange={(e) => setAOre(e.target.checked)} />
              <span>Solo alcune ore, non tutta la giornata</span>
            </label>
          )}
          {piuGiorni && (
            <label className="spunta spunta--piccola">
              <input type="checkbox" checked={conSabato} onChange={(e) => setConSabato(e.target.checked)} />
              <span>Anche i sabati</span>
            </label>
          )}
        </div>
        <div className="gruppo__campi">
          {soloOre && (
            <label className="campo">
              <span>Ore{piuGiorni ? ' al giorno' : ''}</span>
              <input inputMode="decimal" value={ore} placeholder="0,5" onChange={(e) => setOre(e.target.value)} />
            </label>
          )}
          <label className="campo campo--doppio">
            <span>{tipo === 'altro' ? 'Cosa (va nella cella del mese)' : 'Note, facoltative'}</span>
            <input
              value={descrizione}
              placeholder={tipo === 'corso' ? 'Corso F-gas a Milano' : tipo === 'altro' ? 'Donazione sangue' : ''}
              onChange={(e) => setDescrizione(e.target.value)}
            />
          </label>
        </div>
        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}
        {avviso && (
          <p className="messaggio messaggio--avviso" role="status">
            {avviso}
          </p>
        )}
        <div className="azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
            {inCorso ? 'Salvataggio in corso' : "Segna l'assenza"}
          </button>
        </div>
      </form>
    </section>
  )
}

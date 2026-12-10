import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { EsportaExtra } from '../componenti/EsportaExtra'
import { BolleCantiere } from '../componenti/BolleCantiere'
import { MaterialiMagazzino } from '../componenti/MaterialiMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData, formattaEuro } from '../lib/formato'
import {
  CERTIFICAZIONI,
  etichettaDocumento,
  leggiImporto,
  linkValido,
  requisitiPratica,
  requisitoSpuntato,
  situazionePratica,
  statiPratica,
  TIPI_DOCUMENTO,
  titoloPratica,
  VARIANTI,
  type Lavoro,
} from '../lib/lavori'
import { etichettaTipoFattura, fattureDelLavoro, linkNuovaFattura, testoIncasso, type Fattura } from '../lib/fatture'
import { caricaPersonale, type PersonaConSoprannomi } from '../lib/personale'
import { caricaRapportini, contiRapportino, nomiSquadra, testoOre, type RapportinoElenco } from '../lib/rapportini'
import { supabase, type Riga, type RigaVista } from '../lib/supabase'

type Esito = { tipo: 'ok' | 'errore'; testo: string } | null

function oggi(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function Messaggio({ esito }: { esito: Esito }) {
  if (!esito) return null
  return (
    <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
      {esito.testo}
    </p>
  )
}

/**
 * Sezioni sotto la scheda di un lavoro già salvato: rapportini, materiali dal magazzino, extra, fatture, certificazioni e
 * pratiche, link a Drive.
 */
export function LavoroAllegati({ lavoro, onCambioImporti }: { lavoro: Lavoro; onCambioImporti: () => void }) {
  return (
    <>
      <RapportiniLavoro lavoro={lavoro} />
      <MaterialiMagazzino lavoroId={lavoro.id} />
      <BolleCantiere lavoroId={lavoro.id} />
      <VociExtra lavoro={lavoro} onCambio={onCambioImporti} />
      <FattureLavoro lavoro={lavoro} />
      <Certificazioni lavoroId={lavoro.id} />
      <LinkDrive lavoroId={lavoro.id} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Riepilogo economico, dalla vista v_lavori_consuntivo
// ---------------------------------------------------------------------------

type Consuntivo = RigaVista<'v_lavori_consuntivo'>

function Cifra({ etichetta, valore, nota, forte }: { etichetta: string; valore: string; nota?: string; forte?: boolean }) {
  return (
    <div className={forte ? 'cifra cifra--forte' : 'cifra'}>
      <span className="cifra__etichetta">{etichetta}</span>
      <span className="cifra__valore">{valore}</span>
      {nota && <span className="cifra__nota">{nota}</span>}
    </div>
  )
}

const ore = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 })

/** Da dove vengono i materiali del conto: terminale (uscite meno rientri) e rapportini. */
function notaMateriali(dati: Consuntivo): string | undefined {
  const terminale = dati.materiali_da_terminale ?? 0
  const rapportini = dati.materiali_da_rapportini ?? 0
  if (terminale === 0 && rapportini === 0) return undefined
  return `Terminale ${formattaEuro(terminale)}, rapportini ${formattaEuro(rapportini)}`
}

/** Quanto vale il lavoro: ore, materiali, extra, da fatturare, fatturato e incassato. */
export function RiepilogoEconomico({ lavoroId, versione }: { lavoroId: string; versione: number }) {
  const [dati, setDati] = useState<Consuntivo | null>(null)
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let attivo = true
    supabase
      .from('v_lavori_consuntivo')
      .select('*')
      .eq('lavoro_id', lavoroId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!attivo) return
        if (error) setErrore(error.message)
        else setDati(data)
      })
    return () => {
      attivo = false
    }
  }, [lavoroId, versione])

  if (errore) {
    return (
      <p className="messaggio messaggio--errore" role="alert">
        Impossibile calcolare il riepilogo economico: {errore}
      </p>
    )
  }
  if (!dati) return null

  const n = (v: number | null) => v ?? 0
  const aPreventivo = dati.modalita === 'a_corpo'
  const daIncassare = n(dati.fatturato) - n(dati.incassato)
  const effettivo = n(dati.valore_ore) + n(dati.valore_materiali)
  const nonAccettato = dati.stato === 'sopralluogo' || dati.stato === 'preventivo'

  return (
    <section className="scheda">
      <div className="scheda__testa">
        <h2>Riepilogo economico</h2>
        <span className="etichetta">{aPreventivo ? 'A preventivo' : 'A consuntivo'}</span>
      </div>
      <div className="cifre">
        {aPreventivo && (
          <Cifra
            etichetta="Preventivo"
            valore={dati.importo_preventivo === null ? 'Da inserire' : formattaEuro(dati.importo_preventivo)}
          />
        )}
        <Cifra etichetta="Ore" valore={formattaEuro(n(dati.valore_ore))} nota={`${ore.format(n(dati.ore))} ore`} />
        <Cifra etichetta="Materiali" valore={formattaEuro(n(dati.valore_materiali))} nota={notaMateriali(dati)} />
        <Cifra etichetta="Extra" valore={formattaEuro(n(dati.valore_extra))} />
        <Cifra
          etichetta="Totale da fatturare"
          valore={formattaEuro(n(dati.valore_da_fatturare))}
          nota={aPreventivo ? 'Preventivo più extra' : 'Ore, materiali ed extra'}
          forte
        />
      </div>
      <div className="cifre">
        <Cifra etichetta="Fatturato" valore={formattaEuro(n(dati.fatturato))} />
        <Cifra etichetta="Incassato" valore={formattaEuro(n(dati.incassato))} />
        <Cifra etichetta="Resta da fatturare" valore={formattaEuro(n(dati.residuo_da_fatturare))} forte />
        <Cifra etichetta="Da incassare" valore={formattaEuro(daIncassare)} />
      </div>
      {aPreventivo && dati.importo_preventivo !== null && effettivo > 0 && (
        <p className="testo-tenue">
          Ore e materiali effettivi: {formattaEuro(effettivo)}, cioè {formattaEuro(Math.abs(n(dati.scostamento_dal_preventivo)))}{' '}
          {n(dati.scostamento_dal_preventivo) > 0 ? 'oltre' : 'sotto'} il preventivo.
        </p>
      )}
      {n(dati.materiali_senza_prezzo) > 0 && (
        <p className="messaggio messaggio--avviso">
          {n(dati.materiali_senza_prezzo) === 1
            ? '1 riga di materiale è senza prezzo e resta fuori dal conto'
            : `${n(dati.materiali_senza_prezzo)} righe di materiale sono senza prezzo e restano fuori dal conto`}
          . Scrivi il prezzo nel rapportino oppure, per il terminale, nell'operazione che trovi in Materiali dal magazzino.
        </p>
      )}
      <p className="testo-tenue">
        Importi IVA esclusa. Le ore arrivano dai rapportini. I materiali sono quelli usciti dal magazzino con il terminale,
        meno quelli rientrati, più quelli scritti sui rapportini, che servono per il materiale non passato dal terminale
        (furgone di scorta, extra). Fatture e incassi arrivano dal registro in Da fatturare.
        {nonAccettato && ' Il lavoro non è ancora accettato: gli importi sono indicativi.'}
      </p>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Rapportini del lavoro
// ---------------------------------------------------------------------------

function RapportiniLavoro({ lavoro }: { lavoro: Lavoro }) {
  const [righe, setRighe] = useState<RapportinoElenco[] | null>(null)
  const [persone, setPersone] = useState<Map<string, PersonaConSoprannomi>>(new Map())
  const [errore, setErrore] = useState('')
  const naviga = useNavigate()

  useEffect(() => {
    let attivo = true
    Promise.all([caricaRapportini(lavoro.id), caricaPersonale()]).then(
      ([r, p]) => {
        if (!attivo) return
        setRighe(r)
        setPersone(new Map(p.map((x) => [x.id, x])))
      },
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [lavoro.id])

  const conti = (righe ?? []).map((r) => contiRapportino(r))
  const somma = (chiave: 'ore' | 'valoreOre' | 'materiali' | 'extra' | 'totale') => conti.reduce((s, c) => s + c[chiave], 0)

  return (
    <section className="scheda">
      <div className="scheda__testa">
        <h2>Rapportini</h2>
        <Link to={`/rapportini/nuovo?lavoro=${lavoro.id}`} className="pulsante pulsante--secondario">
          Nuovo rapportino
        </Link>
      </div>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere i rapportini: {errore}
        </p>
      )}
      {righe === null && !errore && <Caricamento />}
      {righe && righe.length === 0 && <p className="testo-tenue">Nessun rapportino per questo lavoro.</p>}
      {righe && righe.length > 0 && (
        <div className="tabella-scorrevole">
          <table className="tabella tabella--compatta tabella--elenco">
            <thead>
              <tr>
                <th>Data</th>
                <th>Squadra</th>
                <th className="numero">Ore</th>
                <th className="numero">Valore ore</th>
                <th className="numero">Materiali</th>
                <th className="numero">Extra</th>
              </tr>
            </thead>
            <tbody>
              {righe.map((r, i) => (
                <tr key={r.id} onClick={() => naviga(`/rapportini/${r.id}`)}>
                  <td className="non-a-capo">
                    <Link to={`/rapportini/${r.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                      {r.data ? formattaData(r.data) : 'Senza data'}
                    </Link>
                    <span className="sotto">n. {r.numero}</span>
                  </td>
                  <td>
                    {nomiSquadra(r.ore, persone)}
                    {conti[i].senzaPrezzo > 0 && (
                      <span className="sotto sotto--avviso">
                        {conti[i].senzaPrezzo === 1 ? '1 materiale senza prezzo' : `${conti[i].senzaPrezzo} materiali senza prezzo`}
                      </span>
                    )}
                  </td>
                  <td className="numero">{testoOre(conti[i].ore)}</td>
                  <td className="numero non-a-capo">{formattaEuro(conti[i].valoreOre)}</td>
                  <td className="numero non-a-capo">{formattaEuro(conti[i].materiali)}</td>
                  <td className="numero non-a-capo">{formattaEuro(conti[i].extra)}</td>
                </tr>
              ))}
            </tbody>
            {righe.length > 1 && (
              <tfoot>
                <tr>
                  <td colSpan={2} className="forte">
                    Totale
                  </td>
                  <td className="numero forte">{testoOre(somma('ore'))}</td>
                  <td className="numero forte non-a-capo">{formattaEuro(somma('valoreOre'))}</td>
                  <td className="numero forte non-a-capo">{formattaEuro(somma('materiali'))}</td>
                  <td className="numero forte non-a-capo">{formattaEuro(somma('extra'))}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {lavoro.modalita === 'a_corpo' && righe && righe.length > 0 && (
        <p className="testo-tenue">
          Lavoro a preventivo: ore e materiali servono al confronto con il preventivo, si fatturano solo gli extra.
        </p>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Extra
// ---------------------------------------------------------------------------

type VoceExtra = Riga<'voci_extra'> & { rapportino: { numero: number; data: string | null } | null }

function VociExtra({ lavoro, onCambio }: { lavoro: Lavoro; onCambio: () => void }) {
  const [voci, setVoci] = useState<VoceExtra[] | null>(null)
  const [esporta, setEsporta] = useState(false)
  const [scelte, setScelte] = useState<Set<string>>(new Set())
  const [data, setData] = useState(oggi())
  const [descrizione, setDescrizione] = useState('')
  const [importo, setImporto] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  const carica = useCallback(async () => {
    const { data: righe, error } = await supabase
      .from('voci_extra')
      .select('*, rapportino:rapportini(numero, data)')
      .eq('lavoro_id', lavoro.id)
      .order('data')
      .order('creato_il')
    if (error) setEsito({ tipo: 'errore', testo: `Impossibile leggere gli extra: ${error.message}` })
    else setVoci(righe)
  }, [lavoro.id])

  useEffect(() => {
    void carica()
  }, [carica])

  async function aggiungi(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const valore = leggiImporto(importo)
    if (!descrizione.trim()) return setEsito({ tipo: 'errore', testo: "Scrivi cosa è l'extra, per esempio \"5 radiatori al primo piano\"." })
    if (!Number.isFinite(valore)) return setEsito({ tipo: 'errore', testo: "L'importo deve essere un numero, per esempio 400,00." })
    if (!data) return setEsito({ tipo: 'errore', testo: 'Indica la data.' })
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('voci_extra').insert({
      lavoro_id: lavoro.id,
      data,
      descrizione: descrizione.replace(/\s+/g, ' ').trim(),
      importo: Math.round(valore * 100) / 100,
    })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Extra non salvato: ${error.message}` })
    setDescrizione('')
    setImporto('')
    setEsito({ tipo: 'ok', testo: 'Extra aggiunto.' })
    await carica()
    onCambio()
  }

  function apriEsportazione() {
    setScelte(new Set((voci ?? []).map((v) => v.id)))
    setEsporta(true)
  }

  function scegli(id: string) {
    const nuove = new Set(scelte)
    if (nuove.has(id)) nuove.delete(id)
    else nuove.add(id)
    setScelte(nuove)
  }

  async function elimina(voce: VoceExtra) {
    if (!window.confirm(`Eliminare l'extra "${voce.descrizione}" di ${formattaEuro(voce.importo)}?`)) return
    const { error } = await supabase.from('voci_extra').delete().eq('id', voce.id)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    setEsito(null)
    await carica()
    onCambio()
  }

  const totale = (voci ?? []).reduce((somma, v) => somma + v.importo, 0)
  const aPreventivo = lavoro.modalita === 'a_corpo'
  const tutteScelte = !!voci && voci.length > 0 && voci.every((v) => scelte.has(v.id))

  return (
    <section className="scheda">
      <div className="scheda__testa">
        <h2>Extra</h2>
        {voci && voci.length > 0 && !esporta && (
          <button type="button" className="pulsante pulsante--secondario" onClick={apriEsportazione}>
            Riepilogo per il cliente
          </button>
        )}
      </div>
      <p className="testo-tenue">
        {aPreventivo
          ? 'Lavori e materiali fuori dal preventivo: si fatturano in più rispetto al preventivo.'
          : 'Importi a parte, oltre a ore e materiali.'}{' '}
        Quelli scritti sui rapportini si modificano dal rapportino.
      </p>
      {voci === null && !esito && <Caricamento />}
      {voci && voci.length > 0 && (
        <div className="tabella-scorrevole">
          <table className="tabella tabella--compatta">
            <thead>
              <tr>
                {esporta && (
                  <th className="colonna-spunta">
                    <input
                      type="checkbox"
                      aria-label="Spunta tutti gli extra"
                      checked={tutteScelte}
                      onChange={() => setScelte(tutteScelte ? new Set() : new Set(voci.map((v) => v.id)))}
                    />
                  </th>
                )}
                <th>Data</th>
                <th>Descrizione</th>
                <th className="numero">Importo</th>
                <th>
                  <span className="nascosto">Azioni</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {voci.map((v) => (
                <tr key={v.id}>
                  {esporta && (
                    <td className="colonna-spunta">
                      <input
                        type="checkbox"
                        aria-label={`Spunta l'extra ${v.descrizione}`}
                        checked={scelte.has(v.id)}
                        onChange={() => scegli(v.id)}
                      />
                    </td>
                  )}
                  <td className="non-a-capo">{formattaData(v.data)}</td>
                  <td>
                    {v.descrizione}
                    {v.rapportino_id && (
                      <span className="sotto">
                        <Link to={`/rapportini/${v.rapportino_id}`}>Dal rapportino</Link>
                        {v.ore !== null && ` · ${testoOre(v.ore)} ore${v.operai && v.operai > 1 ? ` per ${v.operai} operai` : ''}`}
                        {v.quantita !== null && ` · ${testoOre(v.quantita)} ${v.unita_misura ?? ''}`}
                      </span>
                    )}
                  </td>
                  <td className="numero non-a-capo">{formattaEuro(v.importo)}</td>
                  <td>
                    {!v.rapportino_id && (
                      <button type="button" className="collegamento" onClick={() => void elimina(v)}>
                        Elimina
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={esporta ? 3 : 2} className="forte">
                  Totale extra
                </td>
                <td className="numero non-a-capo forte">{formattaEuro(totale)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {voci && voci.length === 0 && <p className="testo-tenue">Nessun extra.</p>}
      {esporta && voci && voci.length > 0 && (
        <EsportaExtra lavoro={lavoro} voci={voci} scelte={scelte} onScelte={setScelte} onChiudi={() => setEsporta(false)} />
      )}
      <form className="riga-aggiunta" onSubmit={(e) => void aggiungi(e)} noValidate>
        <label className="campo">
          <span>Data</span>
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        <label className="campo">
          <span>Descrizione</span>
          <input value={descrizione} onChange={(e) => setDescrizione(e.target.value)} placeholder="Radiatori primo piano, 5 pezzi" />
        </label>
        <label className="campo">
          <span>Importo, IVA esclusa</span>
          <input inputMode="decimal" value={importo} onChange={(e) => setImporto(e.target.value)} placeholder="400,00" />
        </label>
        <button type="submit" className="pulsante pulsante--secondario" disabled={inCorso}>
          Aggiungi
        </button>
      </form>
      <Messaggio esito={esito} />
    </section>
  )
}

// ---------------------------------------------------------------------------
// Fatture registrate per il lavoro
// ---------------------------------------------------------------------------

function FattureLavoro({ lavoro }: { lavoro: Lavoro }) {
  const [righe, setRighe] = useState<(Fattura & { parte: number })[] | null>(null)
  const [errore, setErrore] = useState('')

  useEffect(() => {
    let attivo = true
    fattureDelLavoro(lavoro.id).then(
      (f) => attivo && setRighe(f),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [lavoro.id])

  const nonAccettato = lavoro.stato === 'sopralluogo' || lavoro.stato === 'preventivo'

  return (
    <section className="scheda">
      <div className="scheda__testa">
        <h2>Fatture</h2>
        {!nonAccettato && (
          <Link to={linkNuovaFattura(lavoro.cliente_id, [lavoro.id])} className="pulsante pulsante--secondario">
            Registra fattura
          </Link>
        )}
      </div>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere le fatture: {errore}
        </p>
      )}
      {righe === null && !errore && <Caricamento />}
      {righe && righe.length === 0 && (
        <p className="testo-tenue">
          Nessuna fattura registrata per questo lavoro.{nonAccettato && ' Si registrano quando il lavoro è accettato.'}
        </p>
      )}
      {righe && righe.length > 0 && (
        <table className="tabella">
          <thead>
            <tr>
              <th>Fattura</th>
              <th className="numero">Per questo lavoro</th>
              <th>Incasso</th>
            </tr>
          </thead>
          <tbody>
            {righe.map((f) => (
              <tr key={f.id}>
                <td>
                  <Link to={`/da-fatturare/fatture/${f.id}`}>{f.numero}</Link> del {formattaData(f.data)}
                  <span className="sotto">
                    {etichettaTipoFattura(f.tipo)}
                    {f.parte !== f.imponibile && `, la fattura è di ${formattaEuro(f.imponibile)} in tutto`}
                  </span>
                </td>
                <td className="numero non-a-capo">{formattaEuro(f.parte)}</td>
                <td>{testoIncasso(f, formattaData)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Certificazioni e pratiche: specchietto di cosa c'è e cosa manca per rilasciarle
// ---------------------------------------------------------------------------

function Certificazioni({ lavoroId }: { lavoroId: string }) {
  const [righe, setRighe] = useState<Riga<'certificazioni'>[] | null>(null)
  const [tipo, setTipo] = useState('')
  const [esito, setEsito] = useState<Esito>(null)

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('certificazioni').select('*').eq('lavoro_id', lavoroId).order('creato_il')
    if (error) setEsito({ tipo: 'errore', testo: `Impossibile leggere certificazioni e pratiche: ${error.message}` })
    else setRighe(data)
  }, [lavoroId])

  useEffect(() => {
    void carica()
  }, [carica])

  async function aggiungi() {
    if (!tipo) return
    const { error } = await supabase.from('certificazioni').insert({ lavoro_id: lavoroId, tipo })
    if (error) return setEsito({ tipo: 'errore', testo: `Non aggiunta: ${error.message}` })
    setTipo('')
    setEsito(null)
    await carica()
  }

  async function aggiorna(
    id: string,
    modifiche: Partial<Pick<Riga<'certificazioni'>, 'stato' | 'data' | 'variante' | 'requisiti' | 'file_url'>>,
  ) {
    const { error } = await supabase.from('certificazioni').update(modifiche).eq('id', id)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non salvata: ${error.message}` })
    setEsito(null)
    await carica()
  }

  function spunta(r: Riga<'certificazioni'>, chiave: string, valore: boolean) {
    const attuali = r.requisiti && typeof r.requisiti === 'object' && !Array.isArray(r.requisiti) ? r.requisiti : {}
    const nuovi: Record<string, boolean> = {}
    for (const [k, v] of Object.entries(attuali)) if (v === true) nuovi[k] = true
    if (valore) nuovi[chiave] = true
    else delete nuovi[chiave]
    void aggiorna(r.id, { requisiti: nuovi })
  }

  async function elimina(r: Riga<'certificazioni'>) {
    if (!window.confirm(`Togliere "${titoloPratica(r.tipo, r.variante)}" da questo lavoro?`)) return
    const { error } = await supabase.from('certificazioni').delete().eq('id', r.id)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    await carica()
  }

  return (
    <section className="scheda">
      <h2>Certificazioni e pratiche</h2>
      <p className="testo-tenue">
        Per ogni voce: cosa c'è già e cosa manca per poterla rilasciare. Si spunta solo se l'informazione c'è, il valore resta nei
        documenti.
      </p>
      {righe === null && !esito && <Caricamento />}
      {righe && righe.length === 0 && <p className="testo-tenue">Nessuna certificazione o pratica segnata.</p>}
      {righe && righe.length > 0 && (
        <ul className="elenco-pratiche">
          {righe.map((r) => {
            const situazione = situazionePratica(r)
            const varianti = VARIANTI[r.tipo]
            const requisiti = requisitiPratica(r.tipo, r.variante)
            return (
              <li key={r.id}>
                <div className="elenco-righe__testa">
                  <span>
                    <span className="forte">{titoloPratica(r.tipo, r.variante)}</span>{' '}
                    <span className={situazione.classe}>{situazione.testo}</span>
                  </span>
                  <button type="button" className="collegamento" onClick={() => void elimina(r)}>
                    Togli
                  </button>
                </div>
                {situazione.mancanti.length > 0 && <p className="sotto sotto--avviso">Manca: {situazione.mancanti.join(', ')}.</p>}
                {requisiti.length > 0 && (
                  <fieldset className="spunte-requisiti">
                    <legend className="nascosto">Cosa c'è per rilasciarla</legend>
                    {requisiti.map((q) => (
                      <label key={q.chiave} className="spunta">
                        <input
                          type="checkbox"
                          checked={requisitoSpuntato(r.requisiti, q.chiave)}
                          onChange={(e) => spunta(r, q.chiave, e.target.checked)}
                        />
                        {q.etichetta}
                      </label>
                    ))}
                  </fieldset>
                )}
                <div className="elenco-righe__campi">
                  {varianti && (
                    <label className="campo">
                      <span>{varianti.etichetta}</span>
                      <select value={r.variante ?? ''} onChange={(e) => void aggiorna(r.id, { variante: e.target.value || null })}>
                        <option value="">Da scegliere</option>
                        {varianti.valori.map((v) => (
                          <option key={v.valore} value={v.valore}>
                            {v.etichetta}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="campo">
                    <span>Stato</span>
                    <select value={r.stato} onChange={(e) => void aggiorna(r.id, { stato: e.target.value })}>
                      {statiPratica(r.tipo).map((s) => (
                        <option key={s.valore} value={s.valore}>
                          {s.etichetta}
                        </option>
                      ))}
                      {!statiPratica(r.tipo).some((s) => s.valore === r.stato) && <option value={r.stato}>{r.stato}</option>}
                    </select>
                  </label>
                  <label className="campo">
                    <span>Data</span>
                    <input
                      type="date"
                      defaultValue={r.data ?? ''}
                      onBlur={(e) => e.target.value !== (r.data ?? '') && void aggiorna(r.id, { data: e.target.value || null })}
                    />
                  </label>
                  <label className="campo campo--largo">
                    <span>Link al file</span>
                    <input
                      type="url"
                      defaultValue={r.file_url ?? ''}
                      placeholder="https://drive.google.com/..."
                      onBlur={(e) => {
                        const link = e.target.value.trim()
                        if (link === (r.file_url ?? '')) return
                        if (link && !linkValido(link)) {
                          setEsito({ tipo: 'errore', testo: 'Incolla il link completo del file su Drive, che inizia con https://.' })
                          return
                        }
                        void aggiorna(r.id, { file_url: link || null })
                      }}
                    />
                  </label>
                </div>
                {r.file_url && (
                  <p className="sotto">
                    <a href={r.file_url} target="_blank" rel="noopener noreferrer">
                      Apri il file
                    </a>
                  </p>
                )}
                {r.note && <p className="sotto">{r.note}</p>}
                {r.tipo === 'libretto_impianto' && !r.note && (
                  <small className="campo__aiuto">Se il cliente non ha più il libretto va rifatto, a pagamento: aggiungilo agli extra.</small>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <div className="riga-aggiunta riga-aggiunta--due">
        <label className="campo">
          <span>Aggiungi</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Scegli</option>
            {CERTIFICAZIONI.map((c) => (
              <option key={c.valore} value={c.valore}>
                {c.etichetta}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="pulsante pulsante--secondario" disabled={!tipo} onClick={() => void aggiungi()}>
          Aggiungi
        </button>
      </div>
      <Messaggio esito={esito} />
    </section>
  )
}

// ---------------------------------------------------------------------------
// Link e cartelle su Drive
// ---------------------------------------------------------------------------

function LinkDrive({ lavoroId }: { lavoroId: string }) {
  const [righe, setRighe] = useState<Riga<'documenti_lavoro'>[] | null>(null)
  const [tipo, setTipo] = useState('cartella')
  const [titolo, setTitolo] = useState('')
  const [url, setUrl] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('documenti_lavoro').select('*').eq('lavoro_id', lavoroId).order('creato_il')
    if (error) setEsito({ tipo: 'errore', testo: `Impossibile leggere i link: ${error.message}` })
    else setRighe(data)
  }, [lavoroId])

  useEffect(() => {
    void carica()
  }, [carica])

  async function aggiungi(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const link = url.trim()
    const nome = titolo.replace(/\s+/g, ' ').trim()
    if (!nome) return setEsito({ tipo: 'errore', testo: 'Dai un titolo al link, per esempio "Foto del cantiere".' })
    if (!linkValido(link)) return setEsito({ tipo: 'errore', testo: "Incolla il link completo da Drive, che inizia con https://." })
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('documenti_lavoro').insert({ lavoro_id: lavoroId, tipo, titolo: nome, url: link })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Link non salvato: ${error.message}` })
    setTitolo('')
    setUrl('')
    await carica()
  }

  async function elimina(r: Riga<'documenti_lavoro'>) {
    if (!window.confirm(`Togliere il link "${r.titolo}"? Su Drive non si cancella niente.`)) return
    const { error } = await supabase.from('documenti_lavoro').delete().eq('id', r.id)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    await carica()
  }

  return (
    <section className="scheda">
      <h2>Link e cartelle Drive</h2>
      <p className="testo-tenue">Cartelle e file del lavoro su Google Drive, ognuno con il suo titolo.</p>
      {righe === null && !esito && <Caricamento />}
      {righe && righe.length === 0 && <p className="testo-tenue">Nessun link.</p>}
      {righe && righe.length > 0 && (
        <ul className="elenco-righe">
          {righe.map((r) => (
            <li key={r.id} className="elenco-righe__testa">
              <span>
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="forte">
                  {r.titolo}
                </a>
                <span className="sotto">{etichettaDocumento(r.tipo)}</span>
              </span>
              <button type="button" className="collegamento" onClick={() => void elimina(r)}>
                Togli
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="riga-aggiunta riga-aggiunta--colonna" onSubmit={(e) => void aggiungi(e)} noValidate>
        <label className="campo">
          <span>Titolo</span>
          <input value={titolo} onChange={(e) => setTitolo(e.target.value)} placeholder="Foto del cantiere" />
        </label>
        <label className="campo">
          <span>Link</span>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/..." />
        </label>
        <label className="campo">
          <span>Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {TIPI_DOCUMENTO.map((t) => (
              <option key={t.valore} value={t.valore}>
                {t.etichetta}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="pulsante pulsante--secondario" disabled={inCorso || !url.trim()}>
          Aggiungi il link
        </button>
      </form>
      <Messaggio esito={esito} />
    </section>
  )
}

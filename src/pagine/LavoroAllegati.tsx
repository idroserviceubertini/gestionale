import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData, formattaEuro } from '../lib/formato'
import {
  CERTIFICAZIONI,
  etichettaCertificazione,
  etichettaDocumento,
  leggiImporto,
  linkValido,
  STATI_CERTIFICAZIONE,
  TIPI_DOCUMENTO,
  type Lavoro,
} from '../lib/lavori'
import { supabase, type Riga } from '../lib/supabase'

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

/** Sezioni sotto la scheda di un lavoro già salvato: extra, certificazioni, documenti. */
export function LavoroAllegati({ lavoro }: { lavoro: Lavoro }) {
  return (
    <>
      <VociExtra lavoro={lavoro} />
      <div className="griglia griglia--due">
        <Certificazioni lavoroId={lavoro.id} />
        <Documenti lavoroId={lavoro.id} />
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------
// Extra
// ---------------------------------------------------------------------------

function VociExtra({ lavoro }: { lavoro: Lavoro }) {
  const [voci, setVoci] = useState<Riga<'voci_extra'>[] | null>(null)
  const [data, setData] = useState(oggi())
  const [descrizione, setDescrizione] = useState('')
  const [importo, setImporto] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  const carica = useCallback(async () => {
    const { data: righe, error } = await supabase
      .from('voci_extra')
      .select('*')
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
  }

  async function elimina(voce: Riga<'voci_extra'>) {
    if (!window.confirm(`Eliminare l'extra "${voce.descrizione}" di ${formattaEuro(voce.importo)}?`)) return
    const { error } = await supabase.from('voci_extra').delete().eq('id', voce.id)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    setEsito(null)
    await carica()
  }

  const totale = (voci ?? []).reduce((somma, v) => somma + v.importo, 0)
  const aPreventivo = lavoro.modalita === 'a_corpo'

  return (
    <section className="scheda">
      <h2>Extra</h2>
      <p className="testo-tenue">
        {aPreventivo
          ? 'Lavori e materiali fuori dal preventivo: si fatturano in più rispetto al preventivo.'
          : 'Importi a parte, oltre a ore e materiali dei rapportini.'}{' '}
        Dalla fase 2 arrivano anche dai rapportini.
      </p>
      {voci === null && !esito && <Caricamento />}
      {voci && voci.length > 0 && (
        <div className="tabella-scorrevole">
          <table className="tabella tabella--compatta">
            <thead>
              <tr>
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
                  <td className="non-a-capo">{formattaData(v.data)}</td>
                  <td>
                    {v.descrizione}
                    {v.rapportino_id && <span className="sotto">Dal rapportino</span>}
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
                <td colSpan={2} className="forte">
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
// Certificazioni
// ---------------------------------------------------------------------------

function Certificazioni({ lavoroId }: { lavoroId: string }) {
  const [righe, setRighe] = useState<Riga<'certificazioni'>[] | null>(null)
  const [tipo, setTipo] = useState('')
  const [esito, setEsito] = useState<Esito>(null)

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('certificazioni').select('*').eq('lavoro_id', lavoroId).order('creato_il')
    if (error) setEsito({ tipo: 'errore', testo: `Impossibile leggere le certificazioni: ${error.message}` })
    else setRighe(data)
  }, [lavoroId])

  useEffect(() => {
    void carica()
  }, [carica])

  async function aggiungi() {
    if (!tipo) return
    const { error } = await supabase.from('certificazioni').insert({ lavoro_id: lavoroId, tipo })
    if (error) return setEsito({ tipo: 'errore', testo: `Certificazione non aggiunta: ${error.message}` })
    setTipo('')
    setEsito(null)
    await carica()
  }

  async function aggiorna(id: string, modifiche: Partial<Pick<Riga<'certificazioni'>, 'stato' | 'data' | 'note'>>) {
    const { error } = await supabase.from('certificazioni').update(modifiche).eq('id', id)
    if (error) return setEsito({ tipo: 'errore', testo: `Modifica non salvata: ${error.message}` })
    setEsito(null)
    await carica()
  }

  async function elimina(r: Riga<'certificazioni'>) {
    if (!window.confirm(`Togliere "${etichettaCertificazione(r.tipo)}" da questo lavoro?`)) return
    const { error } = await supabase.from('certificazioni').delete().eq('id', r.id)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    await carica()
  }

  const presenti = new Set((righe ?? []).map((r) => r.tipo))

  return (
    <section className="scheda">
      <h2>Certificazioni</h2>
      {righe === null && !esito && <Caricamento />}
      {righe && righe.length === 0 && <p className="testo-tenue">Nessuna certificazione segnata.</p>}
      {righe && righe.length > 0 && (
        <ul className="elenco-righe">
          {righe.map((r) => (
            <li key={r.id}>
              <div className="elenco-righe__testa">
                <span className="forte">{etichettaCertificazione(r.tipo)}</span>
                <button type="button" className="collegamento" onClick={() => void elimina(r)}>
                  Togli
                </button>
              </div>
              <div className="elenco-righe__campi">
                <label className="campo">
                  <span>Stato</span>
                  <select value={r.stato} onChange={(e) => void aggiorna(r.id, { stato: e.target.value })}>
                    {STATI_CERTIFICAZIONE.map((s) => (
                      <option key={s.valore} value={s.valore}>
                        {s.etichetta}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo">
                  <span>Data</span>
                  <input type="date" defaultValue={r.data ?? ''} onBlur={(e) => e.target.value !== (r.data ?? '') && void aggiorna(r.id, { data: e.target.value || null })} />
                </label>
              </div>
              {r.note && <p className="sotto">{r.note}</p>}
              {r.tipo === 'libretto_impianto' && !r.note && (
                <small className="campo__aiuto">Se il libretto va rifatto è a pagamento: aggiungilo agli extra.</small>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="riga-aggiunta riga-aggiunta--due">
        <label className="campo">
          <span>Aggiungi certificazione</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Scegli</option>
            {CERTIFICAZIONI.map((c) => (
              <option key={c.valore} value={c.valore}>
                {c.etichetta}
                {presenti.has(c.valore) ? ' (già segnata)' : ''}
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
// Documenti su Drive
// ---------------------------------------------------------------------------

function Documenti({ lavoroId }: { lavoroId: string }) {
  const [righe, setRighe] = useState<Riga<'documenti_lavoro'>[] | null>(null)
  const [tipo, setTipo] = useState('preventivo')
  const [titolo, setTitolo] = useState('')
  const [url, setUrl] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  const carica = useCallback(async () => {
    const { data, error } = await supabase.from('documenti_lavoro').select('*').eq('lavoro_id', lavoroId).order('creato_il')
    if (error) setEsito({ tipo: 'errore', testo: `Impossibile leggere i documenti: ${error.message}` })
    else setRighe(data)
  }, [lavoroId])

  useEffect(() => {
    void carica()
  }, [carica])

  async function aggiungi(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const link = url.trim()
    if (!linkValido(link)) return setEsito({ tipo: 'errore', testo: "Incolla il link completo del file su Drive, che inizia con https://." })
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('documenti_lavoro').insert({
      lavoro_id: lavoroId,
      tipo,
      titolo: titolo.replace(/\s+/g, ' ').trim() || etichettaDocumento(tipo),
      url: link,
    })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Documento non salvato: ${error.message}` })
    setTitolo('')
    setUrl('')
    await carica()
  }

  async function elimina(r: Riga<'documenti_lavoro'>) {
    if (!window.confirm(`Togliere il link "${r.titolo}"? Il file su Drive resta dov'è.`)) return
    const { error } = await supabase.from('documenti_lavoro').delete().eq('id', r.id)
    if (error) return setEsito({ tipo: 'errore', testo: `Eliminazione non riuscita: ${error.message}` })
    await carica()
  }

  return (
    <section className="scheda">
      <h2>Documenti</h2>
      <p className="testo-tenue">Link a preventivi, foto, schemi e libretti su Google Drive.</p>
      {righe === null && !esito && <Caricamento />}
      {righe && righe.length === 0 && <p className="testo-tenue">Nessun documento collegato.</p>}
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
          <span>Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {TIPI_DOCUMENTO.map((t) => (
              <option key={t.valore} value={t.valore}>
                {t.etichetta}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Titolo</span>
          <input value={titolo} onChange={(e) => setTitolo(e.target.value)} placeholder={etichettaDocumento(tipo)} />
        </label>
        <label className="campo">
          <span>Link su Drive</span>
          <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/..." />
        </label>
        <button type="submit" className="pulsante pulsante--secondario" disabled={inCorso || !url.trim()}>
          Aggiungi il documento
        </button>
      </form>
      <Messaggio esito={esito} />
    </section>
  )
}

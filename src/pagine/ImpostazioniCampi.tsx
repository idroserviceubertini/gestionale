import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  caricaCampi,
  chiaveDaEtichetta,
  etichettaTipoCampo,
  leggiOpzioni,
  TIPI_CAMPO,
  type CampoPersonalizzato,
  type Entita,
} from '../lib/campiPersonalizzati'
import { supabase } from '../lib/supabase'

type Esito = { tipo: 'ok' | 'errore'; testo: string } | null

const SCHEDE: { valore: Entita; etichetta: string }[] = [
  { valore: 'lavori', etichetta: 'Cantieri e interventi' },
  { valore: 'clienti', etichetta: 'Clienti' },
]

/** Gestione dei campi personalizzati di lavori e clienti, nella schermata Impostazioni. */
export function ImpostazioniCampi() {
  const [campi, setCampi] = useState<CampoPersonalizzato[] | null>(null)
  const [entita, setEntita] = useState<Entita>('lavori')
  const [etichetta, setEtichetta] = useState('')
  const [tipo, setTipo] = useState('testo')
  const [opzioni, setOpzioni] = useState('')
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  const carica = useCallback(async () => {
    try {
      setCampi(await caricaCampi())
    } catch (errore) {
      setEsito({ tipo: 'errore', testo: `Impossibile leggere i campi: ${(errore as Error).message}` })
    }
  }, [])

  useEffect(() => {
    void carica()
  }, [carica])

  async function aggiungi(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const nome = etichetta.replace(/\s+/g, ' ').trim()
    const scelte = leggiOpzioni(opzioni)
    if (!nome) return setEsito({ tipo: 'errore', testo: 'Scrivi il nome del campo.' })
    if (tipo === 'scelta' && scelte.length < 2) {
      return setEsito({ tipo: 'errore', testo: 'Per una scelta da elenco scrivi almeno due voci, separate da virgole.' })
    }
    const dellaScheda = (campi ?? []).filter((c) => c.entita === entita)
    if (dellaScheda.some((c) => c.etichetta.toLowerCase() === nome.toLowerCase())) {
      return setEsito({ tipo: 'errore', testo: `Nella scheda c'è già un campo "${nome}".` })
    }
    setInCorso(true)
    setEsito(null)
    const { error } = await supabase.from('campi_personalizzati').insert({
      entita,
      chiave: chiaveDaEtichetta(
        nome,
        dellaScheda.map((c) => c.chiave),
      ),
      etichetta: nome,
      tipo,
      opzioni: tipo === 'scelta' ? scelte : null,
      ordine: dellaScheda.reduce((massimo, c) => Math.max(massimo, c.ordine), 0) + 1,
    })
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Campo non creato: ${error.message}` })
    setEtichetta('')
    setOpzioni('')
    setEsito({ tipo: 'ok', testo: `Campo "${nome}" aggiunto alla scheda ${SCHEDE.find((s) => s.valore === entita)?.etichetta.toLowerCase()}.` })
    await carica()
  }

  return (
    <section className="scheda scheda--stretta" id="campi">
      <h2>Campi personalizzati</h2>
      <p>
        Informazioni in più che l'ufficio vuole sulle schede di lavori e clienti. Un campo non più utile si disattiva: sparisce
        dalle schede, ma i valori già scritti restano salvati.
      </p>
      {campi === null && !esito && <Caricamento />}
      {campi &&
        SCHEDE.map((scheda) => {
          const elenco = campi.filter((c) => c.entita === scheda.valore)
          return (
            <div key={scheda.valore} className="campi-scheda">
              <h3>{scheda.etichetta}</h3>
              {elenco.length === 0 ? (
                <p className="testo-tenue">Nessun campo.</p>
              ) : (
                <ul className="elenco-righe">
                  {elenco.map((c) => (
                    <RigaCampo key={c.id} campo={c} onSalvato={carica} onErrore={setEsito} />
                  ))}
                </ul>
              )}
            </div>
          )
        })}

      <form className="modulo" onSubmit={(e) => void aggiungi(e)} noValidate>
        <h3>Nuovo campo</h3>
        <div className="gruppo__campi">
          <label className="campo">
            <span>Scheda</span>
            <select value={entita} onChange={(e) => setEntita(e.target.value as Entita)}>
              {SCHEDE.map((s) => (
                <option key={s.valore} value={s.valore}>
                  {s.etichetta}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Nome del campo</span>
            <input value={etichetta} onChange={(e) => setEtichetta(e.target.value)} placeholder="Tipo di impianto" />
          </label>
          <label className="campo">
            <span>Tipo</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPI_CAMPO.map((t) => (
                <option key={t.valore} value={t.valore}>
                  {t.etichetta}
                </option>
              ))}
            </select>
          </label>
          {tipo === 'scelta' && (
            <label className="campo campo--largo">
              <span>Voci dell'elenco</span>
              <input value={opzioni} onChange={(e) => setOpzioni(e.target.value)} placeholder="Metano, GPL, Gasolio" />
              <small className="campo__aiuto">Separate da virgole.</small>
            </label>
          )}
        </div>
        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
            {esito.testo}
          </p>
        )}
        <div className="azioni">
          <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
            Aggiungi il campo
          </button>
        </div>
      </form>
    </section>
  )
}

function RigaCampo({
  campo,
  onSalvato,
  onErrore,
}: {
  campo: CampoPersonalizzato
  onSalvato: () => Promise<void>
  onErrore: (esito: Esito) => void
}) {
  const [etichetta, setEtichetta] = useState(campo.etichetta)
  const [opzioni, setOpzioni] = useState((campo.opzioni ?? []).join(', '))
  const [inCorso, setInCorso] = useState(false)
  const modificato = etichetta.trim() !== campo.etichetta || opzioni !== (campo.opzioni ?? []).join(', ')

  async function salva(modifiche: Partial<Pick<CampoPersonalizzato, 'etichetta' | 'opzioni' | 'attivo'>>) {
    if (modifiche.etichetta !== undefined && !modifiche.etichetta) return onErrore({ tipo: 'errore', testo: 'Il nome del campo non può essere vuoto.' })
    if (modifiche.opzioni && modifiche.opzioni.length < 2) {
      return onErrore({ tipo: 'errore', testo: 'Una scelta da elenco ha bisogno di almeno due voci.' })
    }
    setInCorso(true)
    const { error } = await supabase.from('campi_personalizzati').update(modifiche).eq('id', campo.id)
    setInCorso(false)
    if (error) return onErrore({ tipo: 'errore', testo: `Modifica non salvata: ${error.message}` })
    onErrore({ tipo: 'ok', testo: `Campo "${modifiche.etichetta ?? campo.etichetta}" aggiornato.` })
    await onSalvato()
  }

  return (
    <li className={campo.attivo ? undefined : 'campo-disattivato'}>
      <div className="elenco-righe__campi">
        <label className="campo">
          <span>Nome</span>
          <input value={etichetta} onChange={(e) => setEtichetta(e.target.value)} />
          <small className="campo__aiuto">{etichettaTipoCampo(campo.tipo)}</small>
        </label>
        {campo.tipo === 'scelta' && (
          <label className="campo">
            <span>Voci</span>
            <input value={opzioni} onChange={(e) => setOpzioni(e.target.value)} />
          </label>
        )}
      </div>
      <div className="elenco-righe__testa">
        <label className="spunta">
          <input type="checkbox" checked={campo.attivo} disabled={inCorso} onChange={(e) => void salva({ attivo: e.target.checked })} />
          Attivo
        </label>
        {modificato && (
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={inCorso}
            onClick={() =>
              void salva({
                etichetta: etichetta.replace(/\s+/g, ' ').trim(),
                ...(campo.tipo === 'scelta' ? { opzioni: leggiOpzioni(opzioni) } : {}),
              })
            }
          >
            Salva
          </button>
        )}
      </div>
    </li>
  )
}

import { useEffect, useState, type FormEvent } from 'react'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { Campo } from '../componenti/Modulo'
import { SchedeScadenze } from '../componenti/SchedeScadenze'
import { Caricamento } from '../componenti/SchermataSemplice'
import { AMBITI, caricaTipi, etichettaAmbito, etichettaRicorrenza, etichettaValidita, RICORRENZE, tipiPerAmbito, type TipoScadenza } from '../lib/scadenze'
import { supabase } from '../lib/supabase'
import { dimenticaTipi } from '../lib/useTipiScadenza'

interface Modulo {
  codice: string | null
  nome: string
  ambito: string
  ricorrenza_mesi: string
  giorni_preavviso: string
  note: string
  attivo: boolean
}

const VUOTO: Modulo = { codice: null, nome: '', ambito: 'azienda', ricorrenza_mesi: '', giorni_preavviso: '', note: '', attivo: true }

function daTipo(t: TipoScadenza): Modulo {
  return {
    codice: t.codice,
    nome: t.nome,
    ambito: t.ambito,
    ricorrenza_mesi: t.ricorrenza_mesi ? String(t.ricorrenza_mesi) : '',
    giorni_preavviso: t.giorni_preavviso === null ? '' : String(t.giorni_preavviso),
    note: t.note ?? '',
    attivo: t.attivo,
  }
}

/** I tipi di scadenza, divisi per ambito: l'ufficio li aggiunge, li rinomina, ne cambia ripetizione e preavviso. */
export function TipiScadenza() {
  const [tipi, setTipi] = useState<TipoScadenza[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [letture, setLetture] = useState(0)
  const [modulo, setModulo] = useState<Modulo | null>(null)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)

  useEffect(() => {
    caricaTipi().then(setTipi, (e: Error) => setErrore(e.message))
  }, [letture])

  function apri(m: Modulo) {
    setModulo(m)
    setEsito(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => (m ? { ...m, [campo]: valore } : m))
    setEsito(null)
  }

  const personale = modulo?.ambito === 'personale'
  const preavviso = modulo?.giorni_preavviso.trim() ?? ''
  const erroreNome = modulo && !modulo.nome.trim() ? 'Scrivi il nome del tipo.' : undefined
  const errorePreavviso = preavviso && !/^\d{1,3}$/.test(preavviso) ? 'Scrivi un numero di giorni, da 0 a 999.' : undefined

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!modulo) return
    if (erroreNome || errorePreavviso) return setEsito({ tipo: 'errore', testo: erroreNome ?? errorePreavviso ?? '' })
    const dati = {
      nome: modulo.nome.trim(),
      ambito: modulo.ambito,
      ricorrenza_mesi: modulo.ricorrenza_mesi ? Number(modulo.ricorrenza_mesi) : null,
      giorni_preavviso: preavviso ? Number(preavviso) : null,
      note: modulo.note.trim() || null,
      attivo: modulo.attivo,
    }
    setInCorso(true)
    const ordine = Math.max(0, ...(tipi ?? []).filter((t) => t.ambito === modulo.ambito && t.codice !== 'altro').map((t) => t.ordine)) + 10
    const { error } = modulo.codice
      ? await supabase.from('tipi_scadenza').update(dati).eq('codice', modulo.codice)
      : await supabase.from('tipi_scadenza').insert({ ...dati, ordine })
    setInCorso(false)
    if (error) {
      const doppio = error.code === '23505'
      return setEsito({ tipo: 'errore', testo: doppio ? `C'è già un tipo "${dati.nome}" in ${etichettaAmbito(dati.ambito)}.` : `Salvataggio non riuscito: ${error.message}` })
    }
    dimenticaTipi()
    setModulo(null)
    setEsito({ tipo: 'ok', testo: modulo.codice ? 'Tipo salvato.' : `Tipo "${dati.nome}" aggiunto.` })
    setLetture((n) => n + 1)
  }

  async function elimina() {
    if (!modulo?.codice) return
    setInCorso(true)
    const { error } = await supabase.from('tipi_scadenza').delete().eq('codice', modulo.codice)
    setInCorso(false)
    if (error) {
      const usato = error.code === '23503'
      return setEsito({
        tipo: 'errore',
        testo: usato ? 'Questo tipo è già usato da qualche scadenza: non si elimina. Togli la spunta Attivo per non proporlo più.' : `Eliminazione non riuscita: ${error.message}`,
      })
    }
    dimenticaTipi()
    setModulo(null)
    setEsito({ tipo: 'ok', testo: 'Tipo eliminato.' })
    setLetture((n) => n + 1)
  }

  return (
    <>
      <IntestazionePagina titolo="Scadenze" guida="uso/09-scadenze">
        <button type="button" className="pulsante pulsante--primario" onClick={() => apri({ ...VUOTO })}>
          Nuovo tipo
        </button>
      </IntestazionePagina>

      <SchedeScadenze />

      {modulo && (
        <form className="scheda modulo-cliente" onSubmit={(e) => void salva(e)} noValidate>
          <h2>{modulo.codice ? `Tipo: ${modulo.nome}` : 'Nuovo tipo'}</h2>
          <div className="gruppo__campi">
            <Campo etichetta="Nome" obbligatorio="obbligatorio" valore={modulo.nome} onChange={(v) => cambia('nome', v)} errore={erroreNome} />
            <label className="campo">
              <span>Di chi</span>
              <select value={modulo.ambito} onChange={(e) => cambia('ambito', e.target.value)} disabled={Boolean(modulo.codice)}>
                {AMBITI.map((a) => (
                  <option key={a.valore} value={a.valore}>
                    {a.etichetta}
                  </option>
                ))}
              </select>
              {modulo.codice && <small className="campo__aiuto">Non si cambia per un tipo già creato.</small>}
            </label>
            <label className="campo">
              <span>{personale ? 'Validità' : 'Si ripete'}</span>
              <select value={modulo.ricorrenza_mesi} onChange={(e) => cambia('ricorrenza_mesi', e.target.value)}>
                <option value="">{personale ? 'Non scade' : 'Una volta, o lo decidi ogni volta'}</option>
                {RICORRENZE.map((m) => (
                  <option key={m} value={m}>
                    {personale ? etichettaValidita(m) : etichettaRicorrenza(m)}
                  </option>
                ))}
              </select>
              <small className="campo__aiuto">
                {personale
                  ? 'Dalla data del corso o del documento l\'app propone la scadenza.'
                  : 'Si propone nelle scadenze nuove di questo tipo; nella singola scadenza si può cambiare.'}
              </small>
            </label>
            <Campo
              etichetta="Giorni di preavviso"
              inputMode="numeric"
              valore={modulo.giorni_preavviso}
              onChange={(v) => cambia('giorni_preavviso', v)}
              segnaposto="Come nelle Impostazioni"
              errore={errorePreavviso}
            />
            <Campo etichetta="Note" largo valore={modulo.note} onChange={(v) => cambia('note', v)} aiuto="Si leggono nella scheda quando si sceglie il tipo." />
            <label className="spunta">
              <input type="checkbox" checked={modulo.attivo} onChange={(e) => cambia('attivo', e.target.checked)} />
              Attivo: si propone nelle scadenze nuove
            </label>
          </div>
          {esito?.tipo === 'errore' && (
            <p className="messaggio messaggio--errore" role="alert">
              {esito.testo}
            </p>
          )}
          <div className="modulo-cliente__azioni">
            <button type="submit" className="pulsante pulsante--primario" disabled={inCorso}>
              {inCorso ? 'Salvataggio in corso' : modulo.codice ? 'Salva il tipo' : 'Aggiungi il tipo'}
            </button>
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(null)} disabled={inCorso}>
              Annulla
            </button>
            {modulo.codice && (
              <button type="button" className="pulsante pulsante--secondario" onClick={() => void elimina()} disabled={inCorso}>
                Elimina il tipo
              </button>
            )}
          </div>
        </form>
      )}

      <section className="scheda">
        <p className="testo-tenue">
          I tipi si scelgono quando si crea una scadenza (azienda, mezzi, clienti, attrezzature) o un corso, patentino o visita di una
          persona. Ripetizione e preavviso sono quelli proposti; per il personale la ripetizione è la validità. Un tipo già usato non
          si elimina: si disattiva.
        </p>
        {esito?.tipo === 'ok' && (
          <p className="messaggio messaggio--ok" role="status">
            {esito.testo}
          </p>
        )}
        {errore && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere i tipi: {errore}
          </p>
        )}
        {!tipi && !errore && <Caricamento />}
        {tipi &&
          tipiPerAmbito(tipi).map((g) => (
            <div key={g.valore}>
              <h2>{g.etichetta}</h2>
              <div className="tabella-scorrevole">
                <table className="tabella tabella--elenco">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>{g.valore === 'personale' ? 'Validità' : 'Si ripete'}</th>
                      <th className="numero">Preavviso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.tipi.map((t) => (
                      <tr key={t.codice} className={t.attivo ? undefined : 'riga--archiviata'} onClick={() => apri(daTipo(t))}>
                        <td>
                          <button type="button" className="collegamento-riga pulsante-testo" onClick={(e) => (e.stopPropagation(), apri(daTipo(t)))}>
                            {t.nome}
                          </button>
                          {!t.attivo && <span className="etichetta etichetta--spazio">Non attivo</span>}
                          {t.note && <span className="sotto">{t.note}</span>}
                        </td>
                        <td>{g.valore === 'personale' ? etichettaValidita(t.ricorrenza_mesi) : t.ricorrenza_mesi ? etichettaRicorrenza(t.ricorrenza_mesi) : <span className="testo-tenue">Da scegliere</span>}</td>
                        <td className="numero">{t.giorni_preavviso === null ? <span className="testo-tenue">Impostazioni</span> : `${t.giorni_preavviso} gg`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
      </section>
    </>
  )
}

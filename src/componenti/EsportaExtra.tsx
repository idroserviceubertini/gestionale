import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  dettaglioVoce,
  linkGmail,
  LUNGHEZZA_MASSIMA_LINK,
  oggettoMail,
  OPZIONI_INIZIALI,
  preventivoDaMostrare,
  riferimentoRapportino,
  testoMail,
  totaleVoci,
  type DatiRiepilogo,
  type OpzioniEsportazione,
  type VoceDaEsportare,
} from '../lib/esportaExtra'
import { formattaData, formattaEuro } from '../lib/formato'
import { formattaCodice, type Lavoro } from '../lib/lavori'
import { supabase } from '../lib/supabase'

/** Foglio A4 con margini normali: messo solo durante la stampa, per non toccare quella delle etichette. */
const FORMATO_PAGINA = '@page { size: A4; margin: 15mm; }'

type Esito = { tipo: 'ok' | 'errore' | 'avviso'; testo: string } | null
type Provenienza = 'tutti' | 'rapportini' | 'mano'
type Cliente = { denominazione: string; referente: string | null; email: string | null }

const SCELTE: { chiave: keyof OpzioniEsportazione; etichetta: string }[] = [
  { chiave: 'data', etichetta: 'Data di ogni extra' },
  { chiave: 'dettaglio', etichetta: 'Quantità, ore e operai' },
  { chiave: 'prezzi', etichetta: 'Prezzi unitari e tariffe orarie' },
  { chiave: 'rapportino', etichetta: 'Rapportino di riferimento' },
]

function luogoLavoro(l: Lavoro): string {
  const comune = [l.comune, l.provincia ? `(${l.provincia})` : ''].filter(Boolean).join(' ')
  return [l.indirizzo, comune].filter(Boolean).join(', ')
}

/** Voci che corrispondono a periodo e provenienza: servono a spuntare in un colpo quelle da mandare. */
function vociFiltrate(voci: VoceDaEsportare[], dal: string, al: string, provenienza: Provenienza): Set<string> {
  return new Set(
    voci
      .filter((v) => (!dal || v.data >= dal) && (!al || v.data <= al))
      .filter((v) => provenienza === 'tutti' || (provenienza === 'rapportini') === (v.rapportino !== null))
      .map((v) => v.id),
  )
}

/**
 * Pannello sotto la tabella degli extra: si scelgono righe e informazioni, poi si apre Gmail con la mail per il cliente
 * già scritta, si copia il testo o si stampa il riepilogo (anche come PDF).
 */
export function EsportaExtra({
  lavoro,
  voci,
  scelte,
  onScelte,
  onChiudi,
}: {
  lavoro: Lavoro
  voci: VoceDaEsportare[]
  scelte: Set<string>
  onScelte: (scelte: Set<string>) => void
  onChiudi: () => void
}) {
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [opzioni, setOpzioni] = useState<OpzioniEsportazione>(OPZIONI_INIZIALI)
  const [dal, setDal] = useState('')
  const [al, setAl] = useState('')
  const [provenienza, setProvenienza] = useState<Provenienza>('tutti')
  const [stampa, setStampa] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)

  useEffect(() => {
    let attivo = true
    supabase
      .from('clienti')
      .select('denominazione, referente, email')
      .eq('id', lavoro.cliente_id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!attivo) return
        if (error) setEsito({ tipo: 'errore', testo: `Impossibile leggere il cliente: ${error.message}` })
        else setCliente(data)
      })
    return () => {
      attivo = false
    }
  }, [lavoro.cliente_id])

  // Stampa: nasconde l'app, apre la stampa del browser (da lì anche "Salva come PDF") e rimette tutto a posto dopo.
  useEffect(() => {
    if (!stampa) return
    document.body.classList.add('stampa-extra')
    const fine = () => setStampa(false)
    window.addEventListener('afterprint', fine)
    const attesa = window.setTimeout(() => window.print(), 100)
    return () => {
      window.clearTimeout(attesa)
      window.removeEventListener('afterprint', fine)
      document.body.classList.remove('stampa-extra')
    }
  }, [stampa])

  function filtra(nuovoDal: string, nuovoAl: string, nuovaProvenienza: Provenienza) {
    setDal(nuovoDal)
    setAl(nuovoAl)
    setProvenienza(nuovaProvenienza)
    onScelte(vociFiltrate(voci, nuovoDal, nuovoAl, nuovaProvenienza))
  }

  const vociScelte = voci.filter((v) => scelte.has(v.id))
  const email = cliente?.email?.trim() || null
  const dati: DatiRiepilogo = {
    tipo: lavoro.tipo,
    codice: lavoro.codice ?? formattaCodice(lavoro.anno, lavoro.progressivo),
    titolo: lavoro.titolo,
    luogo: luogoLavoro(lavoro),
    aPreventivo: lavoro.modalita === 'a_corpo',
    preventivo: lavoro.importo_preventivo,
    saluto: cliente?.referente?.trim() || cliente?.denominazione || 'cliente',
    cliente: cliente?.denominazione ?? '',
    voci: vociScelte,
    opzioni,
  }
  const testo = testoMail(dati)
  const nessuna = vociScelte.length === 0

  async function copia(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(testo)
      return true
    } catch {
      return false
    }
  }

  async function apriGmail() {
    const oggetto = oggettoMail(dati)
    const completo = linkGmail(email, oggetto, testo)
    if (completo.length <= LUNGHEZZA_MASSIMA_LINK) {
      window.open(completo, '_blank', 'noopener')
      setEsito(email ? null : { tipo: 'avviso', testo: 'Il cliente non ha una mail nella sua scheda: scrivi tu il destinatario in Gmail.' })
      return
    }
    // Testo troppo lungo per il link: lo copio e Gmail si apre con destinatario e oggetto.
    const copiato = await copia()
    window.open(linkGmail(email, oggetto, ''), '_blank', 'noopener')
    setEsito(
      copiato
        ? { tipo: 'avviso', testo: 'Il riepilogo è troppo lungo per passarlo a Gmail: l\'ho copiato, incollalo nella mail con Ctrl+V.' }
        : { tipo: 'errore', testo: 'Il riepilogo è troppo lungo per passarlo a Gmail e non sono riuscito a copiarlo: usa Copia il testo.' },
    )
  }

  async function copiaTesto() {
    setEsito((await copia()) ? { tipo: 'ok', testo: 'Testo copiato: incollalo dove ti serve.' } : { tipo: 'errore', testo: 'Copia non riuscita.' })
  }

  return (
    <div className="esporta-extra">
      <h3>Riepilogo per il cliente</h3>
      <p className="testo-tenue">
        Spunta nella tabella gli extra da mandare: periodo e provenienza qui sotto li spuntano in un colpo. Descrizione e importo ci
        sono sempre, gli importi sono IVA esclusa e il riepilogo lo dice.
      </p>

      <div className="filtri filtri--extra">
        <label className="campo">
          <span>Dal</span>
          <input type="date" value={dal} onChange={(e) => filtra(e.target.value, al, provenienza)} />
        </label>
        <label className="campo">
          <span>Al</span>
          <input type="date" value={al} onChange={(e) => filtra(dal, e.target.value, provenienza)} />
        </label>
        <label className="campo">
          <span>Provenienza</span>
          <select value={provenienza} onChange={(e) => filtra(dal, al, e.target.value as Provenienza)}>
            <option value="tutti">Tutti gli extra</option>
            <option value="rapportini">Solo dai rapportini</option>
            <option value="mano">Solo inseriti a mano</option>
          </select>
        </label>
      </div>

      <fieldset className="gruppo">
        <legend>Cosa mostrare</legend>
        <div className="scelte-extra">
          {SCELTE.map(({ chiave, etichetta }) => (
            <label key={chiave} className="spunta">
              <input
                type="checkbox"
                checked={opzioni[chiave]}
                disabled={chiave === 'prezzi' && !opzioni.dettaglio}
                onChange={(e) => setOpzioni({ ...opzioni, [chiave]: e.target.checked })}
              />
              {etichetta}
            </label>
          ))}
          <label className="spunta">
            <input
              type="checkbox"
              checked={opzioni.preventivo && lavoro.importo_preventivo !== null}
              disabled={lavoro.importo_preventivo === null}
              onChange={(e) => setOpzioni({ ...opzioni, preventivo: e.target.checked })}
            />
            {lavoro.importo_preventivo === null
              ? 'Preventivo (il lavoro non ha un importo di preventivo)'
              : `Preventivo di ${formattaEuro(lavoro.importo_preventivo)} e totale con gli extra`}
          </label>
        </div>
      </fieldset>

      <p className="testo-tenue">
        {nessuna
          ? 'Nessun extra spuntato.'
          : `${vociScelte.length === 1 ? '1 extra spuntato' : `${vociScelte.length} extra spuntati`}, totale ${formattaEuro(totaleVoci(vociScelte))} IVA esclusa.`}{' '}
        {cliente &&
          (email ? (
            <>
              La mail va a <strong>{email}</strong>.
            </>
          ) : (
            'Il cliente non ha una mail nella sua scheda: in Gmail il destinatario lo scrivi tu.'
          ))}
      </p>

      <details className="anteprima-extra">
        <summary>Anteprima del testo della mail</summary>
        <pre>{testo}</pre>
      </details>

      <div className="azioni">
        <button type="button" className="pulsante pulsante--primario" disabled={nessuna || !cliente} onClick={() => void apriGmail()}>
          Scrivi la mail in Gmail
        </button>
        <button type="button" className="pulsante pulsante--secondario" disabled={nessuna} onClick={() => setStampa(true)}>
          Stampa o salva in PDF
        </button>
        <button type="button" className="pulsante pulsante--secondario" disabled={nessuna} onClick={() => void copiaTesto()}>
          Copia il testo
        </button>
        <button type="button" className="collegamento" onClick={onChiudi}>
          Chiudi
        </button>
      </div>
      {esito && (
        <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
          {esito.testo}
        </p>
      )}

      {stampa && createPortal(<FoglioExtra dati={dati} />, document.body)}
    </div>
  )
}

/** Il foglio stampato: intestazione, totali e tabella con le colonne scelte. */
function FoglioExtra({ dati }: { dati: DatiRiepilogo }) {
  const totale = totaleVoci(dati.voci)
  const preventivo = preventivoDaMostrare(dati)
  const { opzioni } = dati
  const colonne = 2 + (opzioni.data ? 1 : 0) + (opzioni.dettaglio ? 1 : 0) + (opzioni.rapportino ? 1 : 0)

  return (
    <div className="extra-stampa">
      <style>{FORMATO_PAGINA}</style>
      <p className="extra-stampa__ditta">Idroservice s.r.l.</p>
      <h1>Riepilogo extra{dati.aPreventivo ? ' fuori preventivo' : ''}</h1>
      <dl className="extra-stampa__dati">
        <dt>{dati.tipo === 'intervento' ? 'Intervento' : 'Cantiere'}</dt>
        <dd>
          {dati.codice} {dati.titolo}
        </dd>
        {dati.luogo && (
          <>
            <dt>Luogo</dt>
            <dd>{dati.luogo}</dd>
          </>
        )}
        <dt>Cliente</dt>
        <dd>{dati.cliente}</dd>
        <dt>Data</dt>
        <dd>{formattaData(new Date().toISOString())}</dd>
      </dl>

      <table className="extra-stampa__totali">
        <tbody>
          {preventivo !== null && (
            <tr>
              <th>Preventivo</th>
              <td>{formattaEuro(preventivo)}</td>
            </tr>
          )}
          <tr>
            <th>{preventivo !== null ? 'Extra' : 'Totale extra'}</th>
            <td>{formattaEuro(totale)}</td>
          </tr>
          {preventivo !== null && (
            <tr className="forte">
              <th>Totale</th>
              <td>{formattaEuro(preventivo + totale)}</td>
            </tr>
          )}
        </tbody>
      </table>

      <table className="extra-stampa__voci">
        <thead>
          <tr>
            {opzioni.data && <th>Data</th>}
            <th>Descrizione</th>
            {opzioni.dettaglio && <th>Dettaglio</th>}
            {opzioni.rapportino && <th>Rapportino</th>}
            <th className="numero">Importo</th>
          </tr>
        </thead>
        <tbody>
          {dati.voci.map((v) => (
            <tr key={v.id}>
              {opzioni.data && <td className="non-a-capo">{formattaData(v.data)}</td>}
              <td>{v.descrizione}</td>
              {opzioni.dettaglio && <td>{dettaglioVoce(v, opzioni.prezzi)}</td>}
              {opzioni.rapportino && <td>{riferimentoRapportino(v).replace(/^Rapportino /, '')}</td>}
              <td className="numero non-a-capo">{formattaEuro(v.importo)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={colonne - 1}>Totale extra</td>
            <td className="numero non-a-capo">{formattaEuro(totale)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="extra-stampa__nota">Tutti gli importi sono IVA esclusa.</p>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { linkGmail, LUNGHEZZA_MASSIMA_LINK } from '../lib/gmail'
import { oggettoMailOre, regoleOre, righeCommercialista, testoMailOre, titoloMeseOre } from '../lib/mailOreMese'
import type { MeseOre } from '../lib/oreMese'
import { testoOre } from '../lib/rapportini'

/** Foglio A4 con margini normali: messo solo durante la stampa, per non toccare quella delle etichette. */
const FORMATO_PAGINA = '@page { size: A4; margin: 15mm; }'

type Esito = { tipo: 'ok' | 'errore' | 'avviso'; testo: string } | null

/**
 * Pannello di Mese per le paghe: apre Gmail con la mail per il commercialista già scritta (ore, straordinari, buoni pasto e
 * assenze di ogni persona), copia il testo o stampa il riepilogo, anche come PDF. Niente file Excel.
 */
export function MailCommercialista({
  mese,
  nomi,
  email,
  esclusiDiPartenza,
  daControllare,
  onChiudi,
}: {
  mese: MeseOre
  nomi: Map<string, string>
  email: string | null
  /** Persone non spuntate all'apertura: quelle con "Esclusa di partenza" nella scheda. */
  esclusiDiPartenza: Set<string>
  /** Quante cose sono ancora da controllare nel mese (rapportini da verificare, avvisi). */
  daControllare: number
  onChiudi: () => void
}) {
  const [stampa, setStampa] = useState(false)
  const [esito, setEsito] = useState<Esito>(null)
  const [esclusi, setEsclusi] = useState(() => new Set(esclusiDiPartenza))
  // Solo le persone spuntate entrano nella mail e nel foglio.
  const scelto: MeseOre = { ...mese, colonne: mese.colonne.filter((c) => !esclusi.has(c.persona.id)) }
  const testo = testoMailOre(scelto, nomi)
  const nessuno = scelto.colonne.length === 0

  function spunta(id: string, dentro: boolean) {
    setEsclusi((prima) => {
      const dopo = new Set(prima)
      if (dentro) dopo.delete(id)
      else dopo.add(id)
      return dopo
    })
    setEsito(null)
  }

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

  async function copia(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(testo)
      return true
    } catch {
      return false
    }
  }

  async function apriGmail() {
    const oggetto = oggettoMailOre(scelto)
    const completo = linkGmail(email, oggetto, testo)
    if (completo.length <= LUNGHEZZA_MASSIMA_LINK) {
      window.open(completo, '_blank', 'noopener')
      setEsito(email ? null : { tipo: 'avviso', testo: 'Manca la mail del commercialista nelle Impostazioni: scrivi tu il destinatario in Gmail.' })
      return
    }
    // Testo troppo lungo per il link: lo copio e Gmail si apre con destinatario e oggetto.
    const copiato = await copia()
    window.open(linkGmail(email, oggetto, ''), '_blank', 'noopener')
    setEsito(
      copiato
        ? { tipo: 'avviso', testo: "Il riepilogo è troppo lungo per passarlo a Gmail: l'ho copiato, incollalo nella mail con Ctrl+V." }
        : { tipo: 'errore', testo: 'Il riepilogo è troppo lungo per passarlo a Gmail e non sono riuscito a copiarlo: usa Copia il testo.' },
    )
  }

  async function copiaTesto() {
    setEsito((await copia()) ? { tipo: 'ok', testo: 'Testo copiato: incollalo dove ti serve.' } : { tipo: 'errore', testo: 'Copia non riuscita.' })
  }

  return (
    <div className="esporta-extra">
      <h3>Riepilogo per il commercialista</h3>
      <p className="testo-tenue">
        Per ogni persona: ore lavorate con gli straordinari, buoni pasto e assenze del mese, con le regole usate. Nessun allegato: è
        tutto nel testo della mail.{' '}
        {email ? (
          <>
            La mail va a <strong>{email}</strong>.
          </>
        ) : (
          <>
            La mail del commercialista non è ancora salvata: aggiungila nelle <Link to="/impostazioni">Impostazioni</Link>, oppure
            scrivi tu il destinatario in Gmail.
          </>
        )}
      </p>
      <fieldset className="gruppo">
        <legend>Persone nella mail</legend>
        <div className="scelte-extra">
          {mese.colonne.map((c) => (
            <label key={c.persona.id} className="spunta">
              <input type="checkbox" checked={!esclusi.has(c.persona.id)} onChange={(e) => spunta(c.persona.id, e.target.checked)} />
              {nomi.get(c.persona.id) ?? c.intestazione}
            </label>
          ))}
        </div>
        <small className="campo__aiuto">
          Di partenza sono spuntati tutti tranne chi nella sua scheda di Personale ha la mail delle ore al commercialista Esclusa di
          partenza.
        </small>
      </fieldset>

      {daControllare > 0 && (
        <p className="messaggio messaggio--avviso">
          Prima di mandare il mese guarda le cose da controllare qui sotto: le ore dei rapportini ancora da verificare non sono contate.
        </p>
      )}

      {nessuno && <p className="testo-tenue">Nessuna persona spuntata.</p>}
      <details className="anteprima-extra">
        <summary>Anteprima del testo della mail</summary>
        <pre>{testo}</pre>
      </details>

      <div className="azioni">
        <button type="button" className="pulsante pulsante--primario" disabled={nessuno} onClick={() => void apriGmail()}>
          Scrivi la mail in Gmail
        </button>
        <button type="button" className="pulsante pulsante--secondario" disabled={nessuno} onClick={() => setStampa(true)}>
          Stampa o salva in PDF
        </button>
        <button type="button" className="pulsante pulsante--secondario" disabled={nessuno} onClick={() => void copiaTesto()}>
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

      {stampa && createPortal(<FoglioOre mese={scelto} nomi={nomi} />, document.body)}
    </div>
  )
}

/** Il foglio stampato: una riga per persona, poi le regole. Usa gli stili del foglio degli extra. */
function FoglioOre({ mese, nomi }: { mese: MeseOre; nomi: Map<string, string> }) {
  const righe = righeCommercialista(mese, nomi)
  return (
    <div className="extra-stampa">
      <style>{FORMATO_PAGINA}</style>
      <p className="extra-stampa__ditta">Idroservice s.r.l.</p>
      <h1>Ore di {titoloMeseOre(mese)} per le buste paga</h1>
      <table className="extra-stampa__voci">
        <thead>
          <tr>
            <th>Persona</th>
            <th className="numero">Ore lavorate</th>
            <th className="numero">Di cui straordinari</th>
            <th className="numero">Buoni pasto</th>
            <th>Assenze</th>
          </tr>
        </thead>
        <tbody>
          {righe.map((r) => (
            <tr key={r.id}>
              <td>{r.nome}</td>
              <td className="numero non-a-capo">{testoOre(r.ore)}</td>
              <td className="numero non-a-capo">{r.straordinari > 0 ? testoOre(r.straordinari) : ''}</td>
              <td className="numero">{r.buoniPasto}</td>
              <td>{r.assenze.join('; ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="extra-stampa__nota">{regoleOre(mese)}</p>
    </div>
  )
}

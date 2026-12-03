import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { formattaEuro } from '../lib/formato'
import { useImpostazioni } from '../lib/useImpostazioni'

const FONTE_MATERIALI = {
  rapportino: 'I materiali scritti sul rapportino',
  magazzino: 'Uscite e rientri del terminale TC22 più le bolle consegnate in cantiere',
} as const

export function Impostazioni() {
  const lettura = useImpostazioni()

  return (
    <>
      <IntestazionePagina titolo="Impostazioni" guida="uso/02-schermate" />

      <section className="scheda">
        <h2>Valori usati nei calcoli</h2>
        {lettura.stato === 'caricamento' && <p className="testo-tenue">Caricamento in corso</p>}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le impostazioni: {lettura.messaggio}
          </p>
        )}
        {lettura.stato === 'pronto' && (
          <dl className="elenco-valori">
            <div>
              <dt>Tariffa oraria</dt>
              <dd>{formattaEuro(lettura.impostazioni.tariffa_oraria)} più IVA, per operaio</dd>
            </div>
            <div>
              <dt>Ricarico predefinito sugli articoli</dt>
              <dd>
                {lettura.impostazioni.ricarico_predefinito === null
                  ? 'Da decidere'
                  : `${lettura.impostazioni.ricarico_predefinito}%`}
              </dd>
            </div>
            <div>
              <dt>Anticipo predefinito degli avvisi di scadenza</dt>
              <dd>{lettura.impostazioni.giorni_preavviso_predefiniti} giorni</dd>
            </div>
            <div>
              <dt>Materiali da fatturare</dt>
              <dd>
                {FONTE_MATERIALI[lettura.impostazioni.fonte_materiali as keyof typeof FONTE_MATERIALI] ??
                  lettura.impostazioni.fonte_materiali}
              </dd>
            </div>
          </dl>
        )}
        <p className="testo-tenue">La modifica di questi valori arriva nella prossima sessione della fase 1.</p>
      </section>

      <section className="scheda">
        <h2>Password</h2>
        <p>L'accesso dell'ufficio è unico: se cambi la password, aggiornala su Dashlane e avvisa chi la usa.</p>
        <Link to="/reimposta-password" className="pulsante pulsante--secondario">
          Cambia la password
        </Link>
      </section>
    </>
  )
}

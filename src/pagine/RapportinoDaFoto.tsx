import { useState } from 'react'
import { Link } from 'react-router'
import { EtichettaIa } from '../componenti/EtichettaIa'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SceltaFoto, useFotoScelte } from '../componenti/SceltaFoto'
import { avviaLettura, creaRapportinoDaFoto } from '../lib/letturaRapportino'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

type Fase = 'scelta' | 'caricamento'

/** Esito dell'ultimo caricamento: la lettura continua sul server, la verifica si fa dopo, dal computer. */
interface Caricato {
  id: string
  foto: number
  erroreLettura: string
}

/**
 * Nuovo rapportino dalle foto, prima fase: si scelgono fronte, retro ed eventuale secondo foglio (foto o PDF), l'app le
 * riduce, le carica nell'archivio, crea il rapportino da verificare e avvia la lettura, che continua sul server anche se
 * si chiude la pagina. La seconda fase, la verifica, si fa dall'elenco Da verificare in Rapportini, meglio dal computer.
 */
export function RapportinoDaFoto() {
  const stato = useFotoScelte()
  const { foto } = stato
  const [fase, setFase] = useState<Fase>('scelta')
  const [caricati, setCaricati] = useState<Caricato[]>([])

  useAvvisoUscita(foto.length > 0)

  async function carica() {
    if (foto.length === 0) return
    stato.setErrore('')
    setFase('caricamento')
    let id: string
    try {
      id = await creaRapportinoDaFoto(foto.map((f) => f.blob))
    } catch (e) {
      stato.setErrore((e as Error).message)
      setFase('scelta')
      return
    }
    let erroreLettura = ''
    try {
      await avviaLettura(id)
    } catch (e) {
      erroreLettura = (e as Error).message
    }
    setCaricati((c) => [{ id, foto: foto.length, erroreLettura }, ...c])
    stato.svuota()
    setFase('scelta')
    window.scrollTo({ top: 0 })
  }

  const occupato = fase !== 'scelta' || stato.preparazione

  return (
    <>
      <p className="briciole">
        <Link to="/rapportini">Rapportini</Link>
      </p>
      <IntestazionePagina titolo="Nuovo rapportino da foto" guida="uso/07-rapportini" />

      {caricati.length > 0 && (
        <section className="scheda caricati" aria-live="polite">
          {caricati[0].erroreLettura ? (
            <p className="messaggio messaggio--avviso" role="alert">
              Foto salvate, ma la lettura non è partita: {caricati[0].erroreLettura} Il rapportino è comunque tra quelli da
              verificare: da lì puoi riprovare la lettura.
            </p>
          ) : (
            <p className="messaggio messaggio--ok" role="status">
              Rapportino caricato. Claude lo sta leggendo: puoi chiudere l'app o caricare il prossimo. Lo trovi in Rapportini, tra
              quelli da verificare, di solito entro un minuto.
            </p>
          )}
          <p className="testo-tenue">
            {caricati.length === 1 ? '1 rapportino caricato' : `${caricati.length} rapportini caricati`} da quando hai aperto questa
            pagina. <Link to="/rapportini">Vai ai rapportini da verificare</Link>
          </p>
        </section>
      )}

      <section className="scheda">
        <p>
          <EtichettaIa conIa /> Il rapportino lo legge Claude: prima di salvarlo controlli i dati accanto alla foto. Si carica{' '}
          <strong>un rapportino alla volta</strong>.
        </p>
        <ol className="passi-foto">
          <li>
            Con <strong>Scatta una foto</strong> fotografa il fronte del foglio, poi di nuovo per il retro. Se c'è un secondo foglio con
            altri materiali, fotografa anche quello.
          </li>
          <li>
            Se hai già il rapportino in PDF o in foto (per esempio una scansione), usa <strong>Scegli foto o PDF</strong>.
          </li>
          <li>Controlla l'ordine: la prima foto deve essere il fronte. Puoi spostarle con Prima e Dopo.</li>
          <li>
            Premi <strong>Carica</strong>. Claude legge il rapportino da solo; il controllo si fa dopo, dal computer, in Rapportini.
          </li>
        </ol>

        <SceltaFoto stato={stato} occupato={occupato} nomeFoto={(i) => `Foto ${i + 1}${i === 0 ? ', fronte' : i === 1 ? ', retro' : ''}`} />

        {fase === 'caricamento' && (
          <p className="messaggio messaggio--avviso" role="status">
            Carico le foto...
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="button" className="pulsante pulsante--primario" disabled={foto.length === 0 || occupato} onClick={() => void carica()}>
            {fase === 'caricamento' ? 'Caricamento in corso' : caricati.length > 0 ? 'Carica il prossimo' : 'Carica'}
          </button>
          <Link to="/rapportini" className="pulsante pulsante--secondario">
            {caricati.length > 0 ? 'Fine' : 'Annulla'}
          </Link>
        </div>
      </section>
    </>
  )
}

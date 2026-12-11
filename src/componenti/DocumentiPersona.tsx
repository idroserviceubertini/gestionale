import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  caricaDocumenti,
  preavvisoDocumento,
  situazioneDocumento,
  ultimiDocumenti,
  type DocumentoCompleto,
} from '../lib/documentiPersonale'
import { formattaData } from '../lib/formato'
import { infoSituazione, nomeTipo, oggiInTesto, quandoScade, type TipoScadenza } from '../lib/scadenze'
import { useImpostazioni } from '../lib/useImpostazioni'
import { useTipiScadenza } from '../lib/useTipiScadenza'
import { Caricamento } from './SchermataSemplice'

const ordineSituazione = { scaduta: 0, avviso: 1, prossima: 2, fatta: 3, non_scade: 4 }

/** Nella scheda della persona: corsi, patentini e visite che valgono oggi (l'ultimo di ogni tipo), dal più urgente. */
export function DocumentiPersona({ personaleId }: { personaleId: string }) {
  const [documenti, setDocumenti] = useState<DocumentoCompleto[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const tipi = useTipiScadenza()
  const impostazioni = useImpostazioni()
  const predefinito = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.giorni_preavviso_predefiniti : 30

  useEffect(() => {
    let attivo = true
    caricaDocumenti(personaleId).then(
      (d) => attivo && setDocumenti(d),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [personaleId])

  const oggi = oggiInTesto()
  const perCodice = new Map<string, TipoScadenza>((tipi ?? []).map((t) => [t.codice, t]))
  const righe = documenti
    ? ultimiDocumenti(documenti)
        .map((d) => ({ d, s: situazioneDocumento(d, preavvisoDocumento(d, perCodice.get(d.tipo), predefinito), oggi) }))
        .sort(
          (a, b) =>
            ordineSituazione[a.s] - ordineSituazione[b.s] ||
            (a.d.data_scadenza ?? '').localeCompare(b.d.data_scadenza ?? '') ||
            nomeTipo(tipi, a.d.tipo).localeCompare(nomeTipo(tipi, b.d.tipo), 'it'),
        )
    : []
  const rinnovati = documenti ? documenti.length - righe.length : 0

  return (
    <section className="scheda">
      <div className="riepilogo">
        <h2>Corsi, patentini e visite</h2>
        <Link to={`/personale/documenti/nuovo?persona=${personaleId}`} className="pulsante pulsante--secondario">
          Aggiungi
        </Link>
      </div>
      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          Impossibile leggere i documenti: {errore}
        </p>
      )}
      {!documenti && !errore && <Caricamento />}
      {documenti && righe.length === 0 && <p className="testo-tenue">Nessun corso, patentino o visita.</p>}
      {righe.length > 0 && (
        <div className="tabella-scorrevole">
          <table className="tabella tabella--elenco">
            <thead>
              <tr>
                <th>Cosa</th>
                <th>Fatto il</th>
                <th>Scadenza</th>
                <th className="solo-schermo-largo">Ente</th>
              </tr>
            </thead>
            <tbody>
              {righe.map(({ d, s }) => {
                const info = s === 'non_scade' ? null : infoSituazione(s)
                return (
                  <tr key={d.id}>
                    <td>
                      <Link to={`/personale/documenti/${d.id}`} className="collegamento-riga">
                        {nomeTipo(tipi, d.tipo)}
                      </Link>
                      {d.descrizione && <span className="sotto">{d.descrizione}</span>}
                    </td>
                    <td className="non-a-capo">{d.data_conseguimento ? formattaData(d.data_conseguimento) : <span className="testo-tenue">{d.note ?? 'Senza data'}</span>}</td>
                    <td className="non-a-capo">
                      {d.data_scadenza && info ? (
                        <>
                          <span className={info.classe}>{info.etichetta}</span> {formattaData(d.data_scadenza)}
                          <span className="sotto">{quandoScade({ fatta: false, fatta_il: null, data_scadenza: d.data_scadenza }, oggi)}</span>
                        </>
                      ) : (
                        <span className="etichetta">Non scade</span>
                      )}
                    </td>
                    <td className="solo-schermo-largo">{d.ente}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {rinnovati > 0 && (
        <p className="testo-tenue">
          Ci sono anche {rinnovati} {rinnovati === 1 ? 'documento rinnovato' : 'documenti rinnovati'}: si vedono nello storico della
          scheda di ciascuno.
        </p>
      )}
      <Link to="/personale/corsi" className="collegamento-forte">
        Corsi e visite di tutti
      </Link>
    </section>
  )
}

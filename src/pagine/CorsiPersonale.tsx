import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SchedePersonale } from '../componenti/SchedePersonale'
import { Caricamento } from '../componenti/SchermataSemplice'
import {
  caricaDocumenti,
  preavvisoDocumento,
  situazioneDocumento,
  ultimiDocumenti,
  type DocumentoCompleto,
  type SituazioneDocumento,
} from '../lib/documentiPersonale'
import { formattaData } from '../lib/formato'
import { caricaPersonale, nomeCompleto, type PersonaConSoprannomi } from '../lib/personale'
import { etichettaValidita, oggiInTesto } from '../lib/scadenze'
import { useImpostazioni } from '../lib/useImpostazioni'
import { useTipiScadenza } from '../lib/useTipiScadenza'

type Lettura =
  | { stato: 'caricamento' }
  | { stato: 'pronto'; persone: PersonaConSoprannomi[]; documenti: DocumentoCompleto[] }
  | { stato: 'errore'; messaggio: string }

const TITOLI: Record<SituazioneDocumento, string> = {
  scaduta: 'Scaduto',
  avviso: 'In scadenza',
  prossima: 'Valido',
  fatta: 'Valido',
  non_scade: 'Non scade',
}

/** Lo specchietto "chi ha cosa e cosa scade": persone sulle righe, corsi e visite sulle colonne. */
export function CorsiPersonale() {
  const [lettura, setLettura] = useState<Lettura>({ stato: 'caricamento' })
  const [tuttiITipi, setTuttiITipi] = useState(false)
  const tipi = useTipiScadenza()
  const impostazioni = useImpostazioni()
  const predefinito = impostazioni.stato === 'pronto' ? impostazioni.impostazioni.giorni_preavviso_predefiniti : 30

  useEffect(() => {
    Promise.all([caricaPersonale(), caricaDocumenti()]).then(
      ([persone, documenti]) => setLettura({ stato: 'pronto', persone, documenti }),
      (e: Error) => setLettura({ stato: 'errore', messaggio: e.message }),
    )
  }, [])

  const oggi = oggiInTesto()
  const dati = useMemo(() => {
    if (lettura.stato !== 'pronto' || !tipi) return null
    const ultimi = ultimiDocumenti(lettura.documenti)
    const perCodice = new Map(tipi.map((t) => [t.codice, t]))
    const usati = new Set(ultimi.map((d) => d.tipo))
    const colonne = tipi.filter((t) => t.ambito === 'personale' && (tuttiITipi ? t.attivo || usati.has(t.codice) : usati.has(t.codice)))
    const cella = new Map<string, { d: DocumentoCompleto; s: SituazioneDocumento }>()
    const daAssegnare: DocumentoCompleto[] = []
    const conteggi = { scaduta: 0, avviso: 0 }
    for (const d of ultimi) {
      const s = situazioneDocumento(d, preavvisoDocumento(d, perCodice.get(d.tipo), predefinito), oggi)
      if (!d.personale_id) daAssegnare.push(d)
      else if (d.persona?.attivo) cella.set(`${d.personale_id}|${d.tipo}`, { d, s })
      if ((s === 'scaduta' || s === 'avviso') && (!d.persona || d.persona.attivo)) conteggi[s]++
    }
    return { colonne, cella, daAssegnare, conteggi, persone: lettura.persone.filter((p) => p.attivo) }
  }, [lettura, tipi, tuttiITipi, predefinito, oggi])

  return (
    <>
      <IntestazionePagina titolo="Ore e personale" guida="uso/05-personale">
        <Link to="/personale/documenti/nuovo" className="pulsante pulsante--primario">
          Nuovo corso o documento
        </Link>
      </IntestazionePagina>

      <SchedePersonale />

      <section className="scheda">
        <p className="testo-tenue">
          Chi ha cosa e cosa scade: per ogni persona l'ultimo corso, patentino o visita di ogni tipo. Rosso scaduto, arancio in
          scadenza (dentro il preavviso), verde valido, grigio non scade. Un clic su una casella apre il documento; su una vuota lo
          aggiunge. Le date sono quelle di scadenza.
        </p>
        {dati && (
          <div className="riepilogo">
            <p>
              <strong>{dati.conteggi.scaduta}</strong> {dati.conteggi.scaduta === 1 ? 'scaduto' : 'scaduti'},{' '}
              <strong>{dati.conteggi.avviso}</strong> in scadenza
              {dati.conteggi.scaduta + dati.conteggi.avviso > 0 && (
                <>
                  {' '}
                  · <Link to="/scadenze?ambito=personale&vista=da-guardare">Vedili in Scadenze</Link>
                </>
              )}
            </p>
            <label className="spunta">
              <input type="checkbox" checked={tuttiITipi} onChange={(e) => setTuttiITipi(e.target.checked)} />
              Mostra anche i tipi che nessuno ha
            </label>
          </div>
        )}

        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere corsi e visite: {lettura.messaggio}
          </p>
        )}
        {dati && dati.colonne.length === 0 && (
          <div className="vuoto">
            <p>Nessun corso o visita ancora. Aggiungili con Nuovo corso o documento, o dalla scheda della persona.</p>
          </div>
        )}
        {dati && dati.colonne.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella specchietto">
              <thead>
                <tr>
                  <th>Persona</th>
                  {dati.colonne.map((t) => (
                    <th key={t.codice} title={`Validità: ${etichettaValidita(t.ricorrenza_mesi).toLowerCase()}`}>
                      {t.nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dati.persone.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/personale/${p.id}`} className="collegamento-riga">
                        {nomeCompleto(p)}
                      </Link>
                    </td>
                    {dati.colonne.map((t) => {
                      const c = dati.cella.get(`${p.id}|${t.codice}`)
                      if (!c)
                        return (
                          <td key={t.codice}>
                            <Link
                              to={`/personale/documenti/nuovo?persona=${p.id}&tipo=${t.codice}`}
                              className="specchietto__cella specchietto__cella--vuota"
                              aria-label={`Aggiungi ${t.nome} per ${nomeCompleto(p)}`}
                            >
                              +
                            </Link>
                          </td>
                        )
                      const testo = c.d.data_scadenza
                        ? formattaData(c.d.data_scadenza)
                        : c.d.data_conseguimento
                          ? `Dal ${formattaData(c.d.data_conseguimento).slice(-4)}`
                          : 'Sì'
                      return (
                        <td key={t.codice}>
                          <Link
                            to={`/personale/documenti/${c.d.id}`}
                            className={`specchietto__cella specchietto__cella--${c.s}`}
                            title={[TITOLI[c.s], c.d.descrizione, c.d.ente, c.d.note].filter(Boolean).join(' · ')}
                          >
                            {testo}
                          </Link>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {dati && dati.daAssegnare.length > 0 && (
          <>
            <h2>Da assegnare</h2>
            <p className="testo-tenue">Documenti senza persona: aprili e scegli a chi appartengono.</p>
            <ul className="elenco-semplice">
              {dati.daAssegnare.map((d) => (
                <li key={d.id}>
                  <Link to={`/personale/documenti/${d.id}`}>
                    {tipi?.find((t) => t.codice === d.tipo)?.nome ?? d.tipo}
                    {d.descrizione && ` (${d.descrizione})`}
                  </Link>{' '}
                  <span className="testo-tenue">{d.data_scadenza ? `scade il ${formattaData(d.data_scadenza)}` : 'non scade'}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  )
}

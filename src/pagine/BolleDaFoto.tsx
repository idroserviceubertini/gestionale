import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { EtichettaIa } from '../componenti/EtichettaIa'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { SceltaFoto, useFotoScelte } from '../componenti/SceltaFoto'
import { SchedeMagazzino } from '../componenti/SchedeMagazzino'
import { Caricamento } from '../componenti/SchermataSemplice'
import { formattaData, formattaDataOra } from '../lib/formato'
import {
  avviaLetturaBolla,
  caricaBolleDaVerificare,
  creaBollaDaFoto,
  letturaBollaDi,
  puntiDaControllareBolla,
  scritteCantiere,
  statoLetturaBolla,
  type BollaFoto,
} from '../lib/letturaBolla'
import { CLASSE_STATO_LETTURA, ETICHETTE_STATO_LETTURA } from '../lib/letturaRapportino'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

type Lettura = { stato: 'caricamento' } | { stato: 'pronto'; bolle: BollaFoto[] } | { stato: 'errore'; messaggio: string }

/**
 * Bolle dei fornitori dalle foto. In cima si carica una bolla alla volta (foto o PDF): l'app crea la bolla da verificare e
 * Claude la legge sul server, anche se si chiude la pagina. Sotto, le bolle da verificare con lo stato della lettura: dalla
 * scheda si controlla la bolla accanto alla foto e si carica.
 */
export function BolleDaFoto() {
  const naviga = useNavigate()
  const stato = useFotoScelte()
  const { foto } = stato
  const [caricamento, setCaricamento] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'avviso'; testo: string } | null>(null)
  const [caricate, setCaricate] = useState(0)
  const [lettura, setLettura] = useState<Lettura>({ stato: 'caricamento' })
  const [versione, setVersione] = useState(0)

  useAvvisoUscita(foto.length > 0)

  useEffect(() => {
    let attivo = true
    caricaBolleDaVerificare().then(
      (bolle) => attivo && setLettura({ stato: 'pronto', bolle }),
      (e: Error) => attivo && setLettura({ stato: 'errore', messaggio: e.message }),
    )
    return () => {
      attivo = false
    }
  }, [versione])

  const righe = useMemo(
    () =>
      lettura.stato === 'pronto'
        ? lettura.bolle.map((b) => {
            const s = statoLetturaBolla(b)
            const letta = s === 'fatta' ? letturaBollaDi(b.lettura_ia) : null
            return { b, stato: s, letta, punti: letta ? puntiDaControllareBolla(letta) : null }
          })
        : [],
    [lettura],
  )
  const chiaveInLettura = righe
    .filter((x) => x.stato === 'in_corso')
    .map((x) => x.b.id)
    .join(',')

  // Mentre Claude legge qualche bolla si controlla ogni 8 secondi: appena una lettura finisce, l'elenco si ricarica.
  useEffect(() => {
    if (!chiaveInLettura) return
    const ids = chiaveInLettura.split(',')
    const timer = window.setInterval(async () => {
      const { data } = await supabase.from('bolle_foto').select('lettura_stato, lettura_iniziata_il, lettura_ia').in('id', ids)
      if (data && (data.length < ids.length || data.some((r) => statoLetturaBolla(r) !== 'in_corso'))) setVersione((v) => v + 1)
    }, 8000)
    return () => window.clearInterval(timer)
  }, [chiaveInLettura])

  async function carica() {
    if (foto.length === 0) return
    stato.setErrore('')
    setEsito(null)
    setCaricamento(true)
    let id: string
    try {
      id = await creaBollaDaFoto(foto.map((f) => f.blob))
    } catch (e) {
      stato.setErrore((e as Error).message)
      setCaricamento(false)
      return
    }
    try {
      await avviaLetturaBolla(id)
      setEsito({
        tipo: 'ok',
        testo: "Bolla caricata. Claude la sta leggendo: puoi chiudere l'app o caricare la prossima. La trovi qui sotto, tra quelle da verificare, di solito entro un minuto.",
      })
    } catch (e) {
      setEsito({
        tipo: 'avviso',
        testo: `Foto salvate, ma la lettura non è partita: ${(e as Error).message} La bolla è comunque tra quelle da verificare: da lì puoi riprovare la lettura.`,
      })
    }
    setCaricate((n) => n + 1)
    stato.svuota()
    setCaricamento(false)
    setVersione((v) => v + 1)
    window.scrollTo({ top: 0 })
  }

  const occupato = caricamento || stato.preparazione

  return (
    <>
      <IntestazionePagina titolo="Magazzino" guida="uso/06-magazzino">
        <Link to="/magazzino/carica" className="pulsante pulsante--secondario">
          Carica bolle e fatture
        </Link>
      </IntestazionePagina>

      <SchedeMagazzino aggiorna={versione} />

      <section className="scheda">
        <h2>
          Nuova bolla da foto <EtichettaIa conIa />
        </h2>
        {esito && (
          <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'avviso' ? 'alert' : 'status'}>
            {esito.testo}
            {caricate > 1 && ` (${caricate} bolle caricate da quando hai aperto la pagina.)`}
          </p>
        )}
        <p>
          Si carica <strong>una bolla alla volta</strong>: fotografa ogni pagina della bolla (con <strong>Scatta una foto</strong>,
          una volta per pagina) oppure scegli il PDF o le foto che hai già. Poi premi <strong>Carica</strong>: Claude legge la
          bolla da solo, il controllo si fa dopo, meglio dal computer.
        </p>

        <SceltaFoto stato={stato} occupato={occupato} nomeFoto={(i) => `Pagina ${i + 1}`} />

        {caricamento && (
          <p className="messaggio messaggio--avviso" role="status">
            Carico le foto...
          </p>
        )}
        <div className="modulo-cliente__azioni">
          <button type="button" className="pulsante pulsante--primario" disabled={foto.length === 0 || occupato} onClick={() => void carica()}>
            {caricamento ? 'Caricamento in corso' : caricate > 0 ? 'Carica la prossima' : 'Carica'}
          </button>
        </div>
      </section>

      <section className="scheda da-verificare">
        <div className="da-verificare__intestazione">
          <h2>Bolle da verificare</h2>
          <p className="testo-tenue">
            {righe.length === 0
              ? 'Nessuna bolla da verificare.'
              : `${righe.length === 1 ? '1 bolla' : `${righe.length} bolle`}, dalla prima caricata.`}
            {chiaveInLettura && ' Le letture in corso si aggiornano da sole.'}
          </p>
          <button type="button" className="collegamento" onClick={() => setVersione((v) => v + 1)}>
            Aggiorna
          </button>
        </div>
        {lettura.stato === 'caricamento' && <Caricamento />}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le bolle: {lettura.messaggio}
          </p>
        )}
        {righe.length > 0 && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--elenco">
              <thead>
                <tr>
                  <th>Caricata</th>
                  <th>Lettura</th>
                  <th>Dalla bolla</th>
                  <th>Da controllare</th>
                </tr>
              </thead>
              <tbody>
                {righe.map(({ b, stato: s, letta, punti }) => (
                  <tr key={b.id} onClick={() => naviga(`/magazzino/bolle/${b.id}`)}>
                    <td className="non-a-capo">
                      <Link to={`/magazzino/bolle/${b.id}`} className="collegamento-riga" onClick={(e) => e.stopPropagation()}>
                        {formattaDataOra(b.creato_il)}
                      </Link>
                      <span className="sotto">{b.foto.length === 1 ? '1 foto' : `${b.foto.length} foto`}</span>
                    </td>
                    <td>
                      <span className={CLASSE_STATO_LETTURA[s]}>{ETICHETTE_STATO_LETTURA[s]}</span>
                    </td>
                    <td>
                      {s === 'in_corso' ? (
                        <span className="testo-tenue">In lettura</span>
                      ) : (
                        <>
                          {b.fornitore_scritto ?? 'Fornitore non letto'}
                          <span className="sotto">
                            {b.numero ? `n. ${b.numero}` : 'Senza numero'}
                            {b.data ? ` del ${formattaData(b.data)}` : ''}
                            {letta && ` · ${letta.dati.righe.length === 1 ? '1 riga' : `${letta.dati.righe.length} righe`}`}
                          </span>
                          {letta && scritteCantiere(letta.dati).length > 0 && (
                            <span className="sotto">Per il cantiere: {scritteCantiere(letta.dati).map((x) => x.testo).join('; ')}</span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="non-a-capo">
                      {punti === null ? (
                        <span className="testo-tenue">{s === 'errore' || s === 'interrotta' ? 'Riprova la lettura' : ''}</span>
                      ) : punti === 0 ? (
                        'Nessun punto dubbio'
                      ) : (
                        <strong>{punti === 1 ? '1 punto' : `${punti} punti`}</strong>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="testo-tenue">
          Quando carichi una bolla verificata, le righe che l'app riconosce dal codice del fornitore entrano in giacenza o sul
          cantiere; le altre vanno in <Link to="/magazzino/da-abbinare">Da abbinare</Link>. I costi non cambiano: li aggiorna la
          fattura.
        </p>
      </section>
    </>
  )
}

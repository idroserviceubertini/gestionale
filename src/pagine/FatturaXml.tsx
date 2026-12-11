import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { TabellaCosti, TabellaRigheCarico } from '../componenti/AnteprimaCarichi'
import { EtichettaIa } from '../componenti/EtichettaIa'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { caricaArticoli, euro, type Articolo } from '../lib/articoli'
import { caricaCodiciFornitore, chiaveCodice, type CodiceFornitore } from '../lib/codiciFornitore'
import { caricaCodiciProduttore, type CodiceProduttore } from '../lib/codiciProduttore'
import {
  aggiornaCosti,
  COME_CODICE,
  ddtDellaRiga,
  estraiXml,
  etichettaTipo,
  fileFatture,
  foglioCarichi,
  leggiFatturaXml,
  MOTIVI_SALTO,
  motivoSalto,
  notaDiCredito,
  ordiniDelDdt,
  PARTITA_IVA_IDROSERVICE,
  rigaDiSconto,
  testoXml,
  type DdtXml,
  type DocumentoXml,
  type OrigineRiga,
  type RigaSaltata,
  type SoggettoFattura,
} from '../lib/fatturaElettronica'
import {
  aggiungiFornitore,
  bollaDelDdt,
  bolleDelFornitore,
  documentiGiaInCoda,
  fornitoreDellaFattura,
  fornitoreSimile,
  salvaPartitaIva,
  type BollaDelFornitore,
  type FornitoreDellaFattura,
} from '../lib/fattureFornitori'
import { caricaFornitori, type FornitoreElenco } from '../lib/fornitori'
import { dataInTesto, eseguiCarichi, preparaCarichi, type AnteprimaCarichi, type RisultatoCarichi } from '../lib/importCarichi'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

// Fattura elettronica del fornitore (file XML, anche firmato .p7m o in un archivio .zip): aggiorna i costi degli articoli
// con le regole del foglio Carichi. Fase 3, blocco 1.

type Passo = 'file' | 'anteprima' | 'fatto'

interface ErroreFile {
  nome: string
  errore: string
}

interface Contesto {
  articoli: Articolo[]
  fornitori: FornitoreElenco[]
  codici: CodiceFornitore[]
  produttori: CodiceProduttore[]
}

type StatoFattura = 'costi' | 'nota-credito' | 'altro-tipo' | 'doppione' | 'senza-fornitore'

interface StatoDdt {
  ddt: DdtXml
  ordini: string[]
  righe: number
  bolla: BollaDelFornitore | null
  dataDiversa: boolean
}

interface FatturaLetta {
  documento: DocumentoXml
  stato: StatoFattura
  abbinamento: FornitoreDellaFattura<FornitoreElenco>
  /** Etichetta del documento nel foglio Carichi e in Da abbinare, per esempio "EDIF 956010". */
  etichetta: string
  avvisi: string[]
  ddt: StatoDdt[]
  giaCaricata: boolean
  /** Righe che entrano nel carico (prima di preparaCarichi). */
  righe: number
  saltate: number
}

interface Preparazione {
  fatture: FatturaLetta[]
  anteprima: AnteprimaCarichi
  origini: OrigineRiga[]
  saltate: RigaSaltata[]
  /** Indice della fattura in `fatture` per ogni fattura passata al foglio Carichi. */
  indiciCaricate: number[]
}

interface Risultato extends RisultatoCarichi {
  partiteIva: number
}

function idroservice(soggetto: SoggettoFattura): boolean {
  return soggetto.partitaIva === PARTITA_IVA_IDROSERVICE || soggetto.codiceFiscale === PARTITA_IVA_IDROSERVICE
}

/** Codici già noti di un fornitore: chiave senza spazi → codice come è salvato. */
function codiciNoti(codici: CodiceFornitore[], fornitoreId: string): Map<string, string> {
  return new Map(codici.filter((c) => c.fornitore_id === fornitoreId).map((c) => [chiaveCodice(c.codice), c.codice]))
}

async function prepara(documenti: DocumentoXml[], contesto: Contesto): Promise<Preparazione> {
  const viste = new Set<string>()
  const fatture: FatturaLetta[] = documenti.map((documento) => {
    const abbinamento = fornitoreDellaFattura(contesto.fornitori, documento.fornitore)
    const chiave = `${documento.fornitore.partitaIva ?? documento.fornitore.denominazione}|${documento.numero}|${documento.data}`
    const doppione = viste.has(chiave)
    viste.add(chiave)
    const avvisi: string[] = []
    if (!idroservice(documento.committente))
      avvisi.push(
        `La fattura è intestata alla partita IVA ${documento.committente.partitaIva ?? documento.committente.codiceFiscale ?? 'di un altro cliente'}, non a quella di Idroservice: controlla prima di caricarla.`,
      )
    if (documento.scontoDocumento) avvisi.push('Sconto su tutta la fattura: i costi delle righe non lo comprendono.')
    if (documento.righe.some(rigaDiSconto))
      avvisi.push('Sconti in righe a parte: i costi delle righe sono quelli prima dello sconto.')
    if (abbinamento.conflitto)
      avvisi.push(
        `Nell'elenco c'è ${abbinamento.conflitto.denominazione} con un'altra partita IVA (${abbinamento.conflitto.partita_iva}): se è lo stesso fornitore correggi la partita IVA nella sua scheda.`,
      )
    const stato: StatoFattura = doppione
      ? 'doppione'
      : !aggiornaCosti(documento.tipo)
        ? notaDiCredito(documento.tipo)
          ? 'nota-credito'
          : 'altro-tipo'
        : abbinamento.fornitore
          ? 'costi'
          : 'senza-fornitore'
    const nome = abbinamento.fornitore?.denominazione ?? documento.fornitore.denominazione
    return {
      documento,
      stato,
      abbinamento,
      etichetta: `${nome} ${documento.numero}`,
      avvisi: doppione ? [] : avvisi,
      ddt: [],
      giaCaricata: false,
      righe: 0,
      saltate: 0,
    }
  })

  const indiciCaricate = fatture.flatMap((f, i) => (f.stato === 'costi' ? [i] : []))
  // Codici degli articoli di magazzino: alcuni fornitori (Imeter) scrivono nella fattura il codice articolo di Idroservice.
  const interni = new Set(contesto.articoli.filter((a) => a.tipo === 'materiale').map((a) => a.codice.toLowerCase()))
  const { file, colonne, origini, saltate } = foglioCarichi(
    indiciCaricate.map((i) => {
      const f = fatture[i]
      const fornitore = f.abbinamento.fornitore as FornitoreElenco
      return { documento: f.documento, fornitore: fornitore.denominazione, noti: codiciNoti(contesto.codici, fornitore.id) }
    }),
    interni,
  )
  for (const o of origini) fatture[indiciCaricate[o.fattura]].righe++
  for (const s of saltate) fatture[indiciCaricate[s.fattura]].saltate++
  const anteprima = preparaCarichi(file, 0, colonne, { ...contesto, lavori: [], bolleCaricate: new Set() }, 'fattura')

  // Bolle della fattura già caricate nell'app e righe già in Da abbinare da un caricamento precedente.
  const perFornitore = new Map<string, FatturaLetta[]>()
  for (const f of fatture) {
    const id = f.abbinamento.fornitore?.id
    if (id && f.stato === 'costi') perFornitore.set(id, [...(perFornitore.get(id) ?? []), f])
  }
  const [bolle, inCoda] = await Promise.all([
    Promise.all(
      [...perFornitore].map(async ([id, elenco]) => {
        const date = elenco.flatMap((f) => f.documento.ddt.map((d) => d.data ?? f.documento.data))
        return [id, await bolleDelFornitore(id, date)] as const
      }),
    ),
    documentiGiaInCoda(indiciCaricate.map((i) => fatture[i].etichetta)),
  ])
  const bollePerFornitore = new Map(bolle)
  for (const f of fatture) {
    if (f.stato !== 'costi' && f.stato !== 'senza-fornitore') continue
    f.giaCaricata = f.stato === 'costi' && inCoda.has(f.etichetta)
    const elenco = f.abbinamento.fornitore ? (bollePerFornitore.get(f.abbinamento.fornitore.id) ?? null) : null
    f.ddt = f.documento.ddt.map((ddt) => ({
      ddt,
      ordini: ordiniDelDdt(f.documento, ddt),
      // Solo le righe di materiale: quelle di testo ("Rif. documento...") e le spese non contano.
      righe: f.documento.righe.filter((r) => !motivoSalto(r, r.codici.length > 0) && ddtDellaRiga(f.documento, r.numero) === ddt)
        .length,
      ...(elenco ? bollaDelDdt(ddt, elenco) : { bolla: null, dataDiversa: false }),
    }))
  }
  return { fatture, anteprima, origini, saltate, indiciCaricate }
}

/** Carica la fattura elettronica di un fornitore: anteprima dei costi, bolle della fattura, righe da abbinare. */
export function FatturaXml() {
  const [passo, setPasso] = useState<Passo>('file')
  const [documenti, setDocumenti] = useState<DocumentoXml[]>([])
  const [erroriFile, setErroriFile] = useState<ErroreFile[]>([])
  const [contesto, setContesto] = useState<Contesto | null>(null)
  const [preparazione, setPreparazione] = useState<Preparazione | null>(null)
  const [inCorso, setInCorso] = useState(false)
  const [errore, setErrore] = useState<string | null>(null)
  const [risultato, setRisultato] = useState<Risultato | null>(null)
  /** Fatture spuntate nella tabella (posizione in `documenti`), da togliere dal carico. */
  const [scelte, setScelte] = useState<Set<number>>(new Set())

  useAvvisoUscita(passo === 'anteprima')

  async function scegliFile(evento: ChangeEvent<HTMLInputElement>) {
    const scelti = Array.from(evento.target.files ?? [])
    evento.target.value = ''
    if (scelti.length === 0) return
    setErrore(null)
    setInCorso(true)
    try {
      const letti: DocumentoXml[] = []
      const errori: ErroreFile[] = []
      for (const scelto of scelti) {
        let contenuto: Awaited<ReturnType<typeof fileFatture>>
        try {
          contenuto = await fileFatture(scelto)
        } catch {
          errori.push({ nome: scelto.name, errore: "l'archivio .zip non si apre" })
          continue
        }
        if (contenuto.length === 0) errori.push({ nome: scelto.name, errore: "nell'archivio non ci sono file XML di fatture" })
        for (const f of contenuto) {
          try {
            letti.push(...leggiFatturaXml(testoXml(estraiXml(f.byte)), f.nome))
          } catch (e) {
            errori.push({ nome: f.nome, errore: (e as Error).message })
          }
        }
      }
      setErroriFile(errori)
      if (letti.length === 0) {
        setErrore(errori.length === 1 ? `Il file non si carica: ${errori[0].errore}.` : 'Nessuna fattura leggibile nei file scelti.')
        setPasso('file')
      } else {
        const [articoli, fornitori, codici, produttori] = await Promise.all([
          caricaArticoli(),
          caricaFornitori(),
          caricaCodiciFornitore(),
          caricaCodiciProduttore(),
        ])
        const nuovo = { articoli, fornitori, codici, produttori }
        setContesto(nuovo)
        setDocumenti(letti)
        setScelte(new Set())
        setPreparazione(await prepara(letti, nuovo))
        setPasso('anteprima')
      }
    } catch (e) {
      setErrore(`Impossibile preparare il carico: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  /** Dopo aver aggiunto o collegato un fornitore: si rileggono i fornitori e si rifà l'anteprima. */
  async function aggiornaFornitori(azione: () => Promise<unknown>) {
    if (!contesto) return
    setErrore(null)
    setInCorso(true)
    try {
      await azione()
      const nuovo = { ...contesto, fornitori: await caricaFornitori() }
      setContesto(nuovo)
      setPreparazione(await prepara(documenti, nuovo))
    } catch (e) {
      setErrore(`Fornitore non salvato: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  /** Toglie dal carico le fatture spuntate e rifà l'anteprima con le altre. */
  async function togliScelte() {
    if (!contesto || scelte.size === 0) return
    const rimaste = documenti.filter((_, i) => !scelte.has(i))
    setScelte(new Set())
    if (rimaste.length === 0) {
      ricomincia()
      return
    }
    setErrore(null)
    setInCorso(true)
    try {
      setDocumenti(rimaste)
      setPreparazione(await prepara(rimaste, contesto))
    } catch (e) {
      setErrore(`Impossibile rifare l'anteprima: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  function scegli(indice: number, scelta: boolean) {
    setScelte((prima) => {
      const nuove = new Set(prima)
      if (scelta) nuove.add(indice)
      else nuove.delete(indice)
      return nuove
    })
  }

  const conteggi = useMemo(() => {
    if (!preparazione) return null
    const { fatture, anteprima, saltate } = preparazione
    return {
      fatture: fatture.filter((f) => f.stato === 'costi').length,
      senzaFornitore: fatture.filter((f) => f.stato === 'senza-fornitore').length,
      riconosciute: anteprima.righe.filter((r) => r.esito === 'costo').length,
      saltate: saltate.length + anteprima.righe.filter((r) => r.esito === 'saltata').length,
      errori: anteprima.righe.filter((r) => r.esito === 'errore').length,
      bolleMancanti: fatture.reduce((n, f) => n + (f.stato === 'costi' ? f.ddt.filter((d) => !d.bolla).length : 0), 0),
    }
  }, [preparazione])

  async function carica() {
    if (!preparazione) return
    setErrore(null)
    setInCorso(true)
    try {
      // Partite IVA dei fornitori riconosciuti dal nome: dalla volta dopo si riconoscono da quella.
      let partiteIva = 0
      const salvati = new Set<string>()
      for (const f of preparazione.fatture) {
        const fornitore = f.abbinamento.fornitore
        if (f.stato !== 'costi' || !fornitore || !f.abbinamento.salvaPartitaIva || salvati.has(fornitore.id)) continue
        salvati.add(fornitore.id)
        if (await salvaPartitaIva(fornitore.id, f.documento.fornitore.partitaIva)) partiteIva++
      }
      const esito = await eseguiCarichi(preparazione.anteprima, new Map())
      setRisultato({ ...esito, partiteIva })
      setPasso('fatto')
    } catch (e) {
      setErrore(`Carico non completato: ${(e as Error).message}`)
    }
    setInCorso(false)
  }

  function ricomincia() {
    setPreparazione(null)
    setDocumenti([])
    setScelte(new Set())
    setErroriFile([])
    setRisultato(null)
    setErrore(null)
    setPasso('file')
  }

  const fornitoriSenzaPartitaIva = (contesto?.fornitori ?? []).filter((f) => f.attivo && !f.partita_iva)
  const daCaricare = preparazione ? preparazione.anteprima.costi.length + preparazione.anteprima.coda.length : 0

  return (
    <>
      <p className="briciole">
        <Link to="/magazzino/carica">Carica bolle e fatture</Link>
      </p>
      <IntestazionePagina titolo="Fattura elettronica" guida="uso/06-magazzino" />

      {errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {errore}
        </p>
      )}

      {passo === 'file' && (
        <section className="scheda scheda--stretta">
          <h2>
            Scegli i file <EtichettaIa conIa={false} />
          </h2>
          <p>
            Il file XML della fattura elettronica del fornitore aggiorna il <strong>costo degli articoli</strong>. Le quantità non
            cambiano: quelle le carica la bolla.
          </p>
          <p>
            Vanno bene il file <strong>.xml</strong>, quello firmato <strong>.xml.p7m</strong> e un archivio <strong>.zip</strong>{' '}
            con più fatture; puoi sceglierne anche più di uno insieme. Il file dei metadati (quello con _MT_ nel nome) e il PDF
            non servono.
          </p>
          <label className="pulsante pulsante--primario scegli-file">
            {inCorso ? 'Lettura in corso' : 'Scegli i file'}
            <input
              type="file"
              multiple
              accept=".xml,.p7m,.zip,application/xml,text/xml,application/pkcs7-mime,application/zip"
              onChange={(e) => void scegliFile(e)}
              disabled={inCorso}
            />
          </label>
          {erroriFile.length > 1 && <ElencoErroriFile errori={erroriFile} />}
          <p className="testo-tenue">
            L'app riconosce il fornitore dalla partita IVA e l'articolo dal codice del fornitore. Se non lo riconosce non crea
            niente: la riga va in <Link to="/magazzino/da-abbinare">Da abbinare</Link>, dove scegli l'articolo giusto o ne crei
            uno nuovo, e la volta dopo lo riconosce da sola. Per ogni articolo vale la fattura più recente e, nella stessa fattura,
            il prezzo più alto.
          </p>
        </section>
      )}

      {passo === 'anteprima' && preparazione && conteggi && (
        <>
          <section className="scheda">
            <h2>Controlla l'anteprima</h2>
            <div className="contatori">
              <div className="contatore">
                <strong>{conteggi.fatture}</strong> {conteggi.fatture === 1 ? 'fattura da caricare' : 'fatture da caricare'}
              </div>
              <div className="contatore">
                <strong>{preparazione.anteprima.costi.length}</strong> costi che cambiano
              </div>
              <div className="contatore">
                <strong>{conteggi.riconosciute}</strong> righe riconosciute
              </div>
              <div className="contatore">
                <strong>{preparazione.anteprima.coda.length}</strong> righe da abbinare
              </div>
              {conteggi.saltate > 0 && (
                <div className="contatore">
                  <strong>{conteggi.saltate}</strong> righe saltate
                </div>
              )}
              {conteggi.errori > 0 && (
                <div className="contatore">
                  <strong>{conteggi.errori}</strong> righe con errori
                </div>
              )}
            </div>
            {erroriFile.length > 0 && <ElencoErroriFile errori={erroriFile} />}
            {conteggi.senzaFornitore > 0 && (
              <p className="messaggio messaggio--avviso">
                {conteggi.senzaFornitore === 1 ? 'Una fattura ha' : `${conteggi.senzaFornitore} fatture hanno`} un fornitore che
                non è nell'elenco: aggiungilo o collegalo qui sotto, altrimenti non si carica.
              </p>
            )}
            {conteggi.bolleMancanti > 0 && (
              <p className="messaggio messaggio--avviso">
                {conteggi.bolleMancanti === 1 ? 'Una bolla della fattura non risulta caricata' : `${conteggi.bolleMancanti} bolle della fattura non risultano caricate`}
                : quella merce non è entrata in magazzino. Le quantità le carica solo la bolla, da{' '}
                <Link to="/magazzino/bolle">Bolle da foto</Link>.
              </p>
            )}
          </section>

          <section className="scheda">
            <h2>Fatture</h2>
            <div className="selezione-fatture">
              <button
                type="button"
                className="pulsante pulsante--secondario"
                onClick={() => void togliScelte()}
                disabled={inCorso || scelte.size === 0}
              >
                Togli dal carico{scelte.size > 0 && ` (${scelte.size})`}
              </button>
              <span className="testo-tenue">
                Spunta le fatture da non caricare, una per una o tutte con la casella in alto. Per riaverle scegli di nuovo i file.
              </span>
            </div>
            <div className="tabella-scorrevole">
              <table className="tabella tabella--compatta">
                <thead>
                  <tr>
                    <th className="colonna-spunta">
                      <input
                        type="checkbox"
                        aria-label="Scegli tutte le fatture"
                        title="Scegli tutte le fatture"
                        checked={scelte.size > 0 && scelte.size === preparazione.fatture.length}
                        onChange={(e) =>
                          setScelte(e.target.checked ? new Set(preparazione.fatture.map((_, i) => i)) : new Set())
                        }
                        disabled={inCorso}
                      />
                    </th>
                    <th>Fornitore</th>
                    <th>Fattura</th>
                    <th className="numero">Imponibile</th>
                    <th className="numero">Righe</th>
                    <th>Bolle</th>
                    <th>Esito</th>
                  </tr>
                </thead>
                <tbody>
                  {preparazione.fatture.map((f, i) => (
                    <tr key={`${f.documento.file}-${i}`} className={scelte.has(i) ? 'riga--selezionata' : undefined}>
                      <td className="colonna-spunta">
                        <input
                          type="checkbox"
                          aria-label={`Scegli la fattura ${f.documento.numero}`}
                          checked={scelte.has(i)}
                          onChange={(e) => scegli(i, e.target.checked)}
                          disabled={inCorso}
                        />
                      </td>
                      <td>
                        <span className="forte">{f.abbinamento.fornitore?.denominazione ?? f.documento.fornitore.denominazione}</span>
                        {f.documento.fornitore.partitaIva && (
                          <span className="sotto">Partita IVA {f.documento.fornitore.partitaIva}</span>
                        )}
                        {f.abbinamento.come === 'partita-iva' && <span className="sotto">Riconosciuto dalla partita IVA</span>}
                        {f.abbinamento.come === 'nome' && (
                          <span className="sotto">
                            Riconosciuto dal nome
                            {f.abbinamento.salvaPartitaIva && ': caricando la fattura la partita IVA si salva nella sua scheda'}
                          </span>
                        )}
                        {f.stato === 'senza-fornitore' && (
                          <SceltaFornitore
                            soggetto={f.documento.fornitore}
                            fornitori={fornitoriSenzaPartitaIva}
                            simile={fornitoreSimile(fornitoriSenzaPartitaIva, f.documento.fornitore.denominazione)}
                            inCorso={inCorso}
                            onAggiungi={() => void aggiornaFornitori(() => aggiungiFornitore(f.documento.fornitore))}
                            onCollega={(id) => void aggiornaFornitori(() => salvaPartitaIva(id, f.documento.fornitore.partitaIva))}
                          />
                        )}
                      </td>
                      <td>
                        <span className="non-a-capo">
                          {etichettaTipo(f.documento.tipo)} {f.documento.numero}
                        </span>
                        <span className="sotto">del {dataInTesto(f.documento.data)}</span>
                        <span className="sotto testo-tenue">{f.documento.file}</span>
                      </td>
                      <td className="numero">{euro(f.documento.imponibile ?? f.documento.totale)}</td>
                      <td className="numero">
                        {f.stato === 'costi' ? f.righe : f.documento.righe.length}
                        {f.saltate > 0 && <span className="sotto">{f.saltate} saltate</span>}
                      </td>
                      <td>
                        {f.stato !== 'costi' && f.stato !== 'senza-fornitore' ? null : f.ddt.length === 0 ? (
                          <span className="testo-tenue">Nessuna indicata</span>
                        ) : (
                          <>
                            {f.ddt.length === 1 ? '1 bolla' : `${f.ddt.length} bolle`}
                            {f.ddt.some((d) => d.bolla) && (
                              <span className="sotto">{f.ddt.filter((d) => d.bolla).length} caricate</span>
                            )}
                            {f.ddt.some((d) => !d.bolla) && (
                              <span className="sotto sotto--avviso">{f.ddt.filter((d) => !d.bolla).length} non trovate</span>
                            )}
                          </>
                        )}
                      </td>
                      <td>
                        <EsitoFattura fattura={f} />
                        {f.giaCaricata && (
                          <span className="sotto">Già caricata in passato: le righe da abbinare non si ripetono.</span>
                        )}
                        {f.avvisi.map((a) => (
                          <span key={a} className="sotto sotto--avviso">
                            {a}
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {preparazione.fatture.some((f) => f.ddt.length > 0) && (
            <section className="scheda">
              <h2>Bolle della fattura</h2>
              <p className="testo-tenue">
                La bolla è l'unica fonte delle quantità: la fattura non le carica. Se una bolla non risulta caricata, caricala da{' '}
                <Link to="/magazzino/bolle">Bolle da foto</Link>.
              </p>
              <div className="tabella-scorrevole">
                <table className="tabella tabella--compatta">
                  <thead>
                    <tr>
                      <th>Fornitore</th>
                      <th>Bolla</th>
                      <th>Riferimento</th>
                      <th className="numero">Righe</th>
                      <th>Nell'app</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preparazione.fatture.flatMap((f, i) =>
                      f.ddt.map((d) => (
                        <tr key={`${i}-${d.ddt.numero}-${d.ddt.data}`}>
                          <td>{f.abbinamento.fornitore?.denominazione ?? f.documento.fornitore.denominazione}</td>
                          <td className="non-a-capo">
                            {d.ddt.numero}
                            {d.ddt.data && ` del ${dataInTesto(d.ddt.data)}`}
                          </td>
                          <td>{d.ordini.join(', ')}</td>
                          <td className="numero">{d.righe}</td>
                          <td>
                            <EsitoBolla stato={d} conFornitore={!!f.abbinamento.fornitore} />
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {preparazione.anteprima.costi.length > 0 && (
            <section className="scheda">
              <h2>Costi</h2>
              <TabellaCosti costi={preparazione.anteprima.costi} />
            </section>
          )}

          <section className="scheda">
            <h2>Righe</h2>
            {preparazione.anteprima.righe.length === 0 ? (
              <p className="testo-tenue">Nessuna riga da caricare.</p>
            ) : (
              <TabellaRigheCarico
                righe={preparazione.anteprima.righe}
                intestazione="Nella fattura"
                legendaFattura
                etichetta={(r) => {
                  const o = preparazione.origini[r.numero - 2]
                  const f = preparazione.fatture[preparazione.indiciCaricate[o.fattura]]
                  return (
                    <>
                      {f.documento.numero}
                      <span className="sotto">riga {o.riga.numero}</span>
                    </>
                  )
                }}
                dettaglio={(r) => {
                  const o = preparazione.origini[r.numero - 2]
                  if (r.esito !== 'da-abbinare') return null
                  return (
                    <>
                      <span className="sotto testo-tenue">{COME_CODICE[o.codice.come]}</span>
                      {o.codice.come !== 'codice-articolo' && o.codice.come !== 'nessuno' && (
                        <span className="sotto testo-tenue">Nella fattura: {o.riga.descrizione.replace(/\s+/g, ' ').trim()}</span>
                      )}
                    </>
                  )
                }}
              />
            )}

            {preparazione.saltate.length > 0 && (
              <details className="anteprima-extra">
                <summary>Righe saltate perché non sono materiale ({preparazione.saltate.length})</summary>
                <div className="tabella-scorrevole">
                  <table className="tabella tabella--compatta">
                    <thead>
                      <tr>
                        <th>Riga</th>
                        <th>Nella fattura</th>
                        <th className="numero">Importo</th>
                        <th>Perché</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preparazione.saltate.map((s) => {
                        const f = preparazione.fatture[preparazione.indiciCaricate[s.fattura]]
                        return (
                          <tr key={`${s.fattura}-${s.riga.numero}`}>
                            <td className="non-a-capo">
                              {f.documento.numero}
                              <span className="sotto">riga {s.riga.numero}</span>
                            </td>
                            <td>{s.riga.descrizione.replace(/\s+/g, ' ').trim() || <span className="testo-tenue">Vuota</span>}</td>
                            <td className="numero">{s.riga.prezzoTotale === 0 ? '' : euro(s.riga.prezzoTotale)}</td>
                            <td>{MOTIVI_SALTO[s.motivo]}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </details>
            )}

            {conteggi.errori > 0 && (
              <p className="messaggio messaggio--avviso">Le righe con errori non si caricano: le altre sì.</p>
            )}
            {daCaricare === 0 && conteggi.fatture > 0 && (
              <p className="messaggio messaggio--ok">
                Niente da caricare: i costi sono già aggiornati e non ci sono righe nuove da abbinare.
              </p>
            )}
            <div className="azioni">
              <button type="button" className="pulsante pulsante--secondario" onClick={ricomincia} disabled={inCorso}>
                Cambia file
              </button>
              <button type="button" className="pulsante pulsante--primario" onClick={() => void carica()} disabled={inCorso || daCaricare === 0}>
                {inCorso ? 'Carico in corso' : 'Carica'}
              </button>
            </div>
          </section>
        </>
      )}

      {passo === 'fatto' && risultato && (
        <section className="scheda scheda--stretta">
          <h2>Fattura caricata</h2>
          <p>
            Costi aggiornati: <strong>{risultato.costi}</strong>. Righe nuove da abbinare: <strong>{risultato.coda}</strong>.
            {risultato.partiteIva > 0 && (
              <>
                {' '}
                Partite IVA salvate nella scheda del fornitore: <strong>{risultato.partiteIva}</strong>.
              </>
            )}
          </p>
          {risultato.coda > 0 && (
            <p>
              Le righe da abbinare aspettano in <Link to="/magazzino/da-abbinare">Da abbinare</Link>: abbinandole il costo
              dell'articolo si aggiorna e la volta dopo si riconoscono da sole.
            </p>
          )}
          <div className="azioni">
            {risultato.coda > 0 ? (
              <Link to="/magazzino/da-abbinare" className="pulsante pulsante--primario">
                Abbina le righe
              </Link>
            ) : (
              <Link to="/magazzino" className="pulsante pulsante--primario">
                Torna al magazzino
              </Link>
            )}
            <button type="button" className="pulsante pulsante--secondario" onClick={ricomincia}>
              Carica altre fatture
            </button>
          </div>
        </section>
      )}
    </>
  )
}

function ElencoErroriFile({ errori }: { errori: ErroreFile[] }) {
  return (
    <div className="messaggio messaggio--errore">
      {errori.length === 1 ? 'Un file non si carica:' : `${errori.length} file non si caricano:`}
      <ul>
        {errori.map((e) => (
          <li key={`${e.nome}-${e.errore}`}>
            <strong>{e.nome}</strong>: {e.errore}.
          </li>
        ))}
      </ul>
    </div>
  )
}

function EsitoFattura({ fattura }: { fattura: FatturaLetta }) {
  switch (fattura.stato) {
    case 'costi':
      return <span className="etichetta etichetta--ok">Si carica</span>
    case 'nota-credito':
      return <span className="etichetta">Nota di credito: i costi non cambiano</span>
    case 'altro-tipo':
      return <span className="etichetta">{etichettaTipo(fattura.documento.tipo)}: i costi non cambiano</span>
    case 'doppione':
      return <span className="etichetta">Già nei file scelti: si salta</span>
    default:
      return <span className="etichetta etichetta--attesa">Fornitore da aggiungere</span>
  }
}

function EsitoBolla({ stato, conFornitore }: { stato: StatoDdt; conFornitore: boolean }) {
  if (!conFornitore) return <span className="testo-tenue">Fornitore da aggiungere</span>
  if (!stato.bolla) return <span className="etichetta etichetta--attesa">Non trovata</span>
  const dove =
    stato.bolla.destinazione === 'lavoro' && stato.bolla.lavoro
      ? `consegnata in cantiere (${[stato.bolla.lavoro.codice, stato.bolla.lavoro.titolo].filter(Boolean).join(' ')})`
      : 'in magazzino'
  return (
    <>
      <span className="etichetta etichetta--ok">Caricata</span>
      <span className="sotto">
        Bolla {stato.bolla.numero} {dove}
      </span>
      {stato.dataDiversa && (
        <span className="sotto sotto--avviso">Nell'app ha la data {dataInTesto(stato.bolla.data)}: controlla che sia la stessa.</span>
      )}
    </>
  )
}

interface PropsScelta {
  soggetto: SoggettoFattura
  fornitori: FornitoreElenco[]
  /** Fornitore dell'elenco con un nome simile: già scelto, ma si collega solo premendo Collega. */
  simile: FornitoreElenco | null
  inCorso: boolean
  onAggiungi: () => void
  onCollega: (id: string) => void
}

/** Fornitore della fattura che non è nell'elenco: si aggiunge, o si collega a uno dell'elenco che non ha la partita IVA. */
function SceltaFornitore({ soggetto, fornitori, simile, inCorso, onAggiungi, onCollega }: PropsScelta) {
  const [scelto, setScelto] = useState(soggetto.partitaIva ? (simile?.id ?? '') : '')
  return (
    <div className="scelta-fornitore">
      <span className="sotto sotto--avviso">
        {simile && soggetto.partitaIva
          ? `Forse è ${simile.denominazione} dell'elenco: se è lui premi Collega, la partita IVA si salva nella sua scheda.`
          : "Non è nell'elenco dei fornitori."}
      </span>
      <button type="button" className="collegamento" disabled={inCorso || !soggetto.denominazione} onClick={onAggiungi}>
        Aggiungi ai fornitori
      </button>
      {soggetto.partitaIva && fornitori.length > 0 && (
        <span className="scelta-fornitore__collega">
          <select aria-label="Fornitore dell'elenco" value={scelto} onChange={(e) => setScelto(e.target.value)} disabled={inCorso}>
            <option value="">Oppure è questo fornitore</option>
            {fornitori.map((f) => (
              <option key={f.id} value={f.id}>
                {f.denominazione}
              </option>
            ))}
          </select>
          <button type="button" className="collegamento" disabled={inCorso || !scelto} onClick={() => onCollega(scelto)}>
            Collega
          </button>
        </span>
      )}
    </div>
  )
}

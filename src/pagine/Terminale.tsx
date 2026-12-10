import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Marchio } from '../componenti/Marchio'
import { useAccesso } from '../lib/auth'
import {
  aggiungiLettura,
  arrotonda,
  caricaLavori,
  caricaPersone,
  cercaArticoli,
  cercaCodice,
  ETICHETTE_TIPO,
  filtraLavori,
  leggiBozza,
  nomePersona,
  nuovaBozza,
  pulisciCodice,
  registraOperazione,
  salvaBozza,
  testoDestinazione,
  unitaIntera,
  type ArticoloLetto,
  type Bozza,
  type LavoroTerminale,
  type PersonaTerminale,
  type RigaLetta,
  type TipoOperazione,
} from '../lib/terminale'
import { leggiNumero, numeroInTesto } from '../lib/articoli'

type Cambio = 'persona' | 'tipo' | 'lavoro' | null
type Messaggio = { tipo: 'ok' | 'errore' | 'avviso'; testo: string } | null
type Fatto = { bozza: Bozza; righe: number; giaRegistrata: boolean }

/** Dopo quanto la schermata "Fatto" torna da sola alla scelta della persona, per il tecnico che arriva dopo. */
const RITORNO_DOPO_MS = 45_000

function vibra(schema: number | number[]) {
  try {
    navigator.vibrate?.(schema)
  } catch {
    // Non tutti i browser lo permettono.
  }
}

/**
 * Schermata del terminale TC22 (ruolo magazzino; l'ufficio la apre da /terminale per provarla o registrare dal banco):
 * chi sei, uscita o rientro, per quale lavoro, letture delle etichette con le quantità, conferma.
 */
export function Terminale() {
  const { accesso, esci } = useAccesso()
  const ufficio = accesso.stato === 'collegato' && accesso.profilo?.ruolo === 'ufficio'

  const [bozza, setBozza] = useState<Bozza>(() => leggiBozza() ?? nuovaBozza())
  const [ripresa] = useState(() => (bozza.righe.length > 0 ? bozza.righe.length : 0))
  const [cambio, setCambio] = useState<Cambio>(null)
  const [fatto, setFatto] = useState<Fatto | null>(null)
  const [persone, setPersone] = useState<PersonaTerminale[] | null>(null)
  const [lavori, setLavori] = useState<LavoroTerminale[] | null>(null)
  const [erroreCarica, setErroreCarica] = useState<string | null>(null)

  useEffect(() => salvaBozza(bozza), [bozza])

  const caricaElenchi = useCallback(() => {
    setErroreCarica(null)
    Promise.all([caricaPersone(), caricaLavori()]).then(
      ([p, l]) => {
        setPersone(p)
        setLavori(l)
      },
      (e: Error) => setErroreCarica(e.message),
    )
  }, [])

  useEffect(caricaElenchi, [caricaElenchi])

  // Dopo una registrazione si torna da soli all'inizio.
  useEffect(() => {
    if (!fatto) return
    const t = setTimeout(() => {
      setFatto(null)
      setBozza(nuovaBozza())
    }, RITORNO_DOPO_MS)
    return () => clearTimeout(t)
  }, [fatto])

  const passo: Cambio | 'letture' =
    cambio ?? (!bozza.persona ? 'persona' : !bozza.tipo ? 'tipo' : !bozza.destinazione ? 'lavoro' : 'letture')

  function ricomincia(persona: PersonaTerminale | null) {
    setFatto(null)
    setCambio(null)
    setBozza(nuovaBozza(persona))
  }

  let contenuto
  if (fatto) {
    contenuto = <PassoFatto fatto={fatto} onAltra={() => ricomincia(fatto.bozza.persona)} onFine={() => ricomincia(null)} />
  } else if (erroreCarica && (!persone || !lavori)) {
    contenuto = (
      <div className="terminale__passo">
        <p className="messaggio messaggio--errore">Non riesco a leggere persone e lavori: {erroreCarica}</p>
        <button type="button" className="pulsante pulsante--primario terminale__grande" onClick={caricaElenchi}>
          Riprova
        </button>
      </div>
    )
  } else if (passo === 'persona') {
    contenuto = (
      <PassoPersona
        persone={persone}
        onScegli={(p) => {
          setBozza((b) => ({ ...b, persona: p }))
          setCambio(null)
        }}
      />
    )
  } else if (passo === 'tipo') {
    contenuto = (
      <PassoTipo
        onScegli={(t) => {
          setBozza((b) => ({ ...b, tipo: t }))
          setCambio(null)
        }}
      />
    )
  } else if (passo === 'lavoro') {
    contenuto = (
      <PassoLavoro
        lavori={lavori}
        tipo={bozza.tipo ?? 'uscita'}
        onAggiorna={() => caricaLavori().then(setLavori, (e: Error) => setErroreCarica(e.message))}
        onScegli={(destinazione) => {
          setBozza((b) => ({ ...b, destinazione }))
          setCambio(null)
        }}
      />
    )
  } else {
    contenuto = (
      <PassoLetture
        bozza={bozza}
        ripresa={ripresa}
        onRighe={(aggiorna) => setBozza((b) => ({ ...b, righe: aggiorna(b.righe) }))}
        onAnnulla={() => ricomincia(null)}
        onRegistrata={(esito) => {
          setFatto({ bozza, ...esito })
          setBozza(nuovaBozza())
        }}
      />
    )
  }

  return (
    <div className="terminale">
      <header className="terminale__testa">
        <Marchio chiaro={false} />
        <div className="terminale__servizio">
          {ufficio && (
            <Link to="/magazzino" className="collegamento">
              Torna al gestionale
            </Link>
          )}
          <button type="button" className="collegamento" onClick={() => void esci()}>
            Esci
          </button>
        </div>
      </header>

      {!fatto && bozza.persona && (
        <div className="terminale__riepilogo" aria-label="Operazione in corso">
          <VoceRiepilogo
            etichetta="Chi"
            valore={nomePersona(bozza.persona)}
            attiva={passo === 'persona'}
            onCambia={() => setCambio('persona')}
          />
          {bozza.tipo && (
            <VoceRiepilogo
              etichetta="Cosa"
              valore={ETICHETTE_TIPO[bozza.tipo]}
              attiva={passo === 'tipo'}
              onCambia={() => setCambio('tipo')}
            />
          )}
          {bozza.destinazione && (
            <VoceRiepilogo
              etichetta="Lavoro"
              valore={testoDestinazione(bozza.destinazione)}
              attiva={passo === 'lavoro'}
              onCambia={() => setCambio('lavoro')}
            />
          )}
          {cambio && (
            <button type="button" className="collegamento" onClick={() => setCambio(null)}>
              Lascia com'era
            </button>
          )}
        </div>
      )}

      <main className="terminale__contenuto">{contenuto}</main>
    </div>
  )
}

function VoceRiepilogo(props: { etichetta: string; valore: string; attiva: boolean; onCambia: () => void }) {
  return (
    <button
      type="button"
      className={props.attiva ? 'terminale__voce terminale__voce--attiva' : 'terminale__voce'}
      onClick={props.onCambia}
    >
      <span className="terminale__voce-etichetta">{props.etichetta}</span>
      <span className="terminale__voce-valore">{props.valore}</span>
    </button>
  )
}

// ---------------------------------------------------------------------------
// Passi
// ---------------------------------------------------------------------------

function PassoPersona({ persone, onScegli }: { persone: PersonaTerminale[] | null; onScegli: (p: PersonaTerminale) => void }) {
  return (
    <div className="terminale__passo">
      <h1>Chi sei?</h1>
      {!persone ? (
        <p className="testo-tenue">Caricamento in corso</p>
      ) : persone.length === 0 ? (
        <p className="messaggio messaggio--avviso">Nessuna persona attiva: l'ufficio la aggiunge da Ore e personale.</p>
      ) : (
        <div className="terminale__griglia">
          {persone.map((p) => (
            <button key={p.id} type="button" className="terminale__scelta" onClick={() => onScegli(p)}>
              {nomePersona(p)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function PassoTipo({ onScegli }: { onScegli: (t: TipoOperazione) => void }) {
  return (
    <div className="terminale__passo">
      <h1>Cosa fai?</h1>
      <div className="terminale__tipi">
        <button type="button" className="terminale__tipo terminale__tipo--uscita" onClick={() => onScegli('uscita')}>
          <strong>Uscita</strong>
          <span>Prendo materiale dal magazzino</span>
        </button>
        <button type="button" className="terminale__tipo terminale__tipo--rientro" onClick={() => onScegli('rientro')}>
          <strong>Rientro</strong>
          <span>Riporto in magazzino materiale non usato</span>
        </button>
      </div>
    </div>
  )
}

function PassoLavoro(props: {
  lavori: LavoroTerminale[] | null
  tipo: TipoOperazione
  onAggiorna: () => void
  onScegli: (d: { lavoro: LavoroTerminale } | { nome: string }) => void
}) {
  const [ricerca, setRicerca] = useState('')
  const [scriviNome, setScriviNome] = useState(false)
  const [nome, setNome] = useState('')
  const trovati = props.lavori ? filtraLavori(props.lavori, ricerca) : null

  if (scriviNome) {
    const valido = nome.trim().length >= 2
    return (
      <form
        className="terminale__passo"
        onSubmit={(e) => {
          e.preventDefault()
          if (valido) props.onScegli({ nome: nome.trim().replace(/\s+/g, ' ') })
        }}
      >
        <h1>Scrivi il cantiere</h1>
        <p>Cliente, via o comune: quello che serve all'ufficio per capire il lavoro. Lo assegnerà l'ufficio.</p>
        <label className="campo">
          Nome del cantiere
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={200} autoFocus autoComplete="off" />
        </label>
        <button type="submit" className="pulsante pulsante--primario terminale__grande" disabled={!valido}>
          Continua
        </button>
        <button type="button" className="pulsante pulsante--secondario" onClick={() => setScriviNome(false)}>
          Torna all'elenco dei lavori
        </button>
      </form>
    )
  }

  return (
    <div className="terminale__passo">
      <h1>{props.tipo === 'uscita' ? 'Per quale lavoro?' : 'Da quale lavoro?'}</h1>
      <label className="campo">
        Cerca cliente, via, comune
        <input
          value={ricerca}
          onChange={(e) => setRicerca(e.target.value)}
          type="search"
          autoComplete="off"
          placeholder="Per esempio Tesori o Sirolo"
        />
      </label>
      {!trovati ? (
        <p className="testo-tenue">Caricamento in corso</p>
      ) : (
        <>
          {trovati.length === 0 && (
            <p className="messaggio messaggio--avviso">
              {ricerca ? 'Nessun lavoro accettato o in corso con queste parole.' : 'Nessun lavoro accettato o in corso.'}
            </p>
          )}
          <ul className="terminale__lavori">
            {trovati.map((l) => (
              <li key={l.id}>
                <button type="button" className="terminale__lavoro" onClick={() => props.onScegli({ lavoro: l })}>
                  <strong>{l.cliente}</strong>
                  <span>{l.titolo}</span>
                  <span className="testo-tenue">
                    {[l.indirizzo, l.comune].filter(Boolean).join(', ')}
                    {l.codice ? ` · ${l.codice}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="pulsante pulsante--secondario terminale__grande" onClick={() => setScriviNome(true)}>
        Non lo trovo: scrivo il nome
      </button>
      <button type="button" className="collegamento" onClick={props.onAggiorna}>
        Aggiorna l'elenco dei lavori
      </button>
    </div>
  )
}

function PassoLetture(props: {
  bozza: Bozza
  ripresa: number
  onRighe: (aggiorna: (righe: RigaLetta[]) => RigaLetta[]) => void
  onAnnulla: () => void
  onRegistrata: (esito: { righe: number; giaRegistrata: boolean }) => void
}) {
  const { bozza, onRighe } = props
  const tipo = bozza.tipo ?? 'uscita'
  const [lettura, setLettura] = useState('')
  const [messaggio, setMessaggio] = useState<Messaggio>(
    props.ripresa > 0 ? { tipo: 'avviso', testo: `Ripresa l'operazione lasciata a metà: ${props.ripresa} articoli già letti.` } : null,
  )
  const [scelta, setScelta] = useState<ArticoloLetto[] | null>(null)
  const [pannello, setPannello] = useState<'nome' | 'codice' | null>(null)
  const [modifica, setModifica] = useState<string | null>(null)
  const [conferma, setConferma] = useState<'annulla' | null>(null)
  const [salvataggio, setSalvataggio] = useState(false)
  const lettore = useRef<HTMLInputElement>(null)
  const coda = useRef<Promise<void>>(Promise.resolve())
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const aggiungi = useCallback(
    (articolo: ArticoloLetto) => {
      onRighe((righe) => aggiungiLettura(righe, articolo))
      setMessaggio({ tipo: 'ok', testo: `Letto: ${articolo.descrizione}` })
      vibra(40)
    },
    [onRighe],
  )

  // Le letture si cercano una alla volta, nell'ordine in cui arrivano.
  const leggi = useCallback(
    (testo: string) => {
      const codice = pulisciCodice(testo)
      if (!codice) return
      coda.current = coda.current.then(async () => {
        try {
          const esito = await cercaCodice(codice)
          if (esito.tipo === 'articolo') aggiungi(esito.articolo)
          else if (esito.tipo === 'scelta') {
            setScelta(esito.articoli)
            setMessaggio({ tipo: 'avviso', testo: `Il codice ${codice} corrisponde a più articoli: scegli quello giusto.` })
          } else if (esito.tipo === 'attrezzatura') {
            setMessaggio({
              tipo: 'avviso',
              testo: `${esito.codice} è un'attrezzatura (${esito.descrizione}): i prestiti dal terminale arrivano a breve, per ora si segnano in ufficio.`,
            })
            vibra([80, 60, 80])
          } else if (esito.tipo === 'lavorazione') {
            setMessaggio({ tipo: 'errore', testo: `${esito.codice} è una lavorazione, non un materiale: non esce dal magazzino.` })
            vibra([80, 60, 80])
          } else {
            setMessaggio({
              tipo: 'errore',
              testo: `Codice ${esito.codice} non trovato. Cerca l'articolo per nome, oppure mettilo da parte per l'ufficio.`,
            })
            vibra([120, 60, 120])
          }
        } catch (e) {
          setMessaggio({ tipo: 'errore', testo: `Non riesco a cercare il codice ${codice}: controlla il Wi-Fi. ${(e as Error).message}` })
          vibra([120, 60, 120])
        }
      })
    },
    [aggiungi],
  )

  // Il lettore scrive il codice come una tastiera: l'Invio può arrivare o no, quindi si legge anche dopo una breve pausa.
  const buffer = useRef('')
  function chiudiLettura() {
    if (timer.current) clearTimeout(timer.current)
    const valore = buffer.current
    buffer.current = ''
    setLettura('')
    leggi(valore)
  }
  function cambiaLettura(valore: string) {
    buffer.current = valore
    setLettura(valore)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(chiudiLettura, 250)
  }
  const ultime = useRef({ cambiaLettura, chiudiLettura })
  ultime.current = { cambiaLettura, chiudiLettura }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  // Il campo del lettore resta sempre pronto: dopo un tocco su un pulsante il cursore ci torna da solo. Se una lettura
  // arriva mentre il cursore non è in nessun campo, i caratteri si raccolgono lo stesso.
  const inPausa = pannello !== null || modifica !== null || scelta !== null || conferma !== null || salvataggio
  useEffect(() => {
    if (inPausa) return
    const scrivibile = (el: EventTarget | Element | null) =>
      el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement
    const rimettiFuoco = () => {
      setTimeout(() => {
        const attivo = document.activeElement
        if (!scrivibile(attivo) || attivo === lettore.current) lettore.current?.focus({ preventScroll: true })
      }, 0)
    }
    const tasto = (e: KeyboardEvent) => {
      if (scrivibile(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Enter') {
        if (buffer.current) {
          e.preventDefault()
          ultime.current.chiudiLettura()
        }
        return
      }
      if (e.key.length !== 1 || (e.key === ' ' && !buffer.current)) return
      e.preventDefault()
      ultime.current.cambiaLettura(buffer.current + e.key)
      lettore.current?.focus({ preventScroll: true })
    }
    rimettiFuoco()
    document.addEventListener('pointerup', rimettiFuoco)
    document.addEventListener('keydown', tasto)
    window.addEventListener('focus', rimettiFuoco)
    return () => {
      document.removeEventListener('pointerup', rimettiFuoco)
      document.removeEventListener('keydown', tasto)
      window.removeEventListener('focus', rimettiFuoco)
    }
  }, [inPausa])

  const pezzi = bozza.righe.length
  const quantitaValide = bozza.righe.every((r) => r.quantita > 0)

  async function registra() {
    setSalvataggio(true)
    setMessaggio(null)
    try {
      const esito = await registraOperazione(bozza)
      props.onRegistrata(esito)
    } catch (e) {
      const testo = (e as Error).message
      const rete = /fetch|network|rete|load failed/i.test(testo)
      setMessaggio({
        tipo: 'errore',
        testo: rete
          ? 'Non riesco a registrare: controlla il Wi-Fi e riprova. Le letture restano qui e non verranno registrate due volte.'
          : `Non registrato: ${testo}`,
      })
      vibra([120, 60, 120])
    } finally {
      setSalvataggio(false)
    }
  }

  return (
    <div className="terminale__passo">
      <h1>{tipo === 'uscita' ? 'Leggi il materiale che prendi' : 'Leggi il materiale che riporti'}</h1>

      <label className="terminale__lettore">
        <span>Lettore pronto: punta l'etichetta e premi il tasto giallo</span>
        <input
          ref={lettore}
          value={lettura}
          autoFocus
          inputMode="none"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Codice letto"
          onChange={(e) => cambiaLettura(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Tab') {
              e.preventDefault()
              chiudiLettura()
            }
          }}
        />
      </label>

      {messaggio && (
        <p className={`messaggio messaggio--${messaggio.tipo} terminale__messaggio`} role="status" aria-live="polite">
          {messaggio.testo}
        </p>
      )}

      {scelta && (
        <div className="terminale__pannello">
          <strong>Quale articolo?</strong>
          {scelta.map((a) => (
            <button
              key={a.id}
              type="button"
              className="terminale__risultato"
              onClick={() => {
                aggiungi(a)
                setScelta(null)
              }}
            >
              <span>{a.descrizione}</span>
              <span className="codice">{a.codice}</span>
            </button>
          ))}
          <button type="button" className="pulsante pulsante--secondario" onClick={() => setScelta(null)}>
            Nessuno di questi
          </button>
        </div>
      )}

      {pannello === 'nome' && <CercaPerNome onScegli={(a) => aggiungi(a)} onChiudi={() => setPannello(null)} />}
      {pannello === 'codice' && (
        <ScriviCodice
          onCodice={(c) => {
            leggi(c)
            setPannello(null)
          }}
          onChiudi={() => setPannello(null)}
        />
      )}
      {!pannello && (
        <div className="terminale__azioni-lettura">
          <button type="button" className="pulsante pulsante--secondario" onClick={() => setPannello('nome')}>
            Cerca per nome
          </button>
          <button type="button" className="pulsante pulsante--secondario" onClick={() => setPannello('codice')}>
            Scrivi il codice
          </button>
        </div>
      )}

      {pezzi === 0 ? (
        <p className="terminale__vuoto">Nessun articolo letto.</p>
      ) : (
        <ul className="terminale__righe" aria-label="Articoli letti">
          {bozza.righe.map((r) => (
            <RigaTerminale
              key={r.id}
              riga={r}
              inModifica={modifica === r.id}
              onModifica={(apri) => setModifica(apri ? r.id : null)}
              onQuantita={(q) => onRighe((righe) => righe.map((x) => (x.id === r.id ? { ...x, quantita: q } : x)))}
              onTogli={() => onRighe((righe) => righe.filter((x) => x.id !== r.id))}
            />
          ))}
        </ul>
      )}

      {conferma === 'annulla' ? (
        <div className="terminale__pannello terminale__pannello--avviso">
          <strong>Annullare tutto?</strong>
          <span>Le letture si perdono e non si registra niente.</span>
          <div className="terminale__azioni-lettura">
            <button type="button" className="pulsante pulsante--primario" onClick={props.onAnnulla}>
              Sì, annulla
            </button>
            <button type="button" className="pulsante pulsante--secondario" onClick={() => setConferma(null)}>
              No, continua
            </button>
          </div>
        </div>
      ) : (
        <div className="terminale__fondo">
          <button
            type="button"
            className="pulsante pulsante--primario terminale__grande"
            disabled={pezzi === 0 || !quantitaValide || salvataggio || modifica !== null}
            onClick={() => void registra()}
          >
            {salvataggio
              ? 'Registrazione in corso'
              : `Registra ${tipo === 'uscita' ? "l'uscita" : 'il rientro'}${pezzi > 0 ? ` (${pezzi} ${pezzi === 1 ? 'articolo' : 'articoli'})` : ''}`}
          </button>
          <button type="button" className="collegamento" onClick={() => setConferma('annulla')} disabled={salvataggio}>
            Annulla tutto
          </button>
        </div>
      )}
    </div>
  )
}

function RigaTerminale(props: {
  riga: RigaLetta
  inModifica: boolean
  onModifica: (apri: boolean) => void
  onQuantita: (q: number) => void
  onTogli: () => void
}) {
  const { riga } = props
  const intera = unitaIntera(riga.unita)
  const [testo, setTesto] = useState('')
  const valore = leggiNumero(testo, false)
  const valida = valore !== null && Number.isFinite(valore) && valore > 0 && valore <= 100000 && (!intera || Number.isInteger(valore))

  return (
    <li className="terminale__riga">
      <div className="terminale__riga-testo">
        <span>{riga.descrizione}</span>
        <span className="codice">{riga.codice}</span>
      </div>
      {props.inModifica ? (
        <form
          className="terminale__quantita"
          onSubmit={(e) => {
            e.preventDefault()
            if (!valida || valore === null) return
            props.onQuantita(arrotonda(valore))
            props.onModifica(false)
          }}
        >
          <input
            value={testo}
            onChange={(e) => setTesto(e.target.value)}
            inputMode="decimal"
            autoFocus
            aria-label={`Quantità di ${riga.descrizione}`}
          />
          <span>{riga.unita}</span>
          <button type="submit" className="pulsante pulsante--primario" disabled={!valida}>
            OK
          </button>
          <button type="button" className="collegamento" onClick={() => props.onModifica(false)}>
            Annulla
          </button>
          {testo && !valida && (
            <small className="sotto sotto--avviso">{intera ? 'Scrivi un numero intero maggiore di zero.' : 'Scrivi un numero maggiore di zero.'}</small>
          )}
        </form>
      ) : (
        <div className="terminale__quantita">
          <button
            type="button"
            className="pulsante pulsante--secondario pulsante--icona"
            aria-label="Uno in meno"
            disabled={riga.quantita <= 1}
            onClick={() => props.onQuantita(arrotonda(riga.quantita - 1))}
          >
            −
          </button>
          <button
            type="button"
            className="terminale__numero"
            aria-label={`Quantità ${numeroInTesto(riga.quantita, 0, 3)} ${riga.unita}: tocca per scriverla`}
            onClick={() => {
              setTesto(numeroInTesto(riga.quantita, 0, 3))
              props.onModifica(true)
            }}
          >
            {numeroInTesto(riga.quantita, 0, 3)} <small>{riga.unita}</small>
          </button>
          <button
            type="button"
            className="pulsante pulsante--secondario pulsante--icona"
            aria-label="Uno in più"
            onClick={() => props.onQuantita(arrotonda(riga.quantita + 1))}
          >
            +
          </button>
          <button type="button" className="collegamento terminale__togli" onClick={props.onTogli}>
            Togli
          </button>
        </div>
      )}
    </li>
  )
}

function CercaPerNome({ onScegli, onChiudi }: { onScegli: (a: ArticoloLetto) => void; onChiudi: () => void }) {
  const [testo, setTesto] = useState('')
  const [risultati, setRisultati] = useState<ArticoloLetto[] | null>(null)
  const [errore, setErrore] = useState<string | null>(null)
  const [aggiunti, setAggiunti] = useState<string[]>([])

  useEffect(() => {
    if (testo.trim().length < 2) {
      setRisultati(null)
      return
    }
    let attivo = true
    const t = setTimeout(() => {
      cercaArticoli(testo).then(
        (r) => {
          if (!attivo) return
          setRisultati(r)
          setErrore(null)
        },
        (e: Error) => attivo && setErrore(e.message),
      )
    }, 300)
    return () => {
      attivo = false
      clearTimeout(t)
    }
  }, [testo])

  return (
    <div className="terminale__pannello">
      <label className="campo">
        Cerca l'articolo per nome
        <input value={testo} onChange={(e) => setTesto(e.target.value)} type="search" autoFocus autoComplete="off" placeholder="Per esempio raccordo 3/4" />
      </label>
      {errore && <p className="messaggio messaggio--errore">Ricerca non riuscita: {errore}</p>}
      {risultati && risultati.length === 0 && <p className="testo-tenue">Nessun articolo con queste parole.</p>}
      {risultati?.map((a) => (
        <button
          key={a.id}
          type="button"
          className="terminale__risultato"
          onClick={() => {
            onScegli(a)
            setAggiunti((x) => [...x, a.id])
          }}
        >
          <span>{a.descrizione}</span>
          <span className="codice">
            {a.codice}
            {aggiunti.includes(a.id) ? ' · aggiunto' : ''}
          </span>
        </button>
      ))}
      <button type="button" className="pulsante pulsante--secondario" onClick={onChiudi}>
        Torna al lettore
      </button>
    </div>
  )
}

function ScriviCodice({ onCodice, onChiudi }: { onCodice: (c: string) => void; onChiudi: () => void }) {
  const [codice, setCodice] = useState('')
  return (
    <form
      className="terminale__pannello"
      onSubmit={(e) => {
        e.preventDefault()
        if (codice.trim()) onCodice(codice)
      }}
    >
      <label className="campo">
        Codice dell'etichetta
        <input value={codice} onChange={(e) => setCodice(e.target.value)} autoFocus autoComplete="off" inputMode="text" />
      </label>
      <div className="terminale__azioni-lettura">
        <button type="submit" className="pulsante pulsante--primario" disabled={!codice.trim()}>
          Aggiungi
        </button>
        <button type="button" className="pulsante pulsante--secondario" onClick={onChiudi}>
          Torna al lettore
        </button>
      </div>
    </form>
  )
}

function PassoFatto({ fatto, onAltra, onFine }: { fatto: Fatto; onAltra: () => void; onFine: () => void }) {
  const { bozza } = fatto
  const titolo = bozza.tipo === 'rientro' ? 'Rientro registrato' : 'Uscita registrata'
  return (
    <div className="terminale__passo terminale__fatto">
      <h1>{fatto.giaRegistrata ? 'Era già registrata' : titolo}</h1>
      <p className="messaggio messaggio--ok">
        {fatto.giaRegistrata
          ? 'Questa operazione risultava già registrata: non è stata ripetuta.'
          : `${fatto.righe} ${fatto.righe === 1 ? 'articolo' : 'articoli'}${bozza.destinazione ? ` per ${testoDestinazione(bozza.destinazione)}` : ''}.`}
      </p>
      <ul className="terminale__righe terminale__righe--fatte">
        {bozza.righe.map((r) => (
          <li key={r.id} className="terminale__riga">
            <div className="terminale__riga-testo">
              <span>{r.descrizione}</span>
              <span className="codice">{r.codice}</span>
            </div>
            <strong>
              {numeroInTesto(r.quantita, 0, 3)} {r.unita}
            </strong>
          </li>
        ))}
      </ul>
      {bozza.persona && (
        <button type="button" className="pulsante pulsante--primario terminale__grande" onClick={onAltra}>
          Altra operazione per {bozza.persona.nome}
        </button>
      )}
      <button type="button" className="pulsante pulsante--secondario terminale__grande" onClick={onFine}>
        Ho finito
      </button>
    </div>
  )
}

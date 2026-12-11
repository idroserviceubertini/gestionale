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
  cercaAttrezzi,
  cercaCodice,
  conteggio,
  ETICHETTE_TIPO,
  filtraLavori,
  leggiBozza,
  nomePersona,
  nuovaBozza,
  pulisciCodice,
  registraOperazione,
  salvaBozza,
  soloAttrezzi,
  testoDestinazione,
  testoMancanti,
  unitaIntera,
  type ArticoloLetto,
  type AttrezzoLetto,
  type Bozza,
  type Destinazione,
  type EsitoRegistrazione,
  type LavoroTerminale,
  type Mancanze,
  type PersonaTerminale,
  type PrestitoAperto,
  type RigaLetta,
  type TipoOperazione,
} from '../lib/terminale'
import { leggiNumero, numeroInTesto } from '../lib/articoli'
import { formattaData } from '../lib/formato'

type Cambio = 'persona' | 'tipo' | 'lavoro' | null
type Messaggio = { tipo: 'ok' | 'errore' | 'avviso'; testo: string } | null
type Fatto = EsitoRegistrazione & { bozza: Bozza }

/** Dopo quanto la schermata "Fatto" torna da sola alla scelta della persona, per il tecnico che arriva dopo. */
const RITORNO_DOPO_MS = 45_000

function vibra(schema: number | number[]) {
  try {
    navigator.vibrate?.(schema)
  } catch {
    // Non tutti i browser lo permettono.
  }
}

/** "presa da Mario Bianchi il 03/12/2026 per 2026/001 Bagni". */
function testoPrestito(p: PrestitoAperto): string {
  return [p.chi ? `presa da ${p.chi}` : 'presa', `il ${formattaData(p.dal)}`, p.dove ? `per ${p.dove}` : null]
    .filter(Boolean)
    .join(' ')
}

/** "2 x chiave a pappagallo" o "Avvitatore Makita". */
function testoPezzo(p: { descrizione: string; quantita: number }): string {
  return p.quantita === 1 ? p.descrizione : `${numeroInTesto(p.quantita, 0, 3)} x ${p.descrizione}`
}

/**
 * Schermata del terminale TC22 (ruolo magazzino; l'ufficio la apre da /terminale per provarla o registrare dal banco):
 * chi sei, uscita o rientro, per quale lavoro, letture delle etichette di materiale e attrezzature, conferma.
 */
export function Terminale() {
  const { accesso, esci } = useAccesso()
  const ufficio = accesso.stato === 'collegato' && accesso.profilo?.ruolo === 'ufficio'

  const [bozza, setBozza] = useState<Bozza>(() => leggiBozza() ?? nuovaBozza())
  const [ripresa] = useState(() => conteggio(bozza.righe.length, bozza.attrezzi.length))
  const [avviso, setAvviso] = useState<string | null>(null)
  const avvisoMostrato = useCallback(() => setAvviso(null), [])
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
    setAvviso(null)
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
          // Le attrezzature lette si controllano in modo diverso all'uscita e al rientro: cambiando tipo si rileggono.
          const cambiaTipo = bozza.tipo !== null && bozza.tipo !== t && bozza.attrezzi.length > 0
          if (cambiaTipo) setAvviso('Hai cambiato tra uscita e rientro: le attrezzature lette sono state tolte, rileggile.')
          setBozza((b) => ({ ...b, tipo: t, attrezzi: cambiaTipo ? [] : b.attrezzi }))
          setCambio(null)
        }}
      />
    )
  } else if (passo === 'lavoro') {
    contenuto = (
      <PassoLavoro
        lavori={lavori}
        tipo={bozza.tipo ?? 'uscita'}
        conMateriale={bozza.righe.length > 0}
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
        avviso={avviso ?? (ripresa ? `Ripresa l'operazione lasciata a metà, con ${ripresa}.` : null)}
        onAvvisoMostrato={avvisoMostrato}
        onRighe={(aggiorna) => setBozza((b) => ({ ...b, righe: aggiorna(b.righe) }))}
        onAttrezzi={(aggiorna) => setBozza((b) => ({ ...b, attrezzi: aggiorna(b.attrezzi) }))}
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
          <span>Prendo materiale o attrezzature dal magazzino</span>
        </button>
        <button type="button" className="terminale__tipo terminale__tipo--rientro" onClick={() => onScegli('rientro')}>
          <strong>Rientro</strong>
          <span>Riporto materiale non usato o attrezzature</span>
        </button>
      </div>
    </div>
  )
}

function PassoLavoro(props: {
  lavori: LavoroTerminale[] | null
  tipo: TipoOperazione
  conMateriale: boolean
  onAggiorna: () => void
  onScegli: (d: Destinazione) => void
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
      {!props.conMateriale && (
        <button type="button" className="pulsante pulsante--secondario terminale__solo" onClick={() => props.onScegli({ soloAttrezzi: true })}>
          Solo attrezzature, senza lavoro
        </button>
      )}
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
  avviso: string | null
  onAvvisoMostrato: () => void
  onRighe: (aggiorna: (righe: RigaLetta[]) => RigaLetta[]) => void
  onAttrezzi: (aggiorna: (attrezzi: AttrezzoLetto[]) => AttrezzoLetto[]) => void
  onAnnulla: () => void
  onRegistrata: (esito: EsitoRegistrazione) => void
}) {
  const { bozza, onRighe, onAttrezzi, onAvvisoMostrato } = props
  const tipo = bozza.tipo ?? 'uscita'
  const solo = soloAttrezzi(bozza.destinazione)
  const [lettura, setLettura] = useState('')
  const [messaggio, setMessaggio] = useState<Messaggio>(props.avviso ? { tipo: 'avviso', testo: props.avviso } : null)
  const [scelta, setScelta] = useState<ArticoloLetto[] | null>(null)
  const [controllo, setControllo] = useState<AttrezzoLetto | null>(null)
  // La bozza di adesso, per le letture che arrivano in coda mentre la schermata si aggiorna.
  const attuale = useRef(bozza)
  attuale.current = bozza

  useEffect(() => {
    onAvvisoMostrato()
  }, [onAvvisoMostrato])
  const [pannello, setPannello] = useState<'nome' | 'codice' | null>(null)
  const [modifica, setModifica] = useState<string | null>(null)
  const [conferma, setConferma] = useState<'annulla' | null>(null)
  const [salvataggio, setSalvataggio] = useState(false)
  const lettore = useRef<HTMLInputElement>(null)
  const coda = useRef<Promise<void>>(Promise.resolve())
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const aggiungi = useCallback(
    (articolo: ArticoloLetto) => {
      if (soloAttrezzi(attuale.current.destinazione)) {
        setMessaggio({
          tipo: 'errore',
          testo: `${articolo.descrizione} è materiale: con Solo attrezzature non si registra. Per prenderlo tocca Lavoro in alto e scegli il lavoro.`,
        })
        vibra([120, 60, 120])
        return
      }
      onRighe((righe) => aggiungiLettura(righe, articolo))
      setMessaggio({ tipo: 'ok', testo: `Letto: ${articolo.descrizione}` })
      vibra(40)
    },
    [onRighe],
  )

  // Un'attrezzatura entra una volta sola. All'uscita si avvisa se risultava ancora fuori o se all'ultimo rientro
  // mancava qualcosa; al rientro deve risultare fuori, e per un gruppo si controlla prima che ci sia tutto.
  const aggiungiAttrezzo = useCallback(
    (a: AttrezzoLetto) => {
      const b = attuale.current
      if (b.attrezzi.some((x) => x.id === a.id)) {
        setMessaggio({ tipo: 'avviso', testo: `${a.descrizione} è già nell'elenco.` })
        vibra([80, 60, 80])
        return
      }
      if (b.tipo === 'rientro') {
        if (!a.aperto) {
          setMessaggio({ tipo: 'avviso', testo: `${a.descrizione} risulta già in magazzino: non c'è niente da registrare.` })
          vibra([80, 60, 80])
          return
        }
        if (a.gruppo && a.contenuto.length > 0) {
          setControllo(a)
          setMessaggio({ tipo: 'avviso', testo: `${a.descrizione}: controlla che ci sia tutto.` })
          vibra(40)
          return
        }
      }
      onAttrezzi((attrezzi) => (attrezzi.some((x) => x.id === a.id) ? attrezzi : [a, ...attrezzi]))
      const avvisi: string[] = []
      if (b.tipo === 'uscita' && a.aperto) {
        avvisi.push(`Risultava ancora fuori, ${testoPrestito(a.aperto)}: registrando, quel prestito si chiude.`)
      }
      if (b.tipo === 'uscita' && a.ultimiMancanti) avvisi.push(`All'ultimo rientro mancava: ${a.ultimiMancanti}.`)
      setMessaggio({ tipo: avvisi.length > 0 ? 'avviso' : 'ok', testo: [`Letta: ${a.descrizione}.`, ...avvisi].join(' ') })
      vibra(avvisi.length > 0 ? [80, 60, 80] : 40)
    },
    [onAttrezzi],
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
            aggiungiAttrezzo(esito.attrezzo)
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
    [aggiungi, aggiungiAttrezzo],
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
  const inPausa =
    pannello !== null || modifica !== null || scelta !== null || controllo !== null || conferma !== null || salvataggio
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

  const pezzi = bozza.righe.length + bozza.attrezzi.length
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
      <h1>
        {solo
          ? tipo === 'uscita'
            ? 'Leggi le attrezzature che prendi'
            : 'Leggi le attrezzature che riporti'
          : tipo === 'uscita'
            ? 'Leggi il materiale e le attrezzature che prendi'
            : 'Leggi il materiale e le attrezzature che riporti'}
      </h1>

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

      {controllo && (
        <ControlloGruppo
          key={controllo.id}
          attrezzo={controllo}
          onConferma={(mancanze) => {
            const mancanti = testoMancanti(controllo.contenuto, mancanze)
            const riletto = { ...controllo, mancanti, mancanze }
            onAttrezzi((attrezzi) => [riletto, ...attrezzi.filter((x) => x.id !== controllo.id)])
            setMessaggio(
              mancanti
                ? { tipo: 'avviso', testo: `${controllo.descrizione}: segnato che manca ${mancanti}.` }
                : { tipo: 'ok', testo: `${controllo.descrizione}: c'è tutto.` },
            )
            setControllo(null)
          }}
          onAnnulla={() => {
            setControllo(null)
            setMessaggio(null)
          }}
        />
      )}

      {pannello === 'nome' && (
        <CercaPerNome
          solo={solo}
          onScegli={(a) => aggiungi(a)}
          onAttrezzo={(codice) => {
            setPannello(null)
            leggi(codice)
          }}
          onChiudi={() => setPannello(null)}
        />
      )}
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

      {pezzi === 0 && <p className="terminale__vuoto">{solo ? 'Nessuna attrezzatura letta.' : 'Nessuna etichetta letta.'}</p>}
      {bozza.righe.length > 0 && (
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
      {bozza.attrezzi.length > 0 && (
        <>
          <h2 className="terminale__sezione">Attrezzature</h2>
          <ul className="terminale__righe" aria-label="Attrezzature lette">
            {bozza.attrezzi.map((a) => (
              <RigaAttrezzo
                key={a.id}
                attrezzo={a}
                tipo={tipo}
                onRicontrolla={() => setControllo(a)}
                onTogli={() => onAttrezzi((attrezzi) => attrezzi.filter((x) => x.id !== a.id))}
              />
            ))}
          </ul>
        </>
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
            disabled={pezzi === 0 || !quantitaValide || salvataggio || modifica !== null || controllo !== null}
            onClick={() => void registra()}
          >
            {salvataggio
              ? 'Registrazione in corso'
              : `Registra ${tipo === 'uscita' ? "l'uscita" : 'il rientro'}${pezzi > 0 ? ` (${conteggio(bozza.righe.length, bozza.attrezzi.length)})` : ''}`}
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

function RigaAttrezzo(props: { attrezzo: AttrezzoLetto; tipo: TipoOperazione; onRicontrolla: () => void; onTogli: () => void }) {
  const a = props.attrezzo
  const uscita = props.tipo === 'uscita'
  return (
    <li className="terminale__riga">
      <div className="terminale__riga-testo">
        <span>{a.descrizione}</span>
        <span className="codice">
          {a.codice}
          {a.gruppo ? ' · gruppo di attrezzi' : ''}
        </span>
        {uscita && a.gruppo && a.contenuto.length > 0 && (
          <small className="terminale__nota">Contiene: {a.contenuto.map(testoPezzo).join(', ')}</small>
        )}
        {uscita && a.aperto && (
          <small className="terminale__nota terminale__nota--avviso">
            Risultava ancora fuori, {testoPrestito(a.aperto)}: registrando, quel prestito si chiude.
          </small>
        )}
        {uscita && a.ultimiMancanti && (
          <small className="terminale__nota terminale__nota--avviso">All'ultimo rientro mancava: {a.ultimiMancanti}</small>
        )}
        {!uscita && a.aperto && <small className="terminale__nota">{testoPrestito(a.aperto)}</small>}
        {!uscita && a.gruppo && (
          <small className={a.mancanti ? 'terminale__nota terminale__nota--avviso' : 'terminale__nota terminale__nota--ok'}>
            {a.mancanti ? `Manca: ${a.mancanti}` : "C'è tutto"}
          </small>
        )}
      </div>
      <div className="terminale__quantita">
        {!uscita && a.gruppo && a.contenuto.length > 0 && (
          <button type="button" className="collegamento" onClick={props.onRicontrolla}>
            Ricontrolla
          </button>
        )}
        <button type="button" className="collegamento terminale__togli" onClick={props.onTogli}>
          Togli
        </button>
      </div>
    </li>
  )
}

/** Al rientro di un gruppo: si tocca quello che manca; per i pezzi uguali si dice quanti. */
function ControlloGruppo(props: { attrezzo: AttrezzoLetto; onConferma: (mancanze: Mancanze) => void; onAnnulla: () => void }) {
  const { attrezzo } = props
  const [mancanze, setMancanze] = useState<Mancanze>(() => attrezzo.mancanze ?? {})
  const segnati = attrezzo.contenuto.filter((_, i) => (mancanze[i] ?? 0) > 0).length
  const cambia = (i: number, quanti: number) => setMancanze((m) => ({ ...m, [i]: quanti }))
  return (
    <div className="terminale__pannello terminale__pannello--avviso">
      <strong>{attrezzo.descrizione}: c'è tutto?</strong>
      <span>Tocca quello che manca.</span>
      <ul className="terminale__pezzi">
        {attrezzo.contenuto.map((p, i) => {
          const quanti = mancanze[i] ?? 0
          return (
            <li key={i} className={quanti > 0 ? 'terminale__pezzo terminale__pezzo--manca' : 'terminale__pezzo'}>
              <button type="button" aria-pressed={quanti > 0} onClick={() => cambia(i, quanti > 0 ? 0 : 1)}>
                <span>{testoPezzo(p)}</span>
                <strong>{quanti > 0 ? 'Manca' : "C'è"}</strong>
              </button>
              {quanti > 0 && p.quantita > 1 && (
                <div className="terminale__quantita">
                  <span>Ne mancano</span>
                  <button
                    type="button"
                    className="pulsante pulsante--secondario pulsante--icona"
                    aria-label="Uno in meno"
                    disabled={quanti <= 1}
                    onClick={() => cambia(i, quanti - 1)}
                  >
                    −
                  </button>
                  <strong>{quanti}</strong>
                  <button
                    type="button"
                    className="pulsante pulsante--secondario pulsante--icona"
                    aria-label="Uno in più"
                    disabled={quanti >= p.quantita}
                    onClick={() => cambia(i, quanti + 1)}
                  >
                    +
                  </button>
                  <span>su {numeroInTesto(p.quantita, 0, 3)}</span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <button type="button" className="pulsante pulsante--primario terminale__grande" onClick={() => props.onConferma(mancanze)}>
        {segnati === 0 ? "C'è tutto" : `Confermo: ${segnati === 1 ? 'manca 1 voce' : `mancano ${segnati} voci`}`}
      </button>
      <button type="button" className="pulsante pulsante--secondario" onClick={props.onAnnulla}>
        Non la riporto ora
      </button>
    </div>
  )
}

type AttrezzoTrovato = { codice: string; descrizione: string; gruppo: boolean }

function CercaPerNome(props: {
  solo: boolean
  onScegli: (a: ArticoloLetto) => void
  onAttrezzo: (codice: string) => void
  onChiudi: () => void
}) {
  const { solo, onScegli, onChiudi } = props
  const [testo, setTesto] = useState('')
  const [risultati, setRisultati] = useState<ArticoloLetto[] | null>(null)
  const [attrezzi, setAttrezzi] = useState<AttrezzoTrovato[]>([])
  const [errore, setErrore] = useState<string | null>(null)
  const [aggiunti, setAggiunti] = useState<string[]>([])

  useEffect(() => {
    if (testo.trim().length < 2) {
      setRisultati(null)
      setAttrezzi([])
      return
    }
    let attivo = true
    const t = setTimeout(() => {
      Promise.all([solo ? Promise.resolve([]) : cercaArticoli(testo), cercaAttrezzi(testo)]).then(
        ([articoli, trovati]) => {
          if (!attivo) return
          setRisultati(articoli)
          setAttrezzi(trovati)
          setErrore(null)
        },
        (e: Error) => attivo && setErrore(e.message),
      )
    }, 300)
    return () => {
      attivo = false
      clearTimeout(t)
    }
  }, [testo, solo])

  return (
    <div className="terminale__pannello">
      <label className="campo">
        {solo ? "Cerca l'attrezzatura per nome" : "Cerca l'articolo o l'attrezzatura per nome"}
        <input
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          type="search"
          autoFocus
          autoComplete="off"
          placeholder={solo ? 'Per esempio pressatrice' : 'Per esempio raccordo 3/4'}
        />
      </label>
      {errore && <p className="messaggio messaggio--errore">Ricerca non riuscita: {errore}</p>}
      {risultati && risultati.length === 0 && attrezzi.length === 0 && (
        <p className="testo-tenue">{solo ? 'Nessuna attrezzatura con queste parole.' : 'Niente con queste parole.'}</p>
      )}
      {attrezzi.map((a) => (
        <button key={a.codice} type="button" className="terminale__risultato" onClick={() => props.onAttrezzo(a.codice)}>
          <span>{a.descrizione}</span>
          <span className="codice">
            {a.codice} · {a.gruppo ? 'gruppo di attrezzi' : 'attrezzatura'}
          </span>
        </button>
      ))}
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
  const rientro = bozza.tipo === 'rientro'
  const registrato = conteggio(fatto.righe, fatto.attrezzi)
  const titolo = fatto.giaRegistrata
    ? 'Era già registrata'
    : !registrato
      ? 'Niente da registrare'
      : rientro
        ? 'Rientro registrato'
        : 'Uscita registrata'
  const dove = bozza.destinazione && !soloAttrezzi(bozza.destinazione) ? ` per ${testoDestinazione(bozza.destinazione)}` : ''
  const fuori = new Set(fatto.giaInMagazzino)
  return (
    <div className="terminale__passo terminale__fatto">
      <h1>{titolo}</h1>
      {fatto.giaRegistrata ? (
        <p className="messaggio messaggio--ok">Questa operazione risultava già registrata: non è stata ripetuta.</p>
      ) : registrato ? (
        <p className="messaggio messaggio--ok">
          {registrato}
          {dove}.
        </p>
      ) : null}
      {fatto.giaInMagazzino.length > 0 && (
        <p className="messaggio messaggio--avviso">
          Risultavano già in magazzino, quindi non c'era niente da registrare: {fatto.giaInMagazzino.join(', ')}.
        </p>
      )}
      {fatto.prestitiChiusi > 0 && (
        <p className="testo-tenue">
          {fatto.prestitiChiusi === 1
            ? "Un'attrezzatura risultava ancora fuori: il suo prestito è stato chiuso prima della nuova uscita."
            : `${fatto.prestitiChiusi} attrezzature risultavano ancora fuori: i loro prestiti sono stati chiusi prima della nuova uscita.`}
        </p>
      )}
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
        {bozza.attrezzi
          .filter((a) => !fuori.has(a.codice))
          .map((a) => (
            <li key={a.id} className="terminale__riga">
              <div className="terminale__riga-testo">
                <span>{a.descrizione}</span>
                <span className="codice">{a.codice}</span>
                {rientro && a.mancanti && <small className="terminale__nota terminale__nota--avviso">Manca: {a.mancanti}</small>}
              </div>
              <strong>{rientro ? 'Rientrata' : 'Presa'}</strong>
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

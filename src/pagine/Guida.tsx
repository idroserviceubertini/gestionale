import { isValidElement, useEffect, useMemo, type ReactNode } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link, NavLink, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { ancoraTitolo, cercaNellaGuida, paroleDi, pezziEvidenziati, sezioniDi, type SezioneGuida } from '../lib/ricercaGuida'

// La Guida mostra i file Markdown della cartella docs/ del repository: è la stessa
// documentazione che legge uno sviluppatore, inclusa nell'app a ogni pubblicazione.
const FILE = import.meta.glob('/docs/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

interface Documento {
  slug: string
  sezione: string
  titolo: string
  testo: string
}

const SEZIONI: { chiave: string; titolo: string }[] = [
  { chiave: 'uso', titolo: 'Come si usa' },
  { chiave: 'tecnica', titolo: 'Come è fatta' },
  { chiave: 'consegne', titolo: 'Passaggio di consegne' },
]

const DOCUMENTI: Documento[] = Object.entries(FILE)
  .map(([percorso, testo]) => {
    const slug = percorso.replace(/^\/docs\//, '').replace(/\.md$/, '')
    return {
      slug,
      sezione: slug.includes('/') ? slug.split('/')[0] : '',
      titolo: testo.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? slug,
      testo,
    }
  })
  .sort((a, b) => a.slug.localeCompare(b.slug))

const INDICE = 'README'

// Ogni pagina divisa in sezioni, una per titolo: è quello in cui cerca la casella in cima alla Guida.
const SEZIONI_GUIDA: SezioneGuida[] = DOCUMENTI.flatMap((d) => sezioniDi(d.slug, d.titolo, d.sezione, d.testo))

function indirizzoPagina(slug: string): string {
  return slug === INDICE ? '/guida' : `/guida/${slug}`
}

function indirizzoSezione(sezione: SezioneGuida): string {
  return `${indirizzoPagina(sezione.slug)}${sezione.ancora ? `#${sezione.ancora}` : ''}`
}

/** Il testo di un titolo come lo scrive react-markdown (stringhe, grassetti, codice). */
function testoDaFigli(figli: ReactNode): string {
  if (typeof figli === 'string' || typeof figli === 'number') return String(figli)
  if (Array.isArray(figli)) return figli.map(testoDaFigli).join('')
  if (isValidElement<{ children?: ReactNode }>(figli)) return testoDaFigli(figli.props.children)
  return ''
}

function Evidenziato({ testo, parole }: { testo: string; parole: string[] }) {
  return (
    <>
      {pezziEvidenziati(testo, parole).map((pezzo, i) => (pezzo.trovato ? <mark key={i}>{pezzo.testo}</mark> : pezzo.testo))}
    </>
  )
}

/** Trasforma un link Markdown relativo (es. "../tecnica/02-database.md") in un indirizzo della Guida. */
function indirizzoGuida(href: string, slugCorrente: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return null
  if (href.startsWith('#')) return href
  const [percorso, ancora] = href.split('#')
  if (!percorso.endsWith('.md')) return null
  const parti = slugCorrente.split('/').slice(0, -1)
  for (const pezzo of percorso.split('/')) {
    if (pezzo === '..') parti.pop()
    else if (pezzo && pezzo !== '.') parti.push(pezzo)
  }
  const slug = parti.join('/').replace(/\.md$/, '')
  return `/guida${slug === INDICE ? '' : `/${slug}`}${ancora ? `#${ancora}` : ''}`
}

function componentiPer(slug: string): Components {
  return {
    a: ({ href, children }) => {
      const interno = href ? indirizzoGuida(href, slug) : null
      if (interno) return <Link to={interno}>{children}</Link>
      return (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      )
    },
    h2: ({ children }) => <h2 id={ancoraTitolo(testoDaFigli(children))}>{children}</h2>,
    h3: ({ children }) => <h3 id={ancoraTitolo(testoDaFigli(children))}>{children}</h3>,
    h4: ({ children }) => <h4 id={ancoraTitolo(testoDaFigli(children))}>{children}</h4>,
    table: ({ children }) => (
      <div className="tabella-scorrevole">
        <table className="tabella">{children}</table>
      </div>
    ),
  }
}

function VoceIndice({ documento }: { documento: Documento }): ReactNode {
  const indirizzo = indirizzoPagina(documento.slug)
  return (
    <li>
      <NavLink to={indirizzo} end className={({ isActive }) => (isActive ? 'indice__voce indice__voce--attiva' : 'indice__voce')}>
        {documento.titolo}
      </NavLink>
    </li>
  )
}

export function Guida() {
  const parametri = useParams()
  const slug = parametri['*']?.replace(/\/$/, '') || INDICE
  const documento = DOCUMENTI.find((d) => d.slug === slug)
  const indice = DOCUMENTI.find((d) => d.slug === INDICE)
  const [parametriRicerca, setParametriRicerca] = useSearchParams()
  const ricerca = parametriRicerca.get('cerca') ?? ''
  const parole = useMemo(() => paroleDi(ricerca), [ricerca])
  const cercando = parole.join('').length >= 2
  const risultati = useMemo(() => (cercando ? cercaNellaGuida(SEZIONI_GUIDA, ricerca) : []), [cercando, ricerca])
  const posizione = useLocation()
  const naviga = useNavigate()

  function cambiaRicerca(valore: string) {
    setParametriRicerca(valore ? { cerca: valore } : {}, { replace: true })
  }

  // Aprendo una sezione dai risultati o da un link con l'ancora, la pagina scorre fino al titolo e lo evidenzia un attimo.
  useEffect(() => {
    if (cercando) return
    const ancora = decodeURIComponent(posizione.hash.replace(/^#/, ''))
    const titolo = ancora ? document.getElementById(ancora) : null
    if (!titolo) return
    titolo.scrollIntoView({ block: 'start' })
    titolo.classList.remove('titolo-trovato')
    void titolo.offsetWidth
    titolo.classList.add('titolo-trovato')
  }, [posizione.hash, slug, cercando])

  return (
    <>
      <IntestazionePagina titolo="Guida" />
      <div className="guida__cerca" role="search">
        <label className="campo">
          <span className="nascosto">Cerca nella guida</span>
          <input
            type="search"
            placeholder="Cerca nella guida: una funzione, un pulsante, un argomento"
            value={ricerca}
            onChange={(e) => cambiaRicerca(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') cambiaRicerca('')
              if (e.key === 'Enter' && risultati.length > 0) naviga(indirizzoSezione(risultati[0].sezione))
            }}
          />
        </label>
      </div>
      <div className="guida">
        <nav className="guida__indice scheda" aria-label="Indice della guida">
          <ul>{indice && <VoceIndice documento={indice} />}</ul>
          {SEZIONI.map((sezione) => (
            <div key={sezione.chiave}>
              <h2>{sezione.titolo}</h2>
              <ul>
                {DOCUMENTI.filter((d) => d.sezione === sezione.chiave).map((d) => (
                  <VoceIndice key={d.slug} documento={d} />
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <article className="guida__documento scheda documento">
          {cercando ? (
            <RisultatiGuida risultati={risultati} parole={parole} ricerca={ricerca} />
          ) : documento ? (
            <Markdown remarkPlugins={[remarkGfm]} components={componentiPer(documento.slug)}>
              {documento.testo}
            </Markdown>
          ) : (
            <>
              <h1>Pagina della guida non trovata</h1>
              <p>
                <Link to="/guida">Torna all'indice della guida</Link>
              </p>
            </>
          )}
        </article>
      </div>
    </>
  )
}

const TITOLI_GRUPPI: Record<string, string> = Object.fromEntries(SEZIONI.map((s) => [s.chiave, s.titolo]))

function RisultatiGuida({ risultati, parole, ricerca }: { risultati: ReturnType<typeof cercaNellaGuida>; parole: string[]; ricerca: string }) {
  if (risultati.length === 0) {
    return (
      <>
        <h1>Nessun risultato</h1>
        <p>
          Nessuna sezione contiene "{ricerca.trim()}". Prova con meno parole, con una parola più corta (per esempio "abbin" invece di
          "abbinamento") o con un'altra parola che potrebbe usare la guida.
        </p>
      </>
    )
  }
  return (
    <>
      <h1>Risultati della ricerca</h1>
      <p className="testo-tenue">
        {risultati.length === 1 ? '1 sezione' : `${risultati.length} sezioni`} con {parole.length === 1 ? 'la parola cercata' : 'tutte le parole cercate'}, dalla più
        utile. Premi Invio per aprire la prima, Esc per tornare alla pagina.
      </p>
      <ol className="risultati-guida">
        {risultati.map(({ sezione, estratto }) => {
          const titolo = sezione.titoli.at(-1) ?? sezione.pagina
          const percorso = [TITOLI_GRUPPI[sezione.gruppo], sezione.titoli.length > 0 ? sezione.pagina : null, ...sezione.titoli.slice(0, -1)].filter(Boolean)
          return (
            <li key={`${sezione.slug}#${sezione.ancora}`}>
              <Link to={indirizzoSezione(sezione)} className="risultato-guida">
                {percorso.length > 0 && <span className="risultato-guida__percorso">{percorso.join(' › ')}</span>}
                <span className="risultato-guida__titolo">
                  <Evidenziato testo={titolo} parole={parole} />
                </span>
                {estratto && (
                  <span className="risultato-guida__estratto">
                    <Evidenziato testo={estratto} parole={parole} />
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ol>
    </>
  )
}

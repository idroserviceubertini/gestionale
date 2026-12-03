import type { ReactNode } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link, NavLink, useParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'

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

/** Trasforma un link Markdown relativo (es. "../tecnica/02-database.md") in un indirizzo della Guida. */
function indirizzoGuida(href: string, slugCorrente: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) return null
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
    table: ({ children }) => (
      <div className="tabella-scorrevole">
        <table className="tabella">{children}</table>
      </div>
    ),
  }
}

function VoceIndice({ documento }: { documento: Documento }): ReactNode {
  const indirizzo = documento.slug === INDICE ? '/guida' : `/guida/${documento.slug}`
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

  return (
    <>
      <IntestazionePagina titolo="Guida" />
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
          {documento ? (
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

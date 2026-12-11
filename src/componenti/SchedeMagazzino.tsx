import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { contaDaAbbinare } from '../lib/daAbbinare'
import { contaBolleDaVerificare } from '../lib/letturaBolla'
import { contaDaAssegnare } from '../lib/operazioniMagazzino'

const SCHEDE = [
  { a: '/magazzino', etichetta: 'Articoli' },
  { a: '/magazzino/attrezzature', etichetta: 'Attrezzature' },
  { a: '/magazzino/fornitori', etichetta: 'Fornitori' },
  { a: '/magazzino/bolle', etichetta: 'Bolle da foto' },
  { a: '/magazzino/bolle-caricate', etichetta: 'Bolle caricate' },
  { a: '/magazzino/da-abbinare', etichetta: 'Da abbinare' },
  { a: '/magazzino/uscite', etichetta: 'Uscite e rientri' },
]

/** Quale parte è aperta: attrezzature, fornitori, bolle (prima le caricate, che iniziano allo stesso modo), coda e uscite dal loro indirizzo, tutto il resto è articoli. */
function parteAttiva(percorso: string): string {
  if (percorso.startsWith('/magazzino/uscite')) return '/magazzino/uscite'
  if (percorso.startsWith('/magazzino/attrezzature')) return '/magazzino/attrezzature'
  if (percorso.startsWith('/magazzino/fornitori')) return '/magazzino/fornitori'
  if (percorso.startsWith('/magazzino/da-abbinare')) return '/magazzino/da-abbinare'
  if (percorso.startsWith('/magazzino/bolle-caricate')) return '/magazzino/bolle-caricate'
  if (percorso.startsWith('/magazzino/bolle')) return '/magazzino/bolle'
  return '/magazzino'
}

/**
 * Le parti del magazzino: articoli, attrezzature, fornitori, bolle da foto da verificare, bolle caricate, la coda delle righe da abbinare
 * e le uscite e i rientri del terminale, con quante bolle, righe e operazioni da assegnare ci sono.
 * Cambiando `aggiorna` il numero si rilegge, per esempio dopo un abbinamento.
 */
export function SchedeMagazzino({ aggiorna = 0 }: { aggiorna?: number }) {
  const { pathname } = useLocation()
  const attiva = parteAttiva(pathname)
  const [daAbbinare, setDaAbbinare] = useState(0)
  const [bolle, setBolle] = useState(0)
  const [daAssegnare, setDaAssegnare] = useState(0)

  useEffect(() => {
    contaDaAbbinare().then(setDaAbbinare, () => setDaAbbinare(0))
    contaBolleDaVerificare().then(setBolle, () => setBolle(0))
    contaDaAssegnare().then(setDaAssegnare, () => setDaAssegnare(0))
  }, [pathname, aggiorna])

  return (
    <nav className="schede-filtro schede-magazzino" aria-label="Parti del magazzino">
      {SCHEDE.map((s) => (
        <Link
          key={s.a}
          to={s.a}
          aria-current={s.a === attiva ? 'page' : undefined}
          className={s.a === attiva ? 'schede-filtro__voce schede-filtro__voce--attiva' : 'schede-filtro__voce'}
        >
          {s.etichetta}
          {s.a === '/magazzino/da-abbinare' && daAbbinare > 0 && ` (${daAbbinare})`}
          {s.a === '/magazzino/bolle' && bolle > 0 && ` (${bolle})`}
          {s.a === '/magazzino/uscite' && daAssegnare > 0 && ` (${daAssegnare} da assegnare)`}
        </Link>
      ))}
    </nav>
  )
}

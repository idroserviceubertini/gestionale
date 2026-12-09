import { useEffect, useRef, useState } from 'react'
import { fotoDaFile, testoPeso } from '../lib/letturaRapportino'

// Scelta delle foto da caricare per una lettura con Claude (rapportini e bolle): scatta o scegli foto o PDF, riduzione nel
// browser, ordine e anteprime. Il caricamento vero lo fa la pagina.

export const MASSIMO_FOTO = 8

export interface FotoScelta {
  chiave: string
  blob: Blob
  url: string
  origine: string
}

let contatore = 0

export interface StatoFoto {
  foto: FotoScelta[]
  preparazione: boolean
  errore: string
  setErrore: (errore: string) => void
  aggiungi: (file: FileList | null) => Promise<void>
  togli: (chiave: string) => void
  sposta: (indice: number, verso: -1 | 1) => void
  /** Toglie tutte le foto e libera la memoria delle anteprime. */
  svuota: () => void
}

/** Le foto scelte, ridotte nel browser (PDF diviso in pagine), al massimo 8. */
export function useFotoScelte(): StatoFoto {
  const [foto, setFoto] = useState<FotoScelta[]>([])
  const [preparazione, setPreparazione] = useState(false)
  const [errore, setErrore] = useState('')
  const fotoAttuali = useRef<FotoScelta[]>([])
  fotoAttuali.current = foto

  // Le anteprime occupano memoria nel browser: si liberano uscendo dalla pagina.
  useEffect(() => () => fotoAttuali.current.forEach((f) => URL.revokeObjectURL(f.url)), [])

  async function aggiungi(file: FileList | null) {
    if (!file || file.length === 0) return
    setErrore('')
    setPreparazione(true)
    const nuove: FotoScelta[] = []
    const errori: string[] = []
    for (const f of Array.from(file)) {
      try {
        const pagine = await fotoDaFile(f)
        pagine.forEach((blob, i) =>
          nuove.push({
            chiave: `foto-${++contatore}`,
            blob,
            url: URL.createObjectURL(blob),
            origine: pagine.length > 1 ? `${f.name}, pagina ${i + 1}` : f.name,
          }),
        )
      } catch (e) {
        errori.push(`${f.name}: ${(e as Error).message}`)
      }
    }
    const presenti = fotoAttuali.current.length
    if (presenti + nuove.length > MASSIMO_FOTO) {
      nuove.slice(MASSIMO_FOTO - presenti).forEach((f) => URL.revokeObjectURL(f.url))
      errori.push(`Al massimo ${MASSIMO_FOTO} foto per volta: le altre non sono state aggiunte.`)
    }
    setFoto((attuali) => [...attuali, ...nuove].slice(0, MASSIMO_FOTO))
    setErrore(errori.join(' '))
    setPreparazione(false)
  }

  function togli(chiave: string) {
    setFoto((attuali) => {
      const via = attuali.find((f) => f.chiave === chiave)
      if (via) URL.revokeObjectURL(via.url)
      return attuali.filter((f) => f.chiave !== chiave)
    })
  }

  function sposta(indice: number, verso: -1 | 1) {
    setFoto((attuali) => {
      const nuove = [...attuali]
      const altro = indice + verso
      if (altro < 0 || altro >= nuove.length) return attuali
      ;[nuove[indice], nuove[altro]] = [nuove[altro], nuove[indice]]
      return nuove
    })
  }

  function svuota() {
    fotoAttuali.current.forEach((f) => URL.revokeObjectURL(f.url))
    setFoto([])
  }

  return { foto, preparazione, errore, setErrore, aggiungi, togli, sposta, svuota }
}

/**
 * Pulsanti Scatta una foto e Scegli foto o PDF, errori e anteprime con Prima, Dopo e Togli.
 * `nomeFoto` dà il nome di ogni foto (per esempio "Foto 1, fronte").
 */
export function SceltaFoto({ stato, occupato, nomeFoto }: { stato: StatoFoto; occupato: boolean; nomeFoto: (indice: number) => string }) {
  const { foto } = stato
  const fermo = occupato || stato.preparazione
  const peso = foto.reduce((s, f) => s + f.blob.size, 0)
  return (
    <>
      <div className="azioni-foto">
        <label className={`pulsante pulsante--secondario${fermo ? ' pulsante--disattivo' : ''}`}>
          Scatta una foto
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="nascosto"
            disabled={fermo}
            onChange={(e) => {
              void stato.aggiungi(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
        <label className={`pulsante pulsante--secondario${fermo ? ' pulsante--disattivo' : ''}`}>
          Scegli foto o PDF
          <input
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="nascosto"
            disabled={fermo}
            onChange={(e) => {
              void stato.aggiungi(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      </div>

      {stato.errore && (
        <p className="messaggio messaggio--errore" role="alert">
          {stato.errore}
        </p>
      )}
      {stato.preparazione && <p className="testo-tenue">Preparo le foto...</p>}

      {foto.length > 0 && (
        <>
          <ol className="miniature">
            {foto.map((f, i) => (
              <li key={f.chiave} className="miniatura">
                <img src={f.url} alt={`Foto ${i + 1}`} />
                <span className="forte">{nomeFoto(i)}</span>
                <span className="sotto">
                  {f.origine}, {testoPeso(f.blob.size)}
                </span>
                <span className="miniatura__azioni">
                  <button type="button" className="collegamento" disabled={fermo || i === 0} onClick={() => stato.sposta(i, -1)}>
                    Prima
                  </button>
                  <button
                    type="button"
                    className="collegamento"
                    disabled={fermo || i === foto.length - 1}
                    onClick={() => stato.sposta(i, 1)}
                  >
                    Dopo
                  </button>
                  <button type="button" className="collegamento" disabled={fermo} onClick={() => stato.togli(f.chiave)}>
                    Togli
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <p className="testo-tenue">
            {foto.length === 1 ? '1 foto' : `${foto.length} foto`}, {testoPeso(peso)} in tutto.
          </p>
        </>
      )}
    </>
  )
}

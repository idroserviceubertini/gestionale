import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { creaRapportinoDaFoto, fotoDaFile, leggiRapportino, testoPeso } from '../lib/letturaRapportino'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'

interface Foto {
  chiave: string
  blob: Blob
  url: string
  origine: string
}

let contatore = 0

type Fase = 'scelta' | 'preparazione' | 'caricamento' | 'lettura'

/**
 * Nuovo rapportino dalle foto: si scelgono fronte, retro ed eventuale secondo foglio (foto o PDF), l'app le riduce,
 * le carica nell'archivio, crea il rapportino da verificare e lo fa leggere a Claude. Poi apre la scheda per la verifica.
 */
export function RapportinoDaFoto() {
  const naviga = useNavigate()
  const [foto, setFoto] = useState<Foto[]>([])
  const [fase, setFase] = useState<Fase>('scelta')
  const [errore, setErrore] = useState('')
  const fotoAttuali = useRef<Foto[]>([])
  fotoAttuali.current = foto

  useAvvisoUscita(foto.length > 0 && fase !== 'lettura')

  // Le anteprime occupano memoria nel browser: si liberano uscendo dalla pagina.
  useEffect(() => () => fotoAttuali.current.forEach((f) => URL.revokeObjectURL(f.url)), [])

  async function aggiungi(file: FileList | null) {
    if (!file || file.length === 0) return
    setErrore('')
    setFase('preparazione')
    const nuove: Foto[] = []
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
    setFoto((attuali) => [...attuali, ...nuove].slice(0, 8))
    if (foto.length + nuove.length > 8) errori.push('Al massimo 8 foto per rapportino: le altre non sono state aggiunte.')
    setErrore(errori.join(' '))
    setFase('scelta')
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

  async function caricaELeggi() {
    if (foto.length === 0) return
    setErrore('')
    setFase('caricamento')
    let id: string
    try {
      id = await creaRapportinoDaFoto(foto.map((f) => f.blob))
    } catch (e) {
      setErrore((e as Error).message)
      setFase('scelta')
      return
    }
    setFase('lettura')
    try {
      await leggiRapportino(id)
      naviga(`/rapportini/${id}`, {
        replace: true,
        state: { esito: { tipo: 'ok', testo: 'Rapportino letto dalle foto.' } },
      })
    } catch (e) {
      naviga(`/rapportini/${id}`, {
        replace: true,
        state: {
          erroreLettura: `Foto caricate, ma la lettura non è riuscita: ${(e as Error).message} Puoi riprovare o compilare a mano guardando la foto.`,
        },
      })
    }
  }

  const peso = foto.reduce((s, f) => s + f.blob.size, 0)
  const occupato = fase !== 'scelta'

  return (
    <>
      <p className="briciole">
        <Link to="/rapportini">Rapportini</Link>
      </p>
      <IntestazionePagina titolo="Nuovo rapportino da foto" guida="uso/07-rapportini" />

      <section className="scheda">
        <p>Si carica <strong>un rapportino alla volta</strong>.</p>
        <ol className="passi-foto">
          <li>
            Con <strong>Scatta una foto</strong> fotografa il fronte del foglio, poi di nuovo per il retro. Se c'è un secondo foglio con
            altri materiali, fotografa anche quello.
          </li>
          <li>
            Se hai già il rapportino in PDF o in foto (per esempio una scansione), usa <strong>Scegli foto o PDF</strong>.
          </li>
          <li>Controlla l'ordine: la prima foto deve essere il fronte. Puoi spostarle con Prima e Dopo.</li>
          <li>
            Premi <strong>Carica e leggi</strong>.
          </li>
        </ol>

        <div className="azioni-foto">
          <label className={`pulsante pulsante--secondario${occupato ? ' pulsante--disattivo' : ''}`}>
            Scatta una foto
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="nascosto"
              disabled={occupato}
              onChange={(e) => {
                void aggiungi(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
          <label className={`pulsante pulsante--secondario${occupato ? ' pulsante--disattivo' : ''}`}>
            Scegli foto o PDF
            <input
              type="file"
              accept="image/*,application/pdf"
              multiple
              className="nascosto"
              disabled={occupato}
              onChange={(e) => {
                void aggiungi(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>

        {errore && (
          <p className="messaggio messaggio--errore" role="alert">
            {errore}
          </p>
        )}
        {fase === 'preparazione' && <p className="testo-tenue">Preparo le foto...</p>}

        {foto.length > 0 && (
          <>
            <ol className="miniature">
              {foto.map((f, i) => (
                <li key={f.chiave} className="miniatura">
                  <img src={f.url} alt={`Foto ${i + 1}`} />
                  <span className="forte">
                    Foto {i + 1}
                    {i === 0 ? ', fronte' : i === 1 ? ', retro' : ''}
                  </span>
                  <span className="sotto">
                    {f.origine}, {testoPeso(f.blob.size)}
                  </span>
                  <span className="miniatura__azioni">
                    <button type="button" className="collegamento" disabled={occupato || i === 0} onClick={() => sposta(i, -1)}>
                      Prima
                    </button>
                    <button
                      type="button"
                      className="collegamento"
                      disabled={occupato || i === foto.length - 1}
                      onClick={() => sposta(i, 1)}
                    >
                      Dopo
                    </button>
                    <button type="button" className="collegamento" disabled={occupato} onClick={() => togli(f.chiave)}>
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

        {fase === 'caricamento' && (
          <p className="messaggio messaggio--avviso" role="status">
            Carico le foto...
          </p>
        )}
        {fase === 'lettura' && (
          <p className="messaggio messaggio--avviso" role="status">
            Claude sta leggendo il rapportino: di solito servono 20-40 secondi. Non chiudere la pagina.
          </p>
        )}

        <div className="modulo-cliente__azioni">
          <button type="button" className="pulsante pulsante--primario" disabled={foto.length === 0 || occupato} onClick={() => void caricaELeggi()}>
            {fase === 'caricamento' ? 'Caricamento in corso' : fase === 'lettura' ? 'Lettura in corso' : 'Carica e leggi'}
          </button>
          <Link to="/rapportini" className="pulsante pulsante--secondario">
            Annulla
          </Link>
        </div>
      </section>
    </>
  )
}

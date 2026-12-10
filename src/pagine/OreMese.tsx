import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { MailCommercialista } from '../componenti/MailCommercialista'
import { Caricamento } from '../componenti/SchermataSemplice'
import { SchedePersonale } from '../componenti/SchedePersonale'
import { oggiInItalia } from '../lib/articoli'
import type { OraDettaglioMese } from '../lib/esportaOreMese'
import {
  MESI,
  calcolaMese,
  etichettaAssenza,
  fineMese,
  inizioMese,
  mesePrecedente,
  meseSuccessivo,
  testoTotaleAssenza,
  tipiPresenti,
  type Assenza,
  type RegolePaghe,
} from '../lib/oreMese'
import { caricaPersonale, nomeCompleto, type PersonaConSoprannomi } from '../lib/personale'
import { testoOre } from '../lib/rapportini'
import { supabase } from '../lib/supabase'

const PAGINA = 1000

interface DatiMese {
  ore: OraDettaglioMese[]
  assenze: Assenza[]
  regole: RegolePaghe
  emailCommercialista: string | null
  daVerificare: number
}

async function caricaMese(anno: number, mese: number): Promise<DatiMese> {
  const inizio = inizioMese(anno, mese)
  const fine = fineMese(anno, mese)
  const ore: OraDettaglioMese[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('ore')
      .select(
        'personale_id, data, tipo, ore, entrata, inizio_pausa, fine_pausa, uscita, descrizione, lavoro:lavori(codice, titolo), rapportino:rapportini(numero)',
      )
      .gte('data', inizio)
      .lte('data', fine)
      .order('data')
      .order('id')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    ore.push(...(data as unknown as OraDettaglioMese[]))
    if (data.length < PAGINA) break
  }
  const [assenze, impostazioni, daVerificare] = await Promise.all([
    supabase.from('assenze').select('id, personale_id, data, tipo, ore, descrizione').gte('data', inizio).lte('data', fine).order('data'),
    supabase.from('impostazioni').select('ore_giornata_normale, ore_minime_buono_pasto, email_commercialista').single(),
    supabase
      .from('rapportini')
      .select('id', { count: 'exact', head: true })
      .eq('stato', 'da_verificare')
      .gte('data', inizio)
      .lte('data', fine),
  ])
  if (assenze.error) throw new Error(assenze.error.message)
  if (impostazioni.error) throw new Error(impostazioni.error.message)
  if (daVerificare.error) throw new Error(daVerificare.error.message)
  return {
    ore,
    assenze: assenze.data,
    regole: { oreGiornata: impostazioni.data.ore_giornata_normale, oreBuonoPasto: impostazioni.data.ore_minime_buono_pasto },
    emailCommercialista: impostazioni.data.email_commercialista,
    daVerificare: daVerificare.count ?? 0,
  }
}

/** Il mese delle ore per le buste paga: la griglia dell'Excel di Martina, con straordinari e buoni pasto, e il file da scaricare. */
export function OreMese() {
  const [parametri, setParametri] = useSearchParams()
  const oggi = oggiInItalia()
  const anno = Number(parametri.get('anno')) || Number(oggi.slice(0, 4))
  const mese = Number(parametri.get('mese')) || Number(oggi.slice(5, 7))

  const [persone, setPersone] = useState<PersonaConSoprannomi[] | null>(null)
  const [dati, setDati] = useState<DatiMese | null>(null)
  const [errore, setErrore] = useState('')
  const [scaricamento, setScaricamento] = useState(false)
  const [commercialista, setCommercialista] = useState(false)

  function vaiA(nuovo: { anno: number; mese: number }) {
    setParametri({ anno: String(nuovo.anno), mese: String(nuovo.mese) }, { replace: true })
  }

  useEffect(() => {
    caricaPersonale().then(setPersone, (e: Error) => setErrore(e.message))
  }, [])

  useEffect(() => {
    let attivo = true
    setDati(null)
    setErrore('')
    caricaMese(anno, mese).then(
      (d) => attivo && setDati(d),
      (e: Error) => attivo && setErrore(e.message),
    )
    return () => {
      attivo = false
    }
  }, [anno, mese])

  const calcolo = useMemo(
    () => (persone && dati ? calcolaMese(anno, mese, persone, dati.ore, dati.assenze, dati.regole) : null),
    [persone, dati, anno, mese],
  )
  const nomi = useMemo(() => new Map((persone ?? []).map((p) => [p.id, nomeCompleto(p)])), [persone])
  const esclusiDiPartenza = useMemo(() => new Set((persone ?? []).filter((p) => p.al_commercialista === false).map((p) => p.id)), [persone])
  const daControllare = (dati?.daVerificare ?? 0) + (calcolo?.avvisi.length ?? 0)
  const tipi = calcolo ? tipiPresenti(calcolo) : []
  const conUfficio = calcolo?.colonne.some((c) => c.ufficioSeparato) ?? false
  const titoloMese = `${MESI[mese - 1].toLowerCase()} ${anno}`
  const anni = [...new Set([Number(oggi.slice(0, 4)) + 1, Number(oggi.slice(0, 4)), Number(oggi.slice(0, 4)) - 1, anno])].sort((a, b) => b - a)

  async function scarica() {
    if (!calcolo || !dati || !persone) return
    setScaricamento(true)
    try {
      const { esportaOreMese } = await import('../lib/esportaOreMese')
      await esportaOreMese(calcolo, dati.ore, dati.assenze, nomi)
    } catch (e) {
      setErrore(e instanceof Error ? e.message : String(e))
    }
    setScaricamento(false)
  }

  return (
    <>
      <IntestazionePagina titolo="Ore e personale" guida="uso/05-personale" />
      <SchedePersonale />

      <section className="scheda">
        <div className="filtri filtri--mese">
          <button type="button" className="pulsante pulsante--secondario" onClick={() => vaiA(mesePrecedente(anno, mese))}>
            ‹ Mese prima
          </button>
          <label className="campo">
            <span>Mese</span>
            <select value={mese} onChange={(e) => vaiA({ anno, mese: Number(e.target.value) })}>
              {MESI.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Anno</span>
            <select value={anno} onChange={(e) => vaiA({ anno: Number(e.target.value), mese })}>
              {anni.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="pulsante pulsante--secondario" onClick={() => vaiA(meseSuccessivo(anno, mese))}>
            Mese dopo ›
          </button>
          <button type="button" className="pulsante pulsante--primario" disabled={!calcolo || scaricamento} onClick={() => void scarica()}>
            {scaricamento ? 'Preparazione del file' : 'Scarica Excel'}
          </button>
          <button
            type="button"
            className="pulsante pulsante--secondario"
            disabled={!calcolo}
            aria-expanded={commercialista}
            onClick={() => setCommercialista((v) => !v)}
          >
            Manda al commercialista
          </button>
        </div>
        {commercialista && calcolo && dati && (
          <MailCommercialista
            mese={calcolo}
            nomi={nomi}
            email={dati.emailCommercialista}
            esclusiDiPartenza={esclusiDiPartenza}
            daControllare={daControllare}
            onChiudi={() => setCommercialista(false)}
          />
        )}
        {errore && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile preparare il mese: {errore}
          </p>
        )}
        {calcolo && (
          <p className="testo-tenue">
            Straordinari: dal lunedì al venerdì le ore oltre {testoOre(calcolo.regole.oreGiornata)} al giorno; il sabato, la domenica e i
            festivi tutte. Buono pasto: i giorni dal lunedì al venerdì con almeno {testoOre(calcolo.regole.oreBuonoPasto)} ore. Le soglie si
            cambiano nelle <Link to="/impostazioni">Impostazioni</Link>. Le ore arrivano dai rapportini e dall'ufficio (scheda{' '}
            <Link to={`/personale/ore?anno=${anno}&mese=${mese}`}>Ore</Link>), le assenze dalla scheda{' '}
            <Link to={`/personale/assenze?anno=${anno}&mese=${mese}`}>Assenze</Link>.
          </p>
        )}
      </section>

      {daControllare > 0 && (
        <section className="scheda avvisi">
          <h2>Da controllare prima di mandare il mese</h2>
          {dati && dati.daVerificare > 0 && (
            <p className="messaggio messaggio--avviso">
              {dati.daVerificare === 1 ? "C'è 1 rapportino" : `Ci sono ${dati.daVerificare} rapportini`} di {titoloMese} ancora da verificare: le
              loro ore non sono ancora contate. <Link to="/rapportini?controllo=da-verificare">Apri i rapportini da verificare</Link>
            </p>
          )}
          {calcolo?.avvisi.map((a) => (
            <p key={a} className="messaggio messaggio--avviso">
              {a}
            </p>
          ))}
        </section>
      )}

      <section className="scheda">
        <h2>Ore di {titoloMese}</h2>
        {!calcolo && !errore && <Caricamento />}
        {calcolo && (
          <div className="tabella-scorrevole">
            <table className="tabella tabella--compatta griglia-mese">
              <thead>
                <tr>
                  <th rowSpan={conUfficio ? 2 : 1}>Giorno</th>
                  {calcolo.colonne.map((c) => (
                    <th key={c.persona.id} colSpan={c.ufficioSeparato ? 2 : 1} rowSpan={conUfficio && !c.ufficioSeparato ? 2 : 1} className="centro">
                      <Link
                        to={`/personale/ore?anno=${anno}&mese=${mese}&persona=${c.persona.id}`}
                        title={`${nomeCompleto(c.persona)}: ore giorno per giorno`}
                      >
                        {c.intestazione}
                      </Link>
                    </th>
                  ))}
                  <th rowSpan={conUfficio ? 2 : 1}>Note</th>
                </tr>
                {conUfficio && (
                  <tr>
                    {calcolo.colonne
                      .filter((c) => c.ufficioSeparato)
                      .flatMap((c) => [
                        <th key={`${c.persona.id}-l`} className="centro sottotitolo">
                          Lavori
                        </th>,
                        <th key={`${c.persona.id}-u`} className="centro sottotitolo">
                          Ufficio
                        </th>,
                      ])}
                  </tr>
                )}
              </thead>
              <tbody>
                {calcolo.giorni.map((g, n) => (
                  <tr key={g.data} className={g.tipo === 'festivo' ? 'giorno--festivo' : g.tipo === 'sabato' ? 'giorno--sabato' : undefined}>
                    <td className="non-a-capo">
                      {g.sigla} {g.numero}
                      {g.festa && <span className="sotto">{g.festa}</span>}
                    </td>
                    {calcolo.colonne.flatMap((c) => {
                      const cella = c.celle[n]
                      const celle = [
                        <td key={c.persona.id} className="centro">
                          {cella.principale ? testoOre(cella.principale) : cella.parola && <span className="parola-assenza">{cella.parola}</span>}
                        </td>,
                      ]
                      if (c.ufficioSeparato)
                        celle.push(
                          <td key={`${c.persona.id}-u`} className="centro">
                            {cella.ufficio ? testoOre(cella.ufficio) : ''}
                          </td>,
                        )
                      return celle
                    })}
                    <td className="nota-giorno">{calcolo.note[n]}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <RigaTotale etichetta="Straordinari (ex)" calcolo={calcolo} valore={(c) => testoOre(c.straordinari)} />
                <RigaTotale etichetta="Buoni pasto" calcolo={calcolo} valore={(c) => String(c.buoniPasto)} />
                <RigaTotale etichetta="Totale ore" calcolo={calcolo} valore={(c) => testoOre(c.totaleOre)} />
                {tipi.map((t) => (
                  <RigaTotale
                    key={t}
                    etichetta={t === 'permesso' ? 'Permessi (ore)' : etichettaAssenza(t)}
                    calcolo={calcolo}
                    valore={(c) => (t === 'permesso' ? testoOre(c.assenze[t]?.ore) : testoTotaleAssenza(c.assenze[t]))}
                  />
                ))}
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

function RigaTotale({
  etichetta,
  calcolo,
  valore,
}: {
  etichetta: string
  calcolo: ReturnType<typeof calcolaMese>
  valore: (c: ReturnType<typeof calcolaMese>['colonne'][number]) => string
}) {
  return (
    <tr>
      <td className="forte non-a-capo">{etichetta}</td>
      {calcolo.colonne.map((c) => (
        <td key={c.persona.id} colSpan={c.ufficioSeparato ? 2 : 1} className="centro forte">
          {valore(c)}
        </td>
      ))}
      <td />
    </tr>
  )
}

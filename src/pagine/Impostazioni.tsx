import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { emailValida, normalizzaEmail } from '../lib/clienti'
import { formattaDataOra } from '../lib/formato'
import { MODELLI_LETTURA, spazioFoto, testoPeso } from '../lib/letturaRapportino'
import { supabase } from '../lib/supabase'
import { useAvvisoUscita } from '../lib/useAvvisoUscita'
import { useImpostazioni, type Impostazioni as DatiImpostazioni } from '../lib/useImpostazioni'
import { ImpostazioniCampi } from './ImpostazioniCampi'

const FONTE_MATERIALI = {
  rapportino: {
    etichetta: 'Materiali del rapportino',
    spiegazione: 'Fanno fede i materiali scritti sul rapportino. È la scelta finché il terminale TC22 non è in uso.',
  },
  magazzino: {
    etichetta: 'Magazzino',
    spiegazione:
      'Fanno fede uscite e rientri del terminale TC22 più le bolle consegnate in cantiere (dalla fase 3); il rapportino serve a segnalare le differenze.',
  },
} as const

type Fonte = keyof typeof FONTE_MATERIALI
type Modello = (typeof MODELLI_LETTURA)[number]['valore']

/** Spazio per i file del piano Free di Supabase: oltre serve il piano Pro (100 GB). */
const SPAZIO_PIANO = 1024 * 1024 * 1024

interface Modulo {
  tariffa: string
  ricarico: string
  giorni: string
  fonte: Fonte
  modello: Modello
  oreGiornata: string
  oreBuono: string
  emailCommercialista: string
}

function daImpostazioni(i: DatiImpostazioni): Modulo {
  return {
    tariffa: i.tariffa_oraria.toFixed(2).replace('.', ','),
    ricarico: i.ricarico_predefinito === null ? '' : String(i.ricarico_predefinito).replace('.', ','),
    giorni: String(i.giorni_preavviso_predefiniti),
    fonte: i.fonte_materiali === 'magazzino' ? 'magazzino' : 'rapportino',
    modello: MODELLI_LETTURA.find((m) => m.valore === i.modello_lettura)?.valore ?? 'claude-sonnet-5-5',
    oreGiornata: String(i.ore_giornata_normale).replace('.', ','),
    oreBuono: String(i.ore_minime_buono_pasto).replace('.', ','),
    emailCommercialista: i.email_commercialista ?? '',
  }
}

/** Accetta la virgola come separatore dei decimali. */
function numero(testo: string): number {
  return Number(testo.trim().replace(/\s/g, '').replace(',', '.'))
}

export function Impostazioni() {
  const lettura = useImpostazioni()
  const [salvate, setSalvate] = useState<DatiImpostazioni | null>(null)
  const [modulo, setModulo] = useState<Modulo | null>(null)
  const [inCorso, setInCorso] = useState(false)
  const [esito, setEsito] = useState<{ tipo: 'ok' | 'errore'; testo: string } | null>(null)
  const [spazio, setSpazio] = useState<Awaited<ReturnType<typeof spazioFoto>> | string | null>(null)

  useEffect(() => {
    spazioFoto().then(setSpazio, (e: Error) => setSpazio(e.message))
  }, [])

  useEffect(() => {
    if (lettura.stato === 'pronto') {
      setSalvate(lettura.impostazioni)
      setModulo(daImpostazioni(lettura.impostazioni))
    }
  }, [lettura])

  const iniziale = salvate ? daImpostazioni(salvate) : null
  const modificato =
    modulo !== null && iniziale !== null && (Object.keys(modulo) as (keyof Modulo)[]).some((k) => modulo[k] !== iniziale[k])
  useAvvisoUscita(modificato)

  function cambia<K extends keyof Modulo>(campo: K, valore: Modulo[K]) {
    setModulo((m) => (m ? { ...m, [campo]: valore } : m))
    setEsito(null)
  }

  async function salva(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!modulo) return
    const tariffa = numero(modulo.tariffa)
    const ricarico = modulo.ricarico.trim() === '' ? null : numero(modulo.ricarico)
    const giorni = numero(modulo.giorni)
    const oreGiornata = numero(modulo.oreGiornata)
    const oreBuono = numero(modulo.oreBuono)
    if (!Number.isFinite(tariffa) || tariffa <= 0 || tariffa >= 100000000) {
      return setEsito({ tipo: 'errore', testo: 'La tariffa oraria deve essere un importo maggiore di zero, per esempio 40,00.' })
    }
    if (ricarico !== null && (!Number.isFinite(ricarico) || ricarico < 0 || ricarico >= 10000)) {
      return setEsito({ tipo: 'errore', testo: 'Il ricarico deve essere una percentuale da 0 in su, oppure vuoto se non è ancora deciso.' })
    }
    if (!Number.isInteger(giorni) || giorni < 0 || giorni > 3650) {
      return setEsito({ tipo: 'errore', testo: "L'anticipo degli avvisi deve essere un numero intero di giorni, da 0 a 3650." })
    }
    if (!Number.isFinite(oreGiornata) || oreGiornata <= 0 || oreGiornata > 24) {
      return setEsito({ tipo: 'errore', testo: 'Le ore della giornata normale devono essere un numero da 0,5 a 24, per esempio 8.' })
    }
    if (!Number.isFinite(oreBuono) || oreBuono < 0 || oreBuono > 24) {
      return setEsito({ tipo: 'errore', testo: 'Le ore minime per il buono pasto devono essere un numero da 0 a 24, per esempio 8.' })
    }
    const emailCommercialista = normalizzaEmail(modulo.emailCommercialista)
    if (emailCommercialista && !emailValida(emailCommercialista)) {
      return setEsito({ tipo: 'errore', testo: 'La mail del commercialista non è valida: controlla che sia scritta come nome@dominio.it.' })
    }
    setInCorso(true)
    setEsito(null)
    const { data, error } = await supabase
      .from('impostazioni')
      .update({
        tariffa_oraria: Math.round(tariffa * 100) / 100,
        ricarico_predefinito: ricarico === null ? null : Math.round(ricarico * 10000) / 10000,
        giorni_preavviso_predefiniti: giorni,
        fonte_materiali: modulo.fonte,
        modello_lettura: modulo.modello,
        ore_giornata_normale: Math.round(oreGiornata * 100) / 100,
        ore_minime_buono_pasto: Math.round(oreBuono * 100) / 100,
        email_commercialista: emailCommercialista,
      })
      .eq('id', true)
      .select('*')
      .single()
    setInCorso(false)
    if (error) return setEsito({ tipo: 'errore', testo: `Salvataggio non riuscito: ${error.message}` })
    setSalvate(data)
    setModulo(daImpostazioni(data))
    setEsito({ tipo: 'ok', testo: 'Impostazioni salvate.' })
  }

  return (
    <>
      <IntestazionePagina titolo="Impostazioni" guida="uso/02-schermate" />

      <section className="scheda scheda--stretta">
        <h2>Valori usati nei calcoli</h2>
        {lettura.stato === 'caricamento' && <p className="testo-tenue">Caricamento in corso</p>}
        {lettura.stato === 'errore' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere le impostazioni: {lettura.messaggio}
          </p>
        )}
        {modulo && (
          <form className="modulo" onSubmit={(e) => void salva(e)} noValidate>
            <label className="campo campo--corto">
              <span>Tariffa oraria per operaio, in euro più IVA</span>
              <input inputMode="decimal" value={modulo.tariffa} onChange={(e) => cambia('tariffa', e.target.value)} />
              <small className="campo__aiuto">
                Si copia su ogni riga di ore quando la si registra: cambiarla non modifica le ore già registrate.
              </small>
            </label>
            <label className="campo campo--corto">
              <span>Ricarico predefinito sugli articoli, in percentuale</span>
              <input
                inputMode="decimal"
                placeholder="Da decidere"
                value={modulo.ricarico}
                onChange={(e) => cambia('ricarico', e.target.value)}
              />
              <small className="campo__aiuto">Vale per gli articoli senza un ricarico proprio. Vuoto finché non è deciso.</small>
            </label>
            <label className="campo campo--corto">
              <span>Anticipo predefinito degli avvisi di scadenza, in giorni</span>
              <input inputMode="numeric" value={modulo.giorni} onChange={(e) => cambia('giorni', e.target.value)} />
            </label>
            <fieldset className="gruppo">
              <legend>Materiali da fatturare</legend>
              {(Object.keys(FONTE_MATERIALI) as Fonte[]).map((fonte) => (
                <label key={fonte} className="spunta spunta--scelta">
                  <input
                    type="radio"
                    name="fonte"
                    value={fonte}
                    checked={modulo.fonte === fonte}
                    onChange={() => cambia('fonte', fonte)}
                  />
                  <span>
                    <span className="forte">{FONTE_MATERIALI[fonte].etichetta}</span>
                    <span className="sotto">{FONTE_MATERIALI[fonte].spiegazione}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <fieldset className="gruppo">
              <legend>Lettura dei rapportini e delle bolle dalle foto</legend>
              {MODELLI_LETTURA.map((m) => (
                <label key={m.valore} className="spunta spunta--scelta">
                  <input
                    type="radio"
                    name="modello"
                    value={m.valore}
                    checked={modulo.modello === m.valore}
                    onChange={() => cambia('modello', m.valore)}
                  />
                  <span>
                    <span className="forte">{m.etichetta}</span>
                    <span className="sotto">{m.nota}</span>
                  </span>
                </label>
              ))}
              <small className="campo__aiuto">
                Vale per le letture nuove. Su un rapportino o una bolla da verificare puoi rileggere le foto con un altro modello per confrontarli.
              </small>
            </fieldset>
            <fieldset className="gruppo">
              <legend>Mese delle ore per le buste paga</legend>
              <div className="gruppo__campi">
                <label className="campo">
                  <span>Ore di una giornata normale</span>
                  <input inputMode="decimal" value={modulo.oreGiornata} onChange={(e) => cambia('oreGiornata', e.target.value)} />
                  <small className="campo__aiuto">
                    Straordinari: dal lunedì al venerdì le ore oltre questa soglia; il sabato, la domenica e i festivi tutte.
                  </small>
                </label>
                <label className="campo">
                  <span>Ore minime per il buono pasto</span>
                  <input inputMode="decimal" value={modulo.oreBuono} onChange={(e) => cambia('oreBuono', e.target.value)} />
                  <small className="campo__aiuto">Il buono spetta nei giorni dal lunedì al venerdì con almeno queste ore lavorate: 8 se spetta solo con la giornata intera.</small>
                </label>
                <label className="campo">
                  <span>Mail del commercialista</span>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    value={modulo.emailCommercialista}
                    onChange={(e) => cambia('emailCommercialista', e.target.value)}
                  />
                  <small className="campo__aiuto">A chi va la mail con il riepilogo delle ore del mese, da Mese per le paghe.</small>
                </label>
              </div>
              <small className="campo__aiuto">
                Valgono per la scheda Mese per le paghe di Ore e personale e per il suo file Excel, anche per i mesi passati.
              </small>
            </fieldset>
            {esito && (
              <p className={`messaggio messaggio--${esito.tipo}`} role={esito.tipo === 'errore' ? 'alert' : 'status'}>
                {esito.testo}
              </p>
            )}
            <div className="azioni">
              <button type="submit" className="pulsante pulsante--primario" disabled={!modificato || inCorso}>
                {inCorso ? 'Salvataggio in corso' : 'Salva le impostazioni'}
              </button>
              {modificato && iniziale && (
                <button type="button" className="pulsante pulsante--secondario" onClick={() => setModulo(iniziale)}>
                  Annulla le modifiche
                </button>
              )}
            </div>
            {salvate && <p className="testo-tenue">Ultima modifica il {formattaDataOra(salvate.aggiornato_il)}.</p>}
          </form>
        )}
      </section>

      <section className="scheda scheda--stretta">
        <h2>Foto di rapportini e bolle</h2>
        {spazio === null && <p className="testo-tenue">Caricamento in corso</p>}
        {typeof spazio === 'string' && (
          <p className="messaggio messaggio--errore" role="alert">
            Impossibile leggere lo spazio usato: {spazio}
          </p>
        )}
        {spazio !== null && typeof spazio !== 'string' && (
          <>
            <p>
              {spazio.file === 0
                ? 'Nessuna foto caricata.'
                : `${spazio.file === 1 ? '1 foto' : `${spazio.file} foto`}, ${testoPeso(spazio.byte)} su 1 GB del piano gratuito di Supabase (${Math.max(
                    spazio.byte > 0 ? 1 : 0,
                    Math.round((spazio.byte / SPAZIO_PIANO) * 100),
                  )}%).`}
              {spazio.archivi.length > 1 &&
                ` Rapportini: ${testoPeso(spazio.archivi.find((a) => a.archivio === 'rapportini')?.byte ?? 0)}; bolle: ${testoPeso(spazio.archivi.find((a) => a.archivio === 'bolle')?.byte ?? 0)}.`}
            </p>
            <p className="testo-tenue">
              Le foto vengono ridotte prima del caricamento, circa mezzo mega a rapportino o a bolla. Quando lo spazio si avvicina al limite si passa al piano a pagamento o si tolgono le foto più vecchie: i fogli di carta restano in ufficio.
            </p>
          </>
        )}
      </section>

      <ImpostazioniCampi />

      <section className="scheda scheda--stretta">
        <h2>Password</h2>
        <p>L'accesso dell'ufficio è unico: se cambi la password, aggiornala su Dashlane e avvisa chi la usa.</p>
        <Link to="/reimposta-password" className="pulsante pulsante--secondario">
          Cambia la password
        </Link>
      </section>
    </>
  )
}

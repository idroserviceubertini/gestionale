// Lettura delle foto di un rapportino con Claude.
//
// L'app carica le foto nel bucket "rapportini", crea il rapportino "da_verificare" e chiama questa funzione con il suo id.
// La funzione controlla la richiesta, segna la lettura "in_corso" e risponde subito (202): la lettura continua in sottofondo
// (EdgeRuntime.waitUntil), così chi carica dal telefono può chiudere l'app. In sottofondo legge le foto con i permessi di chi
// chiama (quindi solo l'ufficio), le manda a Claude con le istruzioni di prompt.ts e salva il risultato in
// rapportini.lettura_ia, più data, tipo, cliente, via e comune per l'elenco, con lettura_stato "fatta"; se qualcosa va storto
// scrive lettura_stato "errore" e il messaggio in lettura_errore.
// La chiave dell'API sta nel segreto ANTHROPIC_API_KEY delle Edge Functions, mai nel repository.

import Anthropic from 'npm:@anthropic-ai/sdk@1.18.0'
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { encodeBase64 } from 'jsr:@std/encoding@1/base64'
import { ISTRUZIONI, SCHEMA } from './prompt.ts'

declare const EdgeRuntime: { waitUntil(promessa: Promise<unknown>): void }

/** Una lettura "in_corso" da più di 5 minuti si considera interrotta (la funzione non resta attiva così a lungo). */
const INTERROTTA_DOPO_MS = 5 * 60 * 1000

/** Modelli ammessi, con il prezzo in dollari per milione di token (ingresso, uscita) per stimare il costo. */
const MODELLI: Record<string, { ingresso: number; uscita: number }> = {
  'claude-haiku-5-5': { ingresso: 0.1, uscita: 0.5 },
  'claude-sonnet-5-5': { ingresso: 2, uscita: 10 },
  'claude-opus-5-5': { ingresso: 4, uscita: 20 },
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function risposta(corpo: unknown, stato = 200): Response {
  return new Response(JSON.stringify(corpo), { status: stato, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

class Errore extends Error {
  constructor(messaggio: string, readonly stato = 400) {
    super(messaggio)
  }
}

function chiavePubblica(): string {
  const chiavi = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')
  if (chiavi) {
    const predefinita = (JSON.parse(chiavi) as Record<string, string>)['default']
    if (predefinita) return predefinita
  }
  return Deno.env.get('SUPABASE_ANON_KEY') ?? ''
}

function tipoImmagine(percorso: string, dichiarato: string): 'image/jpeg' | 'image/png' | 'image/webp' {
  if (dichiarato === 'image/png' || percorso.endsWith('.png')) return 'image/png'
  if (dichiarato === 'image/webp' || percorso.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return risposta({ errore: 'Usa POST.' }, 405)

  try {
    const { id, modello: richiesto } = (await req.json().catch(() => ({}))) as { id?: string; modello?: string }
    if (!id) throw new Errore('Manca il rapportino da leggere.')

    const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!apiKey) {
      throw new Errore(
        "Manca la chiave dell'API di Claude: va incollata in Supabase, Edge Functions, Secrets, con il nome ANTHROPIC_API_KEY.",
        500,
      )
    }

    // Client con i permessi di chi chiama: le regole del database lasciano leggere rapportini e foto solo all'ufficio.
    const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', chiavePubblica(), {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: rapportino, error: erroreRapportino } = await supabase
      .from('rapportini')
      .select('id, stato, foto, lettura_stato, lettura_iniziata_il')
      .eq('id', id)
      .maybeSingle()
    if (erroreRapportino) throw new Errore(erroreRapportino.message, 500)
    if (!rapportino) throw new Errore('Rapportino non trovato, o accesso non consentito.', 404)
    if (rapportino.stato !== 'da_verificare') {
      throw new Errore('Il rapportino è già registrato: si rilegge solo un rapportino da verificare.')
    }
    const foto = (rapportino.foto ?? []) as string[]
    if (foto.length === 0) throw new Errore('Il rapportino non ha foto da leggere.')
    if (foto.length > 8) throw new Errore('Troppe foto per un rapportino: al massimo 8.')
    const iniziata = rapportino.lettura_iniziata_il ? Date.parse(rapportino.lettura_iniziata_il) : 0
    if (rapportino.lettura_stato === 'in_corso' && Date.now() - iniziata < INTERROTTA_DOPO_MS) {
      throw new Errore('La lettura di questo rapportino è già in corso: aspetta che finisca.', 409)
    }

    const { data: impostazioni } = await supabase.from('impostazioni').select('modello_lettura').maybeSingle()
    const modello = richiesto && richiesto in MODELLI ? richiesto : (impostazioni?.modello_lettura ?? 'claude-sonnet-5-5')
    if (!(modello in MODELLI)) throw new Errore(`Modello non ammesso: ${modello}.`)

    const { error: erroreAvvio } = await supabase
      .from('rapportini')
      .update({ lettura_stato: 'in_corso', lettura_errore: null, lettura_iniziata_il: new Date().toISOString() })
      .eq('id', id)
      .eq('stato', 'da_verificare')
    if (erroreAvvio) throw new Errore(`Lettura non avviata: ${erroreAvvio.message}`, 500)

    EdgeRuntime.waitUntil(leggi(supabase, apiKey, id, foto, modello))
    return risposta({ stato: 'in_corso', modello }, 202)
  } catch (e) {
    console.error(e)
    return risposta({ errore: messaggioErrore(e) }, e instanceof Errore ? e.stato : 500)
  }
})

/** La lettura vera, in sottofondo: alla fine il rapportino ha lettura_stato "fatta" oppure "errore". */
async function leggi(supabase: SupabaseClient, apiKey: string, id: string, foto: string[], modello: string): Promise<void> {
  const inizio = Date.now()
  try {
    const { data: soprannomi } = await supabase.from('personale_alias').select('alias').order('alias')

    const contenuto: Anthropic.Beta.BetaContentBlockParam[] = []
    for (const [i, percorso] of foto.entries()) {
      const { data: file, error } = await supabase.storage.from('rapportini').download(percorso)
      if (error || !file) throw new Errore(`Foto ${i + 1} non trovata nell'archivio: ${error?.message ?? percorso}`, 500)
      contenuto.push({ type: 'text', text: `Foto ${i + 1} di ${foto.length}` })
      contenuto.push({
        type: 'image',
        source: { type: 'base64', media_type: tipoImmagine(percorso, file.type), data: encodeBase64(await file.arrayBuffer()) },
      })
    }
    const oggi = new Date().toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' })
    const nomi = (soprannomi ?? []).map((s) => s.alias).join(', ')
    contenuto.push({
      type: 'text',
      text:
        `Oggi è il ${oggi}. ` +
        (nomi ? `Soprannomi del personale già registrati (aiutano a leggere i nomi, ma trascrivi quello che vedi): ${nomi}. ` : '') +
        'Leggi il rapportino nelle foto e compila i campi.',
    })

    const client = new Anthropic({ apiKey })
    // Il fallback lato server riprova su un altro modello se una richiesta viene rifiutata dai filtri di sicurezza:
    // con un rapportino non dovrebbe succedere, ma costa niente tenerlo. Haiku non lo prevede.
    const conFallback = modello !== 'claude-haiku-5-5'
    const messaggio = await client.beta.messages.create({
      model: modello,
      max_tokens: 16000,
      system: ISTRUZIONI,
      messages: [{ role: 'user', content: contenuto }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      ...(conFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
    })

    if (messaggio.stop_reason === 'refusal') throw new Errore('Claude non ha letto queste foto (richiesta rifiutata). Riprova o compila a mano.', 502)
    if (messaggio.stop_reason === 'max_tokens') throw new Errore('Lettura interrotta perché troppo lunga. Riprova o compila a mano.', 502)
    const blocco = messaggio.content.find((b) => b.type === 'text')
    if (!blocco || blocco.type !== 'text') throw new Errore('Risposta di Claude senza dati.', 502)
    let dati: Record<string, unknown>
    try {
      dati = JSON.parse(blocco.text)
    } catch {
      throw new Errore('Risposta di Claude non leggibile. Riprova.', 502)
    }

    const prezzo = MODELLI[messaggio.model] ?? MODELLI[modello]
    const uso = messaggio.usage
    const ingresso = (uso.input_tokens ?? 0) + (uso.cache_creation_input_tokens ?? 0) + (uso.cache_read_input_tokens ?? 0)
    const costo = (ingresso * prezzo.ingresso + (uso.output_tokens ?? 0) * prezzo.uscita) / 1_000_000
    const lettura = {
      versione: 1,
      modello: messaggio.model,
      richiesto: modello,
      letto_il: new Date().toISOString(),
      secondi: Math.round((Date.now() - inizio) / 100) / 10,
      token_ingresso: ingresso,
      token_uscita: uso.output_tokens ?? 0,
      costo_usd: Math.round(costo * 10000) / 10000,
      foto: foto.length,
      dati,
    }

    // Per l'elenco: data, tipo, cliente, via e comune come letti. I dati veri li salva l'ufficio dopo la verifica.
    const data = typeof dati.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dati.data) && !Number.isNaN(Date.parse(dati.data)) ? dati.data : null
    const tipo = ['privato', 'azienda', 'magazzino'].includes(String(dati.tipo)) ? String(dati.tipo) : undefined
    const pulito = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
    const { error: erroreSalvataggio } = await supabase
      .from('rapportini')
      .update({
        lettura_ia: lettura,
        lettura_stato: 'fatta',
        lettura_errore: null,
        data,
        ...(tipo ? { tipo } : {}),
        cliente_scritto: pulito(dati.cliente),
        indirizzo_scritto: pulito(dati.via),
        comune_scritto: pulito(dati.comune),
      })
      .eq('id', id)
      .eq('stato', 'da_verificare')
    if (erroreSalvataggio) throw new Errore(`Lettura fatta ma non salvata: ${erroreSalvataggio.message}`, 500)
  } catch (e) {
    console.error(e)
    const { error } = await supabase
      .from('rapportini')
      .update({ lettura_stato: 'errore', lettura_errore: messaggioErrore(e) })
      .eq('id', id)
    if (error) console.error('Errore della lettura non salvato:', error.message)
  }
}

/** Il messaggio da mostrare all'ufficio, in italiano. */
function messaggioErrore(e: unknown): string {
  if (e instanceof Errore) return e.message
  if (e instanceof Anthropic.AuthenticationError) {
    return "La chiave dell'API di Claude non è valida: controlla il segreto ANTHROPIC_API_KEY in Supabase."
  }
  if (e instanceof Anthropic.RateLimitError) return 'Troppe letture insieme: riprova tra un minuto.'
  if (e instanceof Anthropic.APIError) {
    return /credit balance/i.test(e.message)
      ? "Crediti dell'API di Claude esauriti: vanno ricaricati nella Console (platform.claude.com, Billing)."
      : `Errore dell'API di Claude (${e.status ?? 'senza codice'}): ${e.message}`
  }
  return `Errore imprevisto: ${(e as Error).message}`
}

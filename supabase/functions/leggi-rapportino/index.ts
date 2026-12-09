// Lettura delle foto di un rapportino con Claude.
//
// L'app carica le foto nel bucket "rapportini", crea il rapportino "da_verificare" e chiama questa funzione con il suo id.
// La funzione legge le foto con i permessi di chi chiama (quindi solo l'ufficio), le manda a Claude con le istruzioni di
// prompt.ts e salva il risultato in rapportini.lettura_ia, più data, tipo, cliente, via e comune per l'elenco.
// La chiave dell'API sta nel segreto ANTHROPIC_API_KEY delle Edge Functions, mai nel repository.

import Anthropic from 'npm:@anthropic-ai/sdk@1.18.0'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { encodeBase64 } from 'jsr:@std/encoding@1/base64'
import { ISTRUZIONI, SCHEMA } from './prompt.ts'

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
  const inizio = Date.now()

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
      .select('id, stato, foto')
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

    const [{ data: impostazioni }, { data: soprannomi }] = await Promise.all([
      supabase.from('impostazioni').select('modello_lettura').maybeSingle(),
      supabase.from('personale_alias').select('alias').order('alias'),
    ])
    const modello = richiesto && richiesto in MODELLI ? richiesto : (impostazioni?.modello_lettura ?? 'claude-sonnet-5-5')
    if (!(modello in MODELLI)) throw new Errore(`Modello non ammesso: ${modello}.`)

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
        data,
        ...(tipo ? { tipo } : {}),
        cliente_scritto: pulito(dati.cliente),
        indirizzo_scritto: pulito(dati.via),
        comune_scritto: pulito(dati.comune),
      })
      .eq('id', id)
      .eq('stato', 'da_verificare')
    if (erroreSalvataggio) throw new Errore(`Lettura fatta ma non salvata: ${erroreSalvataggio.message}`, 500)

    return risposta({ lettura })
  } catch (e) {
    if (e instanceof Errore) return risposta({ errore: e.message }, e.stato)
    if (e instanceof Anthropic.AuthenticationError) {
      return risposta({ errore: "La chiave dell'API di Claude non è valida: controlla il segreto ANTHROPIC_API_KEY in Supabase." }, 502)
    }
    if (e instanceof Anthropic.RateLimitError) return risposta({ errore: 'Troppe letture insieme: riprova tra un minuto.' }, 429)
    if (e instanceof Anthropic.APIError) {
      const credito = /credit balance/i.test(e.message)
      return risposta(
        {
          errore: credito
            ? 'Crediti dell\'API di Claude esauriti: vanno ricaricati nella Console (platform.claude.com, Billing).'
            : `Errore dell'API di Claude (${e.status ?? 'senza codice'}): ${e.message}`,
        },
        502,
      )
    }
    console.error(e)
    return risposta({ errore: `Errore imprevisto: ${(e as Error).message}` }, 500)
  }
})

// Scadenze nel calendario Google.
//
// Allinea il calendario "Scadenze Idroservice" (impostazioni.calendario_id, condiviso con l'account di servizio con il
// permesso di modificare gli eventi) alle scadenze aperte di v_calendario_scadenze: un evento di tutto il giorno per ogni
// scadenza, alla data di scadenza. Gli eventi del gestionale hanno la proprietà privata gestionale=1 e la chiave
// "origine:id"; l'impronta del contenuto evita di riscrivere quelli che non sono cambiati. Gli eventi aggiunti a mano nel
// calendario non si toccano.
//
// Due modi di chiamarla, come avvisi-scadenze: ogni 15 minuti da pg_cron (private.chiama_calendario_scadenze) con
// l'intestazione x-avvisi-gettone, solo se il calendario è attivo; dall'app con l'accesso dell'ufficio (Sincronizza adesso).
// La chiave dell'account di servizio (il file JSON di Google Cloud) sta nel segreto GOOGLE_SERVICE_ACCOUNT, mai nel repository.
// Pubblicata con verify_jwt disattivo, perché pg_cron non ha un accesso: i controlli sono qui sotto.

import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const INDIRIZZO_APP = Deno.env.get('INDIRIZZO_APP') ?? 'https://gestionale.idroservicesrlubertini.workers.dev'
const FUSO = 'Europe/Rome'
const API = 'https://www.googleapis.com/calendar/v3'

const AMBITI: Record<string, string> = {
  azienda: 'Azienda',
  mezzo: 'Mezzi',
  personale: 'Personale',
  cliente: 'Clienti',
  attrezzatura: 'Attrezzature',
}

interface Voce {
  origine: string
  id: string
  tipo_nome: string
  ambito: string
  titolo: string
  data_scadenza: string
  ente: string | null
}

interface Evento {
  id?: string
  summary: string
  description: string
  start: { date: string }
  end: { date: string }
  transparency: 'transparent'
  extendedProperties: { private: Record<string, string> }
}

interface EventoGoogle {
  id: string
  extendedProperties?: { private?: Record<string, string> }
}

function risposta(corpo: unknown, stato = 200): Response {
  return new Response(JSON.stringify(corpo), { status: stato, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

function chiave(nome: 'SUPABASE_SECRET_KEYS' | 'SUPABASE_PUBLISHABLE_KEYS', riserva: string): string {
  const chiavi = Deno.env.get(nome)
  if (chiavi) {
    const predefinita = (JSON.parse(chiavi) as Record<string, string>)['default']
    if (predefinita) return predefinita
  }
  return Deno.env.get(riserva) ?? ''
}

function base64url(dati: Uint8Array | string): string {
  const byte = typeof dati === 'string' ? new TextEncoder().encode(dati) : dati
  let binario = ''
  for (const b of byte) binario += String.fromCharCode(b)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Token di accesso di Google per l'account di servizio (JWT firmato RS256, scambiato con oauth2.googleapis.com). */
async function tokenGoogle(): Promise<string> {
  const testo = Deno.env.get('GOOGLE_SERVICE_ACCOUNT')
  if (!testo) {
    throw new Error(
      "Manca la chiave dell'account di servizio: va incollata in Supabase, Edge Functions, Secrets, con il nome GOOGLE_SERVICE_ACCOUNT.",
    )
  }
  let account: { client_email?: string; private_key?: string }
  try {
    account = JSON.parse(testo)
  } catch {
    throw new Error('Il segreto GOOGLE_SERVICE_ACCOUNT non è il contenuto completo del file JSON della chiave.')
  }
  if (!account.client_email || !account.private_key) {
    throw new Error('Il segreto GOOGLE_SERVICE_ACCOUNT non ha client_email e private_key: incolla tutto il file JSON della chiave.')
  }
  const pem = account.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '')
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0))
  const chiavePrivata = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const adesso = Math.floor(Date.now() / 1000)
  const intestazione = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const contenuto = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/calendar.events',
      aud: 'https://oauth2.googleapis.com/token',
      iat: adesso,
      exp: adesso + 3600,
    }),
  )
  const firma = new Uint8Array(
    await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chiavePrivata, new TextEncoder().encode(`${intestazione}.${contenuto}`)),
  )
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${intestazione}.${contenuto}.${base64url(firma)}`,
    }),
  })
  const corpo = (await r.json().catch(() => ({}))) as { access_token?: string; error_description?: string; error?: string }
  if (!r.ok || !corpo.access_token) {
    throw new Error(`Google non ha dato l'accesso: ${corpo.error_description ?? corpo.error ?? r.status}`)
  }
  return corpo.access_token
}

async function google<T>(token: string, metodo: string, percorso: string, corpo?: unknown): Promise<T> {
  for (let tentativo = 0; ; tentativo++) {
    const r = await fetch(`${API}${percorso}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    if (r.ok) return (r.status === 204 ? undefined : await r.json()) as T
    const errore = (await r.json().catch(() => ({}))) as { error?: { message?: string } }
    const messaggio = errore.error?.message ?? `errore ${r.status}`
    // Troppe richieste insieme: si aspetta e si riprova, al massimo 4 volte.
    if ((r.status === 403 || r.status === 429) && /rate limit/i.test(messaggio) && tentativo < 4) {
      await new Promise((fatto) => setTimeout(fatto, 1000 * 2 ** tentativo))
      continue
    }
    if (metodo === 'DELETE' && r.status === 410) return undefined as T
    if (r.status === 404 && metodo === 'GET') {
      throw new Error("Calendario non trovato: controlla l'ID nelle Impostazioni e che sia condiviso con l'account di servizio.")
    }
    throw new Error(`Google Calendar: ${messaggio}`)
  }
}

function giornoDopo(data: string): string {
  const d = new Date(`${data}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

async function impronta(testo: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(testo)))
  return Array.from(hash.slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function eventoDa(voce: Voce): Promise<Evento> {
  const indirizzo =
    voce.origine === 'personale' ? `${INDIRIZZO_APP}/personale/documenti/${voce.id}` : `${INDIRIZZO_APP}/scadenze/${voce.id}`
  const descrizione = [
    `${AMBITI[voce.ambito] ?? voce.ambito} · ${voce.tipo_nome}`,
    voce.ente ? `Ente: ${voce.ente}` : '',
    `Nel gestionale: ${indirizzo}`,
    'Evento scritto dal gestionale: si aggiorna da solo, le modifiche fatte qui si perdono.',
  ]
    .filter(Boolean)
    .join('\n')
  const evento: Evento = {
    summary: voce.titolo,
    description: descrizione,
    start: { date: voce.data_scadenza },
    end: { date: giornoDopo(voce.data_scadenza) },
    transparency: 'transparent',
    extendedProperties: { private: { gestionale: '1', chiave: `${voce.origine}:${voce.id}` } },
  }
  evento.extendedProperties.private.impronta = await impronta(
    JSON.stringify([evento.summary, evento.description, evento.start.date]),
  )
  return evento
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return risposta({ errore: 'Usa POST.' }, 405)

  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const admin = createClient(url, chiave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Chi chiama: pg_cron con il gettone, oppure l'ufficio dall'app con Sincronizza adesso.
  const gettone = req.headers.get('x-avvisi-gettone')
  let manuale = false
  if (gettone) {
    const { data: valido, error } = await admin.rpc('token_avvisi_valido', { gettone })
    if (error || valido !== true) return risposta({ errore: 'Chiamata non autorizzata.' }, 401)
  } else {
    const utente = createClient(url, chiave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: profilo } = await utente.from('profili').select('ruolo').maybeSingle()
    if (profilo?.ruolo !== 'ufficio') return risposta({ errore: "Solo l'ufficio può sincronizzare il calendario." }, 403)
    manuale = true
  }

  const { data: impostazioni, error: erroreImpostazioni } = await admin
    .from('impostazioni')
    .select('calendario_attivo, calendario_id')
    .eq('id', true)
    .single()
  if (erroreImpostazioni || !impostazioni) {
    return risposta({ errore: `Impostazioni non lette: ${erroreImpostazioni?.message ?? 'riga mancante'}` }, 500)
  }
  if (!manuale && !impostazioni.calendario_attivo) return risposta({ fatto: false, motivo: 'Calendario spento.' })

  const quando = new Intl.DateTimeFormat('it-IT', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' }).format(new Date())

  try {
    const calendario = (impostazioni.calendario_id ?? '').trim()
    if (!calendario) throw new Error("Manca l'ID del calendario nelle Impostazioni.")
    const base = `/calendars/${encodeURIComponent(calendario)}/events`

    const { data: voci, error: erroreVoci } = await admin
      .from('v_calendario_scadenze')
      .select('origine, id, tipo_nome, ambito, titolo, data_scadenza, ente')
    if (erroreVoci) throw new Error(`Scadenze non lette: ${erroreVoci.message}`)

    const token = await tokenGoogle()

    // Eventi già scritti dal gestionale.
    const esistenti = new Map<string, EventoGoogle>()
    const doppi: EventoGoogle[] = []
    let pagina: string | undefined
    do {
      const parametri = new URLSearchParams({ privateExtendedProperty: 'gestionale=1', maxResults: '2500', showDeleted: 'false' })
      if (pagina) parametri.set('pageToken', pagina)
      const elenco: { items?: EventoGoogle[]; nextPageToken?: string } = await google(token, 'GET', `${base}?${parametri}`)
      for (const e of elenco.items ?? []) {
        const k = e.extendedProperties?.private?.chiave
        if (!k) continue
        if (esistenti.has(k)) doppi.push(e)
        else esistenti.set(k, e)
      }
      pagina = elenco.nextPageToken
    } while (pagina)

    let nuovi = 0
    let aggiornati = 0
    let tolti = 0
    const volute = new Set<string>()
    for (const voce of (voci ?? []) as Voce[]) {
      const evento = await eventoDa(voce)
      const k = evento.extendedProperties.private.chiave
      volute.add(k)
      const presente = esistenti.get(k)
      if (!presente) {
        await google(token, 'POST', base, evento)
        nuovi++
      } else if (presente.extendedProperties?.private?.impronta !== evento.extendedProperties.private.impronta) {
        await google(token, 'PUT', `${base}/${encodeURIComponent(presente.id)}`, evento)
        aggiornati++
      }
    }
    for (const [k, e] of esistenti) {
      if (volute.has(k)) continue
      await google(token, 'DELETE', `${base}/${encodeURIComponent(e.id)}`)
      tolti++
    }
    for (const e of doppi) {
      await google(token, 'DELETE', `${base}/${encodeURIComponent(e.id)}`)
      tolti++
    }

    const cambi = [nuovi && `${nuovi} nuovi`, aggiornati && `${aggiornati} aggiornati`, tolti && `${tolti} tolti`].filter(Boolean)
    const esito = `Sincronizzato il ${quando}: ${volute.size} eventi${cambi.length ? ` (${cambi.join(', ')})` : ', nessun cambiamento'}.`
    await admin
      .from('impostazioni')
      .update({ calendario_ultimo_esito: esito, calendario_ultima_sincronizzazione: new Date().toISOString() })
      .eq('id', true)
    return risposta({ fatto: true, esito })
  } catch (e) {
    const esito = `Sincronizzazione non riuscita il ${quando}: ${(e as Error).message}`
    await admin.from('impostazioni').update({ calendario_ultimo_esito: esito }).eq('id', true)
    return risposta({ fatto: false, errore: esito }, 502)
  }
})

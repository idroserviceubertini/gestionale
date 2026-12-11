// Avvisi delle scadenze via email, con Resend.
//
// Due modi di chiamarla:
// - ogni ora da pg_cron (private.chiama_avvisi_scadenze), con l'intestazione x-avvisi-gettone: la mail parte solo se gli
//   avvisi sono attivi, se è arrivata l'ora delle Impostazioni, se dall'ultimo invio sono passati i giorni scelti e se c'è
//   qualcosa da guardare;
// - dall'app, con { prova: true } e l'accesso dell'ufficio: la mail parte subito, anche se gli avvisi sono spenti o se non
//   c'è niente, e non sposta il prossimo invio programmato.
// Il contenuto viene da v_calendario_scadenze: scadenze aperte e ultimo documento di ogni persona e tipo, con la data
// dell'avviso (scadenza meno preavviso). Si manda tutto quello che ha la data dell'avviso passata: le scadute e quelle in arrivo.
// La chiave di Resend sta nel segreto RESEND_API_KEY delle Edge Functions, mai nel repository.
// Pubblicata con verify_jwt disattivo, perché pg_cron non ha un accesso: i controlli sono qui sotto.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const INDIRIZZO_APP = Deno.env.get('INDIRIZZO_APP') ?? 'https://gestionale.idroservicesrlubertini.workers.dev'
const MITTENTE_DI_PROVA = 'Gestionale Idroservice <onboarding@resend.dev>'
const FUSO = 'Europe/Rome'

interface Voce {
  origine: string
  tipo_nome: string
  ambito: string
  titolo: string
  data_scadenza: string
  data_avviso: string | null
  ente: string | null
}

function risposta(corpo: unknown, stato = 200): Response {
  return new Response(JSON.stringify(corpo), { status: stato, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

function chiaveDiServizio(): string {
  const chiavi = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (chiavi) {
    const predefinita = (JSON.parse(chiavi) as Record<string, string>)['default']
    if (predefinita) return predefinita
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
}

function chiavePubblica(): string {
  const chiavi = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')
  if (chiavi) {
    const predefinita = (JSON.parse(chiavi) as Record<string, string>)['default']
    if (predefinita) return predefinita
  }
  return Deno.env.get('SUPABASE_ANON_KEY') ?? ''
}

/** Data (AAAA-MM-GG) e ora di adesso in Italia. */
function adessoInItalia(): { oggi: string; ora: number } {
  const parti = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: FUSO,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  )
  return { oggi: `${parti.year}-${parti.month}-${parti.day}`, ora: Number(parti.hour) }
}

function dataInItalia(istante: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(istante),
  )
}

function giorniTra(da: string, a: string): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${da}T00:00:00Z`)) / 86400000)
}

function dataItaliana(data: string): string {
  const [a, m, g] = data.split('-')
  return `${g}/${m}/${a}`
}

function html(testo: string): string {
  return testo.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const AMBITI: Record<string, string> = {
  azienda: 'Azienda',
  mezzo: 'Mezzi',
  personale: 'Personale',
  cliente: 'Clienti',
  attrezzatura: 'Attrezzature',
}

function quando(voce: Voce, oggi: string): string {
  const giorni = giorniTra(oggi, voce.data_scadenza)
  if (giorni < 0) return giorni === -1 ? 'scaduta ieri' : `scaduta da ${-giorni} giorni`
  if (giorni === 0) return 'scade oggi'
  if (giorni === 1) return 'scade domani'
  return `tra ${giorni} giorni`
}

function componiMail(voci: Voce[], oggi: string): { oggetto: string; html: string; testo: string } {
  const scadute = voci.filter((v) => v.data_scadenza < oggi)
  const inArrivo = voci.filter((v) => v.data_scadenza >= oggi)
  const collegamento = `${INDIRIZZO_APP}/scadenze?vista=da-guardare`

  const parti: string[] = []
  if (scadute.length) parti.push(scadute.length === 1 ? '1 scaduta' : `${scadute.length} scadute`)
  if (inArrivo.length) parti.push(inArrivo.length === 1 ? '1 in arrivo' : `${inArrivo.length} in arrivo`)
  const oggetto = voci.length ? `Scadenze: ${parti.join(', ')}` : 'Scadenze: niente da guardare'

  const tabella = (titolo: string, elenco: Voce[], colore: string) => {
    if (!elenco.length) return ''
    const righe = elenco
      .map(
        (v) => `<tr>
  <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;white-space:nowrap">${dataItaliana(v.data_scadenza)}<br><span style="color:${colore};font-size:12px">${quando(v, oggi)}</span></td>
  <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb">${html(v.titolo)}<br><span style="color:#6b7280;font-size:12px">${html(
          [AMBITI[v.ambito] ?? v.ambito, v.tipo_nome, v.ente].filter(Boolean).join(' · '),
        )}</span></td>
</tr>`,
      )
      .join('\n')
    return `<h2 style="font-size:16px;margin:20px 0 6px;color:${colore}">${titolo} (${elenco.length})</h2>
<table style="border-collapse:collapse;width:100%;font-size:14px">${righe}</table>`
  }

  const corpo = voci.length
    ? `${tabella('Scadute', scadute, '#b91c1c')}${tabella('In arrivo', inArrivo, '#b45309')}`
    : '<p>Nessuna scadenza scaduta o entrata nel preavviso.</p>'

  const pagina = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#111827;max-width:640px;margin:0 auto;padding:16px">
<h1 style="font-size:18px;margin:0 0 4px">Scadenze da guardare</h1>
<p style="margin:0;color:#6b7280">Situazione al ${dataItaliana(oggi)}, dal gestionale Idroservice.</p>
${corpo}
<p style="margin-top:20px"><a href="${collegamento}" style="color:#1d4ed8">Apri le scadenze nel gestionale</a></p>
<p style="color:#6b7280;font-size:12px">Una scadenza esce da questa mail quando la segni fatta o registri il rinnovo. Frequenza, ora e destinatari si cambiano in Impostazioni.</p>
</body></html>`

  const riga = (v: Voce) => `- ${dataItaliana(v.data_scadenza)} (${quando(v, oggi)}): ${v.titolo}${v.ente ? `, ${v.ente}` : ''}`
  const testo = [
    `Scadenze da guardare al ${dataItaliana(oggi)}`,
    scadute.length ? `\nScadute (${scadute.length})\n${scadute.map(riga).join('\n')}` : '',
    inArrivo.length ? `\nIn arrivo (${inArrivo.length})\n${inArrivo.map(riga).join('\n')}` : '',
    voci.length ? '' : '\nNessuna scadenza scaduta o entrata nel preavviso.',
    `\nApri le scadenze: ${collegamento}`,
  ]
    .filter(Boolean)
    .join('\n')

  return { oggetto, html: pagina, testo }
}

async function mandaMail(
  chiave: string,
  mittente: string,
  destinatari: string[],
  mail: { oggetto: string; html: string; testo: string },
): Promise<string> {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${chiave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: mittente, to: destinatari, subject: mail.oggetto, html: mail.html, text: mail.testo }),
  })
  const corpo = (await r.json().catch(() => ({}))) as { id?: string; message?: string; name?: string }
  if (!r.ok) throw new Error(`Resend ha rifiutato la mail (${r.status}): ${corpo.message ?? corpo.name ?? 'errore sconosciuto'}`)
  return corpo.id ?? ''
}

async function registraEsito(admin: SupabaseClient, esito: string, inviata: boolean) {
  const valori: Record<string, string> = { avvisi_ultimo_esito: esito }
  if (inviata) valori.avvisi_ultimo_invio = new Date().toISOString()
  await admin.from('impostazioni').update(valori).eq('id', true)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return risposta({ errore: 'Usa POST.' }, 405)

  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', chiaveDiServizio(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Chi chiama: pg_cron con il gettone, oppure l'ufficio dall'app per una prova.
  const gettone = req.headers.get('x-avvisi-gettone')
  let prova = false
  if (gettone) {
    const { data: valido, error } = await admin.rpc('token_avvisi_valido', { gettone })
    if (error || valido !== true) return risposta({ errore: 'Chiamata non autorizzata.' }, 401)
  } else {
    const utente = createClient(Deno.env.get('SUPABASE_URL') ?? '', chiavePubblica(), {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: profilo } = await utente.from('profili').select('ruolo').maybeSingle()
    if (profilo?.ruolo !== 'ufficio') return risposta({ errore: "Solo l'ufficio può mandare la mail di prova." }, 403)
    prova = true
  }

  const { data: impostazioni, error: erroreImpostazioni } = await admin
    .from('impostazioni')
    .select('avvisi_attivi, avvisi_destinatari, avvisi_ogni_giorni, avvisi_ora, avvisi_mittente, avvisi_ultimo_invio')
    .eq('id', true)
    .single()
  if (erroreImpostazioni || !impostazioni) {
    return risposta({ errore: `Impostazioni non lette: ${erroreImpostazioni?.message ?? 'riga mancante'}` }, 500)
  }

  const { oggi, ora } = adessoInItalia()

  if (!prova) {
    if (!impostazioni.avvisi_attivi) return risposta({ inviata: false, motivo: 'Avvisi spenti.' })
    if (ora < impostazioni.avvisi_ora) return risposta({ inviata: false, motivo: "Non è ancora l'ora." })
    if (impostazioni.avvisi_ultimo_invio) {
      const passati = giorniTra(dataInItalia(impostazioni.avvisi_ultimo_invio), oggi)
      if (passati < impostazioni.avvisi_ogni_giorni) return risposta({ inviata: false, motivo: 'Non è ancora il giorno.' })
    }
  }

  const { data: voci, error: erroreVoci } = await admin
    .from('v_calendario_scadenze')
    .select('origine, tipo_nome, ambito, titolo, data_scadenza, data_avviso, ente')
    .lte('data_avviso', oggi)
    .order('data_scadenza')
  if (erroreVoci) return risposta({ errore: `Scadenze non lette: ${erroreVoci.message}` }, 500)

  if (!prova && !voci?.length) return risposta({ inviata: false, motivo: 'Niente da guardare.' })

  const destinatari = impostazioni.avvisi_destinatari
    .split(/[,;\s]+/)
    .map((d: string) => d.trim())
    .filter(Boolean)
  const chiave = Deno.env.get('RESEND_API_KEY')
  const quandoOra = new Intl.DateTimeFormat('it-IT', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' }).format(new Date())

  try {
    if (!chiave) throw new Error('Manca la chiave di Resend: va incollata in Supabase, Edge Functions, Secrets, con il nome RESEND_API_KEY.')
    if (!destinatari.length) throw new Error('Nessun destinatario nelle Impostazioni.')
    const mail = componiMail((voci ?? []) as Voce[], oggi)
    await mandaMail(chiave, impostazioni.avvisi_mittente?.trim() || MITTENTE_DI_PROVA, destinatari, mail)
    const esito = `${prova ? 'Prova mandata' : 'Mail mandata'} il ${quandoOra} a ${destinatari.join(', ')}: ${mail.oggetto.replace('Scadenze: ', '')}.`
    await registraEsito(admin, esito, !prova)
    return risposta({ inviata: true, esito })
  } catch (e) {
    const esito = `${prova ? 'Prova non riuscita' : 'Invio non riuscito'} il ${quandoOra}: ${(e as Error).message}`
    await registraEsito(admin, esito, false)
    return risposta({ inviata: false, errore: esito }, 502)
  }
})

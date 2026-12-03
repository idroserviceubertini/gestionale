import { supabase, type Riga } from './supabase'

export type Persona = Riga<'personale'>

/** Persona con i soprannomi scritti sui rapportini (tabella `personale_alias`). */
export type PersonaConSoprannomi = Persona & { soprannomi: string[] }

/** "Gobbi Stefano" per l'elenco, ordinabile per cognome. */
export function nomeCompleto(p: Pick<Persona, 'nome' | 'cognome'>): string {
  return [p.cognome, p.nome].filter(Boolean).join(' ')
}

/** "Stefano Gobbi" per i testi. */
export function nomeCognome(p: Pick<Persona, 'nome' | 'cognome'>): string {
  return [p.nome, p.cognome].filter(Boolean).join(' ')
}

/** Nel database i soprannomi sono in minuscolo: "ste" si mostra come "Ste". */
export function mostraSoprannome(soprannome: string): string {
  return soprannome.replace(/(^|[\s.'-])(\p{L})/gu, (_, prima: string, lettera: string) => prima + lettera.toUpperCase())
}

/** Un soprannome per riga, senza spazi doppi, in minuscolo e senza ripetizioni: come li vuole il database. */
export function normalizzaSoprannomi(testo: string): string[] {
  const soprannomi: string[] = []
  for (const riga of testo.split(/[\n,;]/)) {
    const s = riga.replace(/\s+/g, ' ').trim().toLowerCase()
    if (s && !soprannomi.includes(s)) soprannomi.push(s)
  }
  return soprannomi
}

/** Avvisi della scheda: segnalano senza bloccare il salvataggio. */
/** Telefono ed email sono facoltativi: per i dipendenti non servono, quindi non generano avvisi. */
export function avvisiPersona(p: Pick<PersonaConSoprannomi, 'cognome' | 'soprannomi' | 'attivo'>): string[] {
  const avvisi: string[] = []
  if (p.attivo && p.soprannomi.length === 0)
    avvisi.push('Nessun soprannome: la lettura dei rapportini la riconoscerà solo da nome e cognome.')
  if (!p.cognome) avvisi.push('Manca il cognome.')
  return avvisi
}

const confronto = new Intl.Collator('it', { sensitivity: 'base' })

export function ordinaPersone<T extends Pick<Persona, 'nome' | 'cognome'>>(persone: T[]): T[] {
  return [...persone].sort((a, b) => confronto.compare(nomeCompleto(a), nomeCompleto(b)))
}

/** Tutto il personale con i soprannomi. Sono poche decine di righe: si legge tutto in una volta. */
export async function caricaPersonale(): Promise<PersonaConSoprannomi[]> {
  const [persone, soprannomi] = await Promise.all([
    supabase.from('personale').select('*'),
    supabase.from('personale_alias').select('alias, personale_id').order('alias'),
  ])
  if (persone.error) throw new Error(persone.error.message)
  if (soprannomi.error) throw new Error(soprannomi.error.message)
  const perPersona = new Map<string, string[]>()
  for (const s of soprannomi.data) perPersona.set(s.personale_id, [...(perPersona.get(s.personale_id) ?? []), s.alias])
  return ordinaPersone(persone.data.map((p) => ({ ...p, soprannomi: perPersona.get(p.id) ?? [] })))
}

/** Soprannomi già assegnati ad altre persone: ogni soprannome riconosce una sola persona. */
export async function soprannomiDiAltri(
  soprannomi: string[],
  escludiId: string | undefined,
): Promise<{ soprannome: string; persona: string; id: string }[]> {
  if (soprannomi.length === 0) return []
  const { data, error } = await supabase
    .from('personale_alias')
    .select('alias, personale_id, personale(nome, cognome)')
    .in('alias', soprannomi)
  if (error) throw new Error(error.message)
  return data
    .filter((r) => r.personale_id !== escludiId)
    .map((r) => ({
      soprannome: r.alias,
      id: r.personale_id,
      persona: r.personale ? nomeCognome(r.personale) : 'un\'altra persona',
    }))
}

/** Allinea i soprannomi salvati a quelli della scheda: toglie quelli spariti, aggiunge i nuovi. */
export async function salvaSoprannomi(personaId: string, nuovi: string[], attuali: string[]): Promise<void> {
  const daTogliere = attuali.filter((s) => !nuovi.includes(s))
  const daAggiungere = nuovi.filter((s) => !attuali.includes(s))
  if (daTogliere.length > 0) {
    const { error } = await supabase.from('personale_alias').delete().eq('personale_id', personaId).in('alias', daTogliere)
    if (error) throw new Error(error.message)
  }
  if (daAggiungere.length > 0) {
    const { error } = await supabase
      .from('personale_alias')
      .insert(daAggiungere.map((alias) => ({ alias, personale_id: personaId })))
    if (error) throw new Error(error.message)
  }
}

export async function soprannomiDi(personaId: string): Promise<string[]> {
  const { data, error } = await supabase.from('personale_alias').select('alias').eq('personale_id', personaId).order('alias')
  if (error) throw new Error(error.message)
  return data.map((r) => r.alias)
}

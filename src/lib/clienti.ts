import { supabase, type Riga } from './supabase'

export type Cliente = Riga<'clienti'>

// Stesse categorie del controllo "check" sulla colonna clienti.categoria.
export const CATEGORIE = [
  { valore: 'privato', etichetta: 'Privato' },
  { valore: 'azienda_collaboratrice', etichetta: 'Azienda collaboratrice' },
  { valore: 'azienda_finale', etichetta: 'Azienda finale' },
  { valore: 'amministratore_condominio', etichetta: 'Amministratore di condominio' },
] as const

export type Categoria = (typeof CATEGORIE)[number]['valore']

export function etichettaCategoria(valore: string): string {
  return CATEGORIE.find((c) => c.valore === valore)?.etichetta ?? valore
}

export function eCategoria(valore: string): valore is Categoria {
  return CATEGORIE.some((c) => c.valore === valore)
}

export function eAzienda(categoria: string): boolean {
  return categoria === 'azienda_collaboratrice' || categoria === 'azienda_finale'
}

/** Riconosce la categoria scritta a parole in un file, per esempio "Azienda finale" o "privati". */
export function riconosciCategoria(testo: string): Categoria | null {
  const t = testo.toLowerCase().replace(/[^a-z]/g, '')
  if (!t) return null
  if (t.startsWith('privat')) return 'privato'
  if (t.includes('collabor')) return 'azienda_collaboratrice'
  if (t.includes('finale')) return 'azienda_finale'
  if (t.includes('condomin') || t.includes('amministrat')) return 'amministratore_condominio'
  return null
}

// Forme societarie nel nome, scritte con o senza punti: S.R.L., SNC, Soc. Coop., S.p.A.
const FORMA_SOCIETARIA = /\b(SRLS?|SNC|SAS|SPA|SCARL|COOP\w*|SOCCOOP\w*)\b/

/**
 * Categoria proposta dai dati, da controllare: "condominio" nel nome; azienda finale con partita IVA,
 * codice fiscale numerico o forma societaria nel nome; altrimenti privato. Non distingue collaboratrici e finali.
 */
export function proponiCategoria(dati: { denominazione: string; partita_iva: string | null; codice_fiscale: string | null }): Categoria {
  if (/\bcondomin/i.test(dati.denominazione)) return 'amministratore_condominio'
  if (dati.partita_iva || /^\d{11}$/.test(dati.codice_fiscale ?? '')) return 'azienda_finale'
  if (FORMA_SOCIETARIA.test(dati.denominazione.toUpperCase().replace(/\./g, ''))) return 'azienda_finale'
  return 'privato'
}

// ---------------------------------------------------------------------------
// Pulizia dei valori: la usano la scheda al salvataggio e l'import.
// ---------------------------------------------------------------------------

/** Toglie gli spazi in testa e in coda e quelli doppi. Stringa vuota diventa null. */
export function pulisciTesto(valore: string | null | undefined): string | null {
  const t = (valore ?? '').replace(/\s+/g, ' ').trim()
  return t === '' ? null : t
}

const PAROLE_MINUSCOLE = new Set(['a', 'al', 'da', 'dal', 'de', 'dei', 'del', 'della', 'delle', 'di', 'e', 'in', 'sul', 'sulla'])

/** "FALCONARA MARITTIMA" diventa "Falconara Marittima", "monte san vito" diventa "Monte San Vito". */
export function normalizzaComune(valore: string | null | undefined): string | null {
  const t = pulisciTesto(valore)
  if (!t) return null
  return t
    .toLowerCase()
    .split(' ')
    .map((parola, i) => {
      if (i > 0 && PAROLE_MINUSCOLE.has(parola)) return parola
      return parola.replace(/(^|[-'])(\p{L})/gu, (_, prima: string, lettera: string) => prima + lettera.toUpperCase())
    })
    .join(' ')
}

export function normalizzaProvincia(valore: string | null | undefined): string | null {
  const t = pulisciTesto(valore)
  return t ? t.toUpperCase() : null
}

/** Solo cifre; un CAP letto come numero da Excel (es. 100 per 00100) riprende gli zeri iniziali. */
export function normalizzaCap(valore: string | null | undefined): string | null {
  const t = pulisciTesto(valore)
  if (!t) return null
  const cifre = t.replace(/\s/g, '')
  if (/^\d{3,4}$/.test(cifre) && Number(cifre) < 1000) return cifre.padStart(5, '0')
  return cifre
}

/** Senza spazi né prefisso IT; se Excel ha perso gli zeri iniziali li rimette. */
export function normalizzaPartitaIva(valore: string | null | undefined): string | null {
  const t = pulisciTesto(valore)
  if (!t) return null
  let p = t.toUpperCase().replace(/[\s.\-/]/g, '')
  if (p.startsWith('IT') && /^IT\d{11}$/.test(p)) p = p.slice(2)
  if (/^\d{8,10}$/.test(p)) p = p.padStart(11, '0')
  return p
}

export function normalizzaCodiceFiscale(valore: string | null | undefined): string | null {
  const t = pulisciTesto(valore)
  if (!t) return null
  const c = t.toUpperCase().replace(/[\s.\-/]/g, '')
  if (/^\d{8,10}$/.test(c)) return c.padStart(11, '0')
  return c
}

/** Toglie spazi, trattini, barre e punti: "339-4120381" diventa "3394120381". Il + iniziale resta. */
export function normalizzaTelefono(valore: string | null | undefined): string | null {
  const t = pulisciTesto(valore)
  if (!t) return null
  const piu = t.startsWith('+') ? '+' : ''
  const cifre = t.replace(/[^\d]/g, '')
  return cifre ? piu + cifre : t
}

export function normalizzaEmail(valore: string | null | undefined): string | null {
  const t = pulisciTesto(valore)
  return t ? t.replace(/\s/g, '').toLowerCase() : null
}

// ---------------------------------------------------------------------------
// Controlli formali: danno solo avvisi, non bloccano mai il salvataggio.
// ---------------------------------------------------------------------------

/** Partita IVA italiana: 11 cifre con la cifra di controllo corretta. */
export function partitaIvaValida(p: string): boolean {
  if (!/^\d{11}$/.test(p)) return false
  let somma = 0
  for (let i = 0; i < 10; i++) {
    let n = Number(p[i])
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    somma += n
  }
  return (10 - (somma % 10)) % 10 === Number(p[10])
}

const DISPARI: Record<string, number> = {
  '0': 1, '1': 0, '2': 5, '3': 7, '4': 9, '5': 13, '6': 15, '7': 17, '8': 19, '9': 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18,
  N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
}

/** Codice fiscale di persona (16 caratteri con il carattere di controllo) o di società (11 cifre). */
export function codiceFiscaleValido(c: string): boolean {
  if (/^\d{11}$/.test(c)) return partitaIvaValida(c)
  if (!/^[A-Z0-9]{16}$/.test(c)) return false
  let somma = 0
  for (let i = 0; i < 15; i++) {
    const ch = c[i]
    if (i % 2 === 0) somma += DISPARI[ch]
    else somma += /\d/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 65
  }
  return String.fromCharCode(65 + (somma % 26)) === c[15]
}

export function capValido(cap: string): boolean {
  return /^\d{5}$/.test(cap)
}

export function emailValida(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

type DatiControllati = Pick<Cliente, 'categoria' | 'partita_iva' | 'codice_fiscale' | 'cap' | 'email' | 'pec'>

/** Avvisi sui dati di un cliente, mostrati in scheda e usati dal filtro dell'elenco. */
export function avvisiCliente(c: DatiControllati): string[] {
  const avvisi: string[] = []
  if (eAzienda(c.categoria) && !c.partita_iva) avvisi.push('Azienda senza partita IVA')
  if (c.partita_iva && !partitaIvaValida(c.partita_iva)) avvisi.push('Partita IVA non valida')
  if (c.codice_fiscale && !codiceFiscaleValido(c.codice_fiscale)) avvisi.push('Codice fiscale non valido')
  if (c.cap && !capValido(c.cap)) avvisi.push('CAP non valido: servono 5 cifre')
  if (c.email && !emailValida(c.email)) avvisi.push('Email non valida')
  if (c.pec && !emailValida(c.pec)) avvisi.push('PEC non valida')
  return avvisi
}

export function haRecapiti(c: Pick<Cliente, 'telefono' | 'cellulare' | 'email' | 'pec'>): boolean {
  return Boolean(c.telefono || c.cellulare || c.email || c.pec)
}

/** Chiave per confrontare le denominazioni: minuscole, senza accenti, punteggiatura e spazi. */
export function chiaveDenominazione(denominazione: string): string {
  return denominazione
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/**
 * Per ogni cliente, gli altri clienti con la stessa partita IVA, lo stesso codice fiscale
 * o la stessa denominazione. Serve al filtro "Possibili doppioni" dell'elenco.
 */
export function trovaDoppioni(clienti: Cliente[]): Map<string, Cliente[]> {
  const gruppi = new Map<string, Cliente[]>()
  const aggiungi = (chiave: string, c: Cliente) => {
    const gruppo = gruppi.get(chiave)
    if (gruppo) gruppo.push(c)
    else gruppi.set(chiave, [c])
  }
  for (const c of clienti) {
    if (c.partita_iva) aggiungi(`p:${c.partita_iva}`, c)
    if (c.codice_fiscale) aggiungi(`c:${c.codice_fiscale}`, c)
    const d = chiaveDenominazione(c.denominazione)
    if (d) aggiungi(`d:${d}`, c)
  }
  const risultato = new Map<string, Cliente[]>()
  for (const gruppo of gruppi.values()) {
    if (gruppo.length < 2) continue
    for (const c of gruppo) {
      const altri = risultato.get(c.id) ?? []
      for (const altro of gruppo) if (altro.id !== c.id && !altri.includes(altro)) altri.push(altro)
      risultato.set(c.id, altri)
    }
  }
  return risultato
}

// ---------------------------------------------------------------------------
// Lettura e scrittura su Supabase
// ---------------------------------------------------------------------------

const PAGINA = 1000

/** Tutti i clienti, archiviati compresi. Supabase restituisce al massimo 1000 righe per richiesta. */
export async function caricaClienti(): Promise<Cliente[]> {
  const tutti: Cliente[] = []
  for (let da = 0; ; da += PAGINA) {
    const { data, error } = await supabase
      .from('clienti')
      .select('*')
      .order('denominazione')
      .order('id')
      .range(da, da + PAGINA - 1)
    if (error) throw new Error(error.message)
    tutti.push(...data)
    if (data.length < PAGINA) return tutti
  }
}

/** Le liste di id lunghe si mandano a blocchi, per non superare la lunghezza massima dell'indirizzo. */
export function aBlocchi<T>(valori: T[], dimensione: number): T[][] {
  const blocchi: T[][] = []
  for (let i = 0; i < valori.length; i += dimensione) blocchi.push(valori.slice(i, i + dimensione))
  return blocchi
}

/** Cambia categoria o archiviazione di più clienti insieme. */
export async function aggiornaClienti(
  ids: string[],
  modifiche: Partial<Pick<Cliente, 'categoria' | 'archiviato'>>,
): Promise<void> {
  for (const blocco of aBlocchi(ids, 100)) {
    const { error } = await supabase.from('clienti').update(modifiche).in('id', blocco)
    if (error) throw new Error(error.message)
  }
}

function escapeIlike(testo: string): string {
  return testo.replace(/[\\%_]/g, (c) => `\\${c}`)
}

/** Clienti già presenti con la stessa partita IVA, codice fiscale o denominazione. */
export async function cercaDoppioni(dati: {
  denominazione: string | null
  partita_iva: string | null
  codice_fiscale: string | null
  escludiId?: string
}): Promise<Pick<Cliente, 'id' | 'denominazione' | 'archiviato'>[]> {
  const richieste = []
  const campi = 'id, denominazione, archiviato'
  if (dati.partita_iva) richieste.push(supabase.from('clienti').select(campi).eq('partita_iva', dati.partita_iva))
  if (dati.codice_fiscale) richieste.push(supabase.from('clienti').select(campi).eq('codice_fiscale', dati.codice_fiscale))
  if (dati.denominazione) richieste.push(supabase.from('clienti').select(campi).ilike('denominazione', escapeIlike(dati.denominazione)))
  const risposte = await Promise.all(richieste)
  const trovati = new Map<string, Pick<Cliente, 'id' | 'denominazione' | 'archiviato'>>()
  for (const { data, error } of risposte) {
    if (error) throw new Error(error.message)
    for (const c of data) if (c.id !== dati.escludiId) trovati.set(c.id, c)
  }
  return [...trovati.values()]
}

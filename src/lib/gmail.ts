// Mail già scritte in Gmail: si aprono nel browser con l'account Google già entrato, senza allegati.

/** Oltre questa lunghezza Gmail può rifiutare il link: il testo si copia e si incolla nella mail. */
export const LUNGHEZZA_MASSIMA_LINK = 7000

/** Link che apre Gmail con una mail nuova già compilata, con l'account Google già aperto nel browser. */
export function linkGmail(destinatario: string | null, oggetto: string, testo: string): string {
  const parametri = new URLSearchParams({ view: 'cm', fs: '1' })
  if (destinatario) parametri.set('to', destinatario)
  parametri.set('su', oggetto)
  if (testo) parametri.set('body', testo)
  // URLSearchParams scrive gli spazi come "+": Gmail li capisce, ma %20 è più sicuro anche nel corpo.
  return `https://mail.google.com/mail/?${parametri.toString().replace(/\+/g, '%20')}`
}

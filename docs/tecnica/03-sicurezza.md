# Sicurezza

## Principi

1. **I permessi veri stanno nel database.** L'interfaccia nasconde quello che un ruolo non deve usare, ma è la Row Level Security a impedirlo davvero.
2. **Nessun segreto nel codice.** Nel repository c'è solo la chiave pubblica di Supabase (publishable key), fatta apposta per stare nel browser e protetta dalle regole del database. Chiavi segrete e password non entrano mai nel repository né nell'app.
3. **Accessi solo su invito.** Le registrazioni libere sono disattivate: gli utenti li crea chi amministra Supabase.
4. **Account intestati a Idroservice**, con la verifica in due passaggi dove disponibile.

## Cosa protegge da cosa

| Rischio | Protezione |
| --- | --- |
| Qualcuno trova l'indirizzo dell'app | Servono email e password. Senza accesso il database non risponde su nessuna tabella: il ruolo `anon` non ha permessi |
| Uso improprio dell'accesso del terminale di magazzino | Il ruolo magazzino legge solo articoli, lavori aperti, personale, attrezzature con il loro contenuto e impostazioni, e scrive solo movimenti e prestiti |
| Tabella nuova creata senza regole | La Row Level Security si attiva da sola sulle tabelle nuove e senza permessi espliciti la tabella non è raggiungibile dall'app |
| Indicizzazione sui motori di ricerca | `robots.txt`, intestazione `X-Robots-Tag: noindex` e meta robots in `index.html` |
| App inserita dentro un altro sito per ingannare chi clicca | `X-Frame-Options: DENY` e `frame-ancestors 'none'` |
| Script estranei nella pagina | Content Security Policy: script solo dal dominio dell'app, collegamenti solo verso Supabase |
| Password debole | Almeno 12 caratteri quando la si sceglie dall'app |
| Calendario Google modificato da estranei | L'account di servizio ha accesso solo al calendario "Scadenze Idroservice", condiviso con lui, e solo agli eventi; la chiave JSON sta nel segreto `GOOGLE_SERVICE_ACCOUNT` e su Dashlane, mai nel repository. La Edge Function `calendario-scadenze` accetta solo il gettone del database o l'accesso dell'ufficio |
| Mail delle scadenze mandata da estranei | La Edge Function `avvisi-scadenze` non chiede l'accesso (la chiama pg_cron), ma manda solo con il gettone segreto del database, che resta nello schema `private`, oppure con l'accesso dell'ufficio per la prova; la chiave di Resend è nei segreti delle Edge Functions |
| Lettura dei rapportini usata da estranei o con costi fuori controllo | La Edge Function `leggi-rapportino` accetta solo chi ha fatto l'accesso (controllo del token di Supabase) e legge rapportini e foto con i permessi di chi chiama, quindi solo l'ufficio; legge solo rapportini da verificare, al massimo 8 foto. La spesa si limita con il limite mensile dell'area di lavoro nella Console di Anthropic. Stesse regole per `leggi-bolla`, che legge solo bolle da verificare |

## Intestazioni di sicurezza

Sono in `public/_headers` e Cloudflare le aggiunge a ogni risposta. La Content Security Policy elenca i servizi esterni che l'app può contattare: oggi solo il progetto Supabase. Quando si aggiunge un servizio (per esempio Google nella fase 4) va aggiunto anche lì, altrimenti il browser blocca le richieste. `worker-src 'self' blob:` serve alle librerie dei file Excel: per i file sopra i 160 kB comprimono e scompattano in un worker creato al momento, e senza questa regola il browser lo blocca e l'export o l'import restano fermi senza messaggi (successo con l'export di oltre mille articoli).

## Chiavi e segreti

| Cosa | Dove sta | Si può pubblicare? |
| --- | --- | --- |
| Indirizzo del progetto Supabase | `src/config.ts` | Sì |
| Publishable key di Supabase | `src/config.ts` | Sì, è protetta dalle regole del database |
| Secret key e service role di Supabase | Solo nella dashboard Supabase | No, mai nel codice |
| Chiave dell'API di Claude | Segreto `ANTHROPIC_API_KEY` delle Edge Functions di Supabase (dashboard, Edge Functions, Secrets). La chiave è dell'area di lavoro "Gestionale" della Console di Anthropic, organizzazione Idroservice, senza scadenza: se si teme che sia uscita, si revoca nella Console e se ne incolla una nuova | No, mai in chat, nei file o nei commit |
| Password degli account | Dashlane | No |

## Controlli periodici

- Advisors di Supabase dopo ogni migrazione.
- `npm audit --omit=dev` quando si aggiornano le dipendenze. Al 3 dicembre 2026: nessuna vulnerabilità.
- Quando qualcuno lascia il progetto: elenco dei collaboratori su GitHub, membri di Supabase e Cloudflare, app collegate agli account (vedi [Passaggio di consegne](../consegne/01-passaggio-di-consegne.md)).

## Da decidere prima dell'uso reale (fase 5)

- **Dominio definitivo**: un .com dedicato, acquistato da Idroservice su Cloudflare.
- **Backup del database**: verificare cosa include il piano Pro di Supabase previsto all'avvio e, se non basta, aggiungere un'esportazione periodica.
- **Ambiente di prova separato**: oggi anteprime e produzione usano lo stesso database, che contiene solo dati di prova. Con i dati reali conviene un progetto Supabase dedicato alle prove, oppure proteggere le anteprime con Cloudflare Access.
- **Lunghezza minima della password anche su Supabase**, così il minimo di 12 caratteri vale per qualsiasi strada e non solo dall'app.

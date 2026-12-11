# Sviluppo

## Requisiti

Node.js 22 e npm. Per avviare l'app in locale non serve nessun account: si collega al progetto Supabase con la chiave pubblica. Per entrare servono le credenziali dell'ufficio.

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm install` | Installa le dipendenze come da `package-lock.json` |
| `npm run dev` | Avvia l'app in locale su http://localhost:5173 |
| `npm run controlla` | Controlla i tipi TypeScript |
| `npm run build` | Controlla i tipi e crea la versione da pubblicare in `dist/` |
| `npm run anteprima` | Serve in locale la versione di `dist/` |
| `npm run pubblica` | Pubblica a mano su Cloudflare. Normalmente non serve: vedi [Pubblicazione](05-pubblicazione.md) |

## Flusso di lavoro

1. Un ramo per ogni sessione di lavoro, per esempio `fase-1-clienti`. Mai lavoro diretto su `main`.
2. Commit piccoli, con messaggi in italiano.
3. Pull request verso `main`: Cloudflare crea un'anteprima e ne scrive l'indirizzo nella pull request.
4. Prova sull'anteprima, poi merge: `main` si pubblica da solo in produzione.
5. Prima di chiudere la sessione: `npm run build` senza errori, guida aggiornata, migrazioni applicate e tipi rigenerati.

Il database è uno solo per produzione e anteprime: una migrazione vale subito per tutti, anche prima del merge. Le migrazioni devono quindi essere compatibili con il codice già pubblicato. Aggiungere tabelle e colonne va bene; rinominare o eliminare si fa in due passaggi, prima il codice e poi il database.

## Modificare il database

1. Scrivi la migrazione in `supabase/migrations/` con un nome descrittivo.
2. Per ogni tabella nuova prevedi: regole di accesso per l'ufficio e, se serve, per il magazzino; permessi espliciti come nella sezione 15 di `schema_iniziale`; indici sulle chiavi esterne; colonna `aggiornato_il` con il suo trigger se serve. La Row Level Security si attiva da sola.
3. Applica la migrazione: con Claude tramite il connettore Supabase (`apply_migration`) oppure con la CLI di Supabase collegata al progetto.
4. Rinomina il file con la versione registrata da Supabase (dashboard, **Database**, **Migrations**), così cartella e database restano allineati.
5. Rigenera `src/lib/database.types.ts` (vedi [Database](02-database.md)).
6. Controlla gli Advisors di sicurezza e prestazioni.
7. Aggiorna [Database](02-database.md).

## Modificare una Edge Function

Le Edge Functions stanno in `supabase/functions/<nome>/` e non passano da Cloudflare: si pubblicano su Supabase a parte, e la versione pubblicata vale subito per la produzione e per tutte le anteprime.

1. Modifica i file nel repository (per `leggi-rapportino` e `leggi-bolla`: `index.ts` e `prompt.ts`; per `avvisi-scadenze` e `calendario-scadenze` solo `index.ts`, pubblicate con `verify_jwt` disattivo).
2. Pubblica con Claude tramite il connettore Supabase (`deploy_edge_function`, con tutti i file della cartella e `verify_jwt` attivo) oppure con la CLI: `supabase functions deploy leggi-rapportino`.
3. Controlla che la versione pubblicata abbia gli stessi file del repository (connettore `get_edge_function`, oppure dashboard, **Edge Functions**, la funzione, **Code**).
4. Se la modifica non è compatibile con l'app già online, pubblicala insieme all'unione della pull request, non prima.

I segreti (per esempio `ANTHROPIC_API_KEY`) si scrivono nella dashboard, **Edge Functions**, **Secrets**, e valgono subito senza ripubblicare.

## Aggiungere una schermata

1. Crea il file in `src/pagine/`.
2. Aggiungi l'indirizzo in `src/App.tsx`, dentro il blocco del `Layout`.
3. Se deve stare nel menu, aggiungi la voce in `src/componenti/Layout.tsx`.
4. Usa `IntestazionePagina` con la proprietà `guida` che punta alla pagina della guida che la spiega.
5. Scrivi o aggiorna quella pagina in `docs/uso/`.

## Convenzioni del codice

- Tutto in italiano: file, componenti, variabili, classi CSS, testi. I termini tecnici di uso comune restano in inglese.
- Mai la lineetta lunga (em dash, carattere Unicode U+2014) nei testi dell'app e nella documentazione.
- Nei file Markdown un paragrafo sta su una sola riga, senza andare a capo a metà frase.
- Stile in un unico file, `src/styles.css`: classi `blocco__parte--variante`, colori e misure come variabili in `:root`.
- TypeScript in modalità rigorosa, senza `any`. I dati si leggono sempre con il client tipizzato di `src/lib/supabase.ts`.
- Pulsanti e campi alti almeno 44 pixel, perché l'app si usa anche da telefono e tablet.

## Lavorare con Claude

`CLAUDE.md` nella radice del repository contiene le regole che Claude legge all'inizio di ogni sessione. Le decisioni di progetto, i requisiti, le fasi e il registro delle modifiche stanno nel documento mastro, nella cartella `progetto/` del repository: è fuori da `docs/`, quindi non entra nella Guida dell'app. Claude ne legge all'inizio solo `progetto/README.md` e apre gli altri file quando servono, così ogni sessione costa poco.

## Aggiornare le dipendenze

1. `npm outdated` per vedere cosa è cambiato.
2. Aggiorna, poi `npm run build`.
3. `npm audit --omit=dev`.
4. Prova sull'anteprima della pull request prima del merge.

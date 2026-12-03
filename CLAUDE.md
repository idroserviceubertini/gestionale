# Istruzioni per Claude

Regole per ogni sessione di sviluppo sul gestionale Idroservice. Valgono insieme alla guida in `docs/`.

## Contesto

- Proprietario: Idroservice s.r.l. Chi segue lo sviluppo: Manu (Emanuele Baldoni). Utenti: l'ufficio (amministrazione e titolare) e, dalla fase 3, il terminale di magazzino Zebra TC22.
- Decisioni, fasi e registri del progetto stanno nel documento mastro: https://claude.ai/artifact/FhNVS85v2jwEe8UZJx6M7o. Leggilo all'inizio della sessione se lo raggiungi.
- All'inizio della sessione leggi `docs/consegne/02-prossima-sessione.md`: dice dove si è arrivati e cosa fare. Aggiornala alla fine della sessione.
- Prima di cambiare il codice leggi `docs/README.md` e le pagine di `docs/tecnica/` che riguardano il lavoro.

## Lingua e testi

- Scrivi in italiano e dai del tu.
- Mai la lineetta lunga (em dash, carattere Unicode U+2014): né nell'interfaccia, né nella documentazione, né nei messaggi di commit.
- Nei file Markdown un paragrafo sta su una sola riga: non andare a capo a metà frase.
- Testi dell'interfaccia brevi e concreti, coerenti con quelli già presenti.

## Regole di lavoro

- Un ramo per sessione e pull request verso `main`. Mai push diretto su `main`.
- Prima di chiudere: `npm run build` senza errori.
- Aggiorna `docs/` nella stessa sessione in cui cambi il comportamento dell'app: la Guida nell'app legge quei file.
- Nessun segreto nel repository: in `src/config.ts` ci sono solo l'indirizzo e la publishable key di Supabase. Le chiavi segrete vanno nei segreti delle Edge Functions di Supabase o di Cloudflare.
- Nessuna password o dato di accesso in chat, nei file o nei commit.

## Database

- Progetto Supabase `sdclptqtaxwvmwtcmutn`, unico per produzione, anteprime e sviluppo.
- Mai modificare una migrazione già applicata: scrivine una nuova.
- Migrazioni compatibili con il codice già pubblicato: aggiungere va bene, rinominare o eliminare in due passaggi.
- Ogni tabella o vista nuova: regole di accesso per ufficio e magazzino, permessi espliciti (il progetto non li dà in automatico), indici sulle chiavi esterne, trigger su `aggiornato_il`.
- Dopo ogni migrazione: rinomina il file con la versione registrata da Supabase, rigenera `src/lib/database.types.ts`, controlla gli Advisors, aggiorna `docs/tecnica/02-database.md`.

## Riferimenti

- Architettura e struttura delle cartelle: `docs/tecnica/01-architettura.md`
- Procedure di sviluppo: `docs/tecnica/04-sviluppo.md`
- Pubblicazione su Cloudflare: `docs/tecnica/05-pubblicazione.md`

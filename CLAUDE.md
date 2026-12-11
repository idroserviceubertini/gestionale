# Istruzioni per Claude

Regole per ogni sessione di sviluppo sul gestionale Idroservice. Valgono insieme alla guida in `docs/`.

## Contesto

- Proprietario: Idroservice s.r.l. Chi segue lo sviluppo: Manu (Emanuele Baldoni), consulente esterno. Utenti dell'app: l'ufficio (amministrazione e titolare) e, dalla fase 3, il terminale di magazzino Zebra TC22. Dall'11 dicembre 2026 si lavora da un thread del progetto claude.ai "Idroservice s.r.l." di Manu, con Claude Code nel cloud collegato a GitHub, Supabase e al Notion di Idroservice (prima con un progetto claude.ai dell'account Idroservice, la cui memoria non si legge più: quello che serve è nel repository). Le pull request le unisce Claude quando la build è senza errori; le prove si fanno dopo.
- All'inizio della sessione leggi `progetto/README.md` (documento mastro: stato, regole, indice) e `docs/consegne/02-prossima-sessione.md` (dove si è arrivati, cosa è in sospeso e cosa fare, con le lezioni pratiche in fondo). Il dettaglio dei blocchi già fatti è in `docs/consegne/03-storico-sessioni.md`: aprilo solo quando serve. Gli altri file di `progetto/` aprili solo quando servono: per esempio `progetto/decisioni.md` prima di una scelta che potrebbe essere già stata fatta.
- Prima di cambiare il codice leggi `docs/README.md` e le pagine di `docs/tecnica/` che riguardano il lavoro.
- Attività da fare e registro del lavoro stanno nel Notion di Idroservice (collegamento in `progetto/README.md`). Asana non si usa.
- All'inizio della sessione guarda anche le segnalazioni nuove nel database "Segnalazioni gestionale" del Notion: prima le correzioni.
- Le spiegazioni per Simone, Francesco o la segreteria, che provano l'app e segnalano problemi, sono senza gergo tecnico: cosa cambia nell'app e come provarlo.

## Lingua e testi

- Scrivi in italiano e dai del tu.
- Mai la lineetta lunga (em dash, carattere Unicode U+2014): né nell'interfaccia, né nella documentazione, né nei messaggi di commit.
- Nei file Markdown un paragrafo sta su una sola riga: non andare a capo a metà frase.
- Testi dell'interfaccia brevi e concreti, coerenti con quelli già presenti.

## Regole di lavoro

- Un ramo per sessione e pull request verso `main`. Mai push diretto su `main`.
- Prima di chiudere: `npm run build` senza errori.
- Aggiorna `docs/` nella stessa sessione in cui cambi il comportamento dell'app: la Guida nell'app legge quei file. `progetto/` invece non entra nella Guida.
- A fine sessione: aggiorna `docs/consegne/02-prossima-sessione.md` tenendola breve (stato, sospesi, domande, prossimi passi) e metti il resoconto del lavoro fatto in cima a `docs/consegne/03-storico-sessioni.md`; in `progetto/` le decisioni nuove in cima a `decisioni.md`, lo stato in `README.md` e una riga in `registro-modifiche.md`; nel Notion di Idroservice la pagina Gestionale, una voce nel Registro, le attività e lo stato delle segnalazioni.
- Nessun segreto nel repository: in `src/config.ts` ci sono solo l'indirizzo e la publishable key di Supabase. Le chiavi segrete vanno nei segreti delle Edge Functions di Supabase o di Cloudflare.
- Nessuna password o dato di accesso in chat, nei file o nei commit.

## Database

- Progetto Supabase `sdclptqtaxwvmwtcmutn`, unico per produzione, anteprime e sviluppo.
- Mai modificare una migrazione già applicata: scrivine una nuova.
- Migrazioni compatibili con il codice già pubblicato: aggiungere va bene, rinominare o eliminare in due passaggi.
- Ogni tabella o vista nuova: regole di accesso per ufficio e magazzino, permessi espliciti (il progetto non li dà in automatico), indici sulle chiavi esterne, trigger su `aggiornato_il`.
- Dopo ogni migrazione: rinomina il file con la versione registrata da Supabase, rigenera `src/lib/database.types.ts`, controlla gli Advisors, aggiorna `docs/tecnica/02-database.md`.

## Riferimenti

- Documento mastro: `progetto/README.md`
- Architettura e struttura delle cartelle: `docs/tecnica/01-architettura.md`
- Procedure di sviluppo: `docs/tecnica/04-sviluppo.md`
- Pubblicazione su Cloudflare: `docs/tecnica/05-pubblicazione.md`

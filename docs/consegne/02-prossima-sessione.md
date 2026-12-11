# Prossima sessione: da dove si riparte

Questa pagina dice dove si è arrivati e cosa fare dopo. Va tenuta breve: stato, cose in sospeso, domande e prossimi passi. Il racconto di ogni blocco, con scelte, prove e cose lasciate fuori, sta nello [Storico delle sessioni](03-storico-sessioni.md): a fine sessione il resoconto del lavoro fatto va lì, in cima, e qui si aggiornano solo le sezioni sotto.

Aggiornata l'11 dicembre 2026, dopo la versione 0.24.0 (correzioni dalle prime prove di Manu): la fase 4 è costruita.

## Dove si lavora

Dall'11 dicembre 2026 lo sviluppo si fa da un thread del progetto claude.ai "Idroservice s.r.l." dell'account di Manu, con Claude Code nel cloud collegato a GitHub, Supabase e al Notion di Idroservice. Si riparte sempre dal repository (`CLAUDE.md`, `progetto/README.md`, questa pagina): la memoria del progetto claude.ai tiene solo dove si lavora, non lo stato. Il vecchio progetto dell'account Idroservice non si usa più; il thread "Compilare il foglio Carichi dalle bolle" ha le sue regole in `progetto/procedura-carichi-ia.md`.

## Stato verificato l'11 dicembre 2026

- **Codice**: `main` al merge della pull request #35, versione 0.24.0 in `package.json`, pubblicata su Cloudflare. App: https://gestionale.idroservicesrlubertini.workers.dev
- **Pull request**: nessuna aperta. I rami remoti sono tutti già uniti in `main`, ma dal thread di claude.ai non si possono cancellare (accesso negato): li toglie Manu dalla pagina Branches di GitHub (attività nel Notion).
- **Database** (Supabase `sdclptqtaxwvmwtcmutn`, unico per produzione, anteprime e sviluppo): 39 migrazioni applicate, le stesse 39 di `supabase/migrations/`. `src/lib/database.types.ts` rigenerato dopo l'ultima. Edge Functions `leggi-rapportino`, `leggi-bolla`, `avvisi-scadenze` e `calendario-scadenze` attive; job di pg_cron `avvisi-scadenze` (ogni ora) e `calendario-scadenze` (ogni 15 minuti). Avvisi via email accesi: prima mail mandata l'11 dicembre alle 12:25 a idroservicesrlubertini@gmail.com (9 scadute, 5 in arrivo), poi ogni giorno dalle 7. Calendario Google "Scadenze Idroservice" (account di Idroservice, progetto Google Cloud "Gestionale Idroservice" senza fatturazione, account di servizio `gestionale-calendario`): prima sincronizzazione l'11 dicembre alle 12:57 con 94 eventi.
- **Advisors di sicurezza**: "Leaked Password Protection Disabled" (si attiva con il piano Pro) e l'informazione voluta "RLS senza regole" su `private.avvisi_gettone`. Lo schema `backup_prove` e la colonna `lavori.numero` sono stati eliminati.
- **Segnalazioni gestionale** nel Notion: nessuna.
- **Dati veri già caricati** (11 dicembre, dal foglio Automezzi e dall'Excel "Fabbisogno formativo"): 6 mezzi, 36 scadenze (bollo, assicurazione e revisione dei mezzi, le revisioni del Mercedes, le scadenze dell'azienda, un bollino caldaia di un cliente), 67 documenti del personale (8 visite mediche, il corso FER di Francesco, 56 corsi, 2 ICIM F-gas da assegnare). Le scadenze di 3 addolcitori sono state lasciate fuori su indicazione di Manu, Moretti Nicholas non è stato caricato. Il resto dei dati è di prova (330 clienti, 13 lavori, 10 rapportini, 1.335 articoli e il resto): si cancella prima dell'avvio.
- **Fasi** ([progetto/fasi.md](../../progetto/fasi.md)): 0, 1 e 2 completate; fase 3 costruita, con le prove in corso; fase 4 costruita in tutti e quattro i blocchi (scadenze in ufficio, scadenze per tutto, avvisi via email, calendario Google), con le prove da fare.

## Da provare (Manu)

Le prove si fanno sull'app online e scrivono nel database vero. Prima dell'avvio vero magazzino, clienti e dati di prova si cancellano e si riparte da zero (decisione di Manu del 10 dicembre); le scadenze, i mezzi e i documenti del personale caricati l'11 dicembre invece sono veri e restano. Dall'11 dicembre le pull request si uniscono dopo la build e le prove si fanno dopo: ogni prova ha la sua attività nel Notion con i passi.

| Versione | Cosa | Come provarla, in breve |
| --- | --- | --- |
| 0.15.0 (#24, #25) | Materiali del lavoro (terminale più rapportino) e bolle consegnate in cantiere collegate dal rapportino | Lavoro 2026/003: riepilogo dei materiali; Da fatturare con gli avvisi; assegnare un'operazione da Uscite e rientri; caricare una bolla consegnata in cantiere, collegarla da un rapportino con il pulsante Bolla e controllare giacenza e sezione Bolle consegnate in cantiere; riga "vedi bolla N" con Prendi le righe della bolla |
| 0.16.0 (#26, #29) | Attrezzature prestate e rientrate dal TC22 | Uscita con un materiale e un'attrezzatura (pressatrice 26950466 o gruppo ATT0001); rientro con Solo attrezzature, senza lavoro, segnando un pezzo mancante; in ufficio chi l'ha riportata, Rientrata incompleta, Ritrovato tutto |
| 0.17.0-0.19.0 (#27) | Anagrafica: unione dei doppioni, confezioni sul codice del fornitore, codici produttore | Unire i doppi veri 12973788 e 12973820 (CENTRAL PAR IP65) e leggere col TC22 l'etichetta sparita; Confezione sf = 10 pz su un codice EDIF e abbinamento con la conversione in Da abbinare; Codici produttore nella scheda di un articolo EDIF e fattura di un altro fornitore con lo stesso codice |
| 0.20.0 (#28) | Scadenze in ufficio | Home ed elenco delle scadenze; Segna fatta su una ricorrente e controllare la prossima; manutenzione dalla scheda di un cliente |
| 0.24.0 (#35) | Correzioni dalle prove: ripetizione in settimane, mesi e anni; prezzo mancante evidenziato; bolla su più righe insieme; foto più stretta e in nuova scheda; nuovo cantiere In corso; Bolle caricate; date e link in Giacenza e movimenti | Scadenza nuova con Ogni 2 settimane e Ogni 20 anni, Segna fatta e controllare la data proposta; rapportino con un materiale senza prezzo (campo arancione); spuntare tre righe e Collega le righe scelte a una bolla; Apri in una nuova scheda sulla foto; Nuovo lavoro cantiere parte In corso; Magazzino, Bolle caricate, aprire una bolla; scheda di un articolo con un carico: data del caricamento, Bolla N e lavoro cliccabili |
| 0.23.0 (#34) | Scadenze nel calendario Google | In Google Calendar il calendario "Scadenze Idroservice" con gli eventi; segnare fatta una scadenza nel gestionale e dopo 15 minuti (o con Impostazioni, Sincronizza adesso) controllare che l'evento sia sparito e che ci sia la prossima; cambiare la data di una scadenza e controllare l'evento; condividere il calendario con Francesco e Simone |
| 0.22.0 (#33) | Avvisi delle scadenze via email | La mail delle 12:25 dell'11 dicembre è arrivata (confermato da Manu); il giorno dopo controllare che arrivi la mail delle 7; Impostazioni, Avvisi delle scadenze via email: Manda una prova adesso, poi cambiare frequenza o ora e salvare |
| 0.21.0 (#31) | Scadenze per tutto: tipi modificabili, ente, mezzi, corsi e visite del personale | Scadenze con il filtro Di chi; una scadenza nuova di un mezzo (titolo, ripetizione e preavviso proposti dal tipo) con l'ente; Scadenze, Tipi: cambiare il preavviso di un tipo e aggiungerne uno; Ore e personale, Corsi e visite: lo specchietto, una casella vuota con il +, Registra il rinnovo su un corso; i due ICIM da assegnare a una persona; controllare le date caricate dai fogli |

Se una prova va male: segnalazione nel Notion o messaggio, e la correzione si fa con una pull request nuova.

## Cose in sospeso e chi le fa

Gestionale:

- **Manu**: le prove qui sopra; controllare le scadenze già passate trovate nei fogli (assicurazione della ditta 12/12/2026, cronotachigrafo del Mercedes 17/12/2026, revisioni del Peugeot e del Doblò CS418RB, scarico tessera e memoria del cronotachigrafo; corsi scaduti o in scadenza di Gobbi e Marco nello specchietto) e aggiornarle con Segna fatta o Registra il rinnovo; se si vuole il mittente con il dominio dell'azienda e destinatari diversi da idroservicesrlubertini@gmail.com, verificare idroserviceubertini.it in Resend (ricollegare il connettore Hostinger per i record DNS); verificare il DPA di Anthropic per la lettura delle foto; il vecchio test di abbinamento delle fatture EDIF con gli articoli di Levante.
- **Manu e Simone**: controllare con una bolla nuova di un fornitore già visto che Bolle da foto riconosca da sola le righe già abbinate.
- **Simone e Martina**: provare rapportini e ore inseriti a mano (fase 2, blocco 1); completare i dati di prova (preventivo di 2026/001 Tesori, comune di via Appennini 3 per 2026/002 Sestilli, categoria di EDILDUE ed EDIL NO PROBLEM).
- **Simone**: chiedere ai fornitori principali se mandano il DDT in PDF, dopo quanto rientrano le bolle dal cantiere e da quale programma si scaricano le fatture elettroniche; controllare la verifica in due passaggi su Google e Supabase.
- **Francesco**: parere sul modulo del rapportino ([progetto/modulo-rapportino.html](../../progetto/modulo-rapportino.html)); carta aziendale per Supabase Pro e dominio all'avvio.
- **Francesco e Simone**: scegliere e comprare il dominio dell'app (su Cloudflare); rispondere alle domande aperte di [progetto/domande-aperte.md](../../progetto/domande-aperte.md) (ricarico predefinito, chi fa l'inventario fisico e quando).
- **Idee per dopo** (attività "In attesa" nel Notion): sapere quali articoli hanno già l'etichetta stampata; tutte le fatture in ingresso con pagamenti e previsione di spesa; cruscotto dei costi dei fornitori. Sono anche in fondo a [progetto/requisiti.md](../../progetto/requisiti.md). Le cose lasciate fuori dalla fase 3 (elenco nello [Storico](03-storico-sessioni.md)) restano per quando servono, decisione di Manu dell'11 dicembre.

Fuori dal gestionale, nel Notion restano attività dell'azienda (sito, Levante, pagina Azienda): non riguardano lo sviluppo.

## Domande aperte per Manu

Nessuna che blocchi il prossimo blocco. Le risposte dell'11 dicembre sono in [progetto/decisioni.md](../../progetto/decisioni.md).

## Prossimi passi

1. **All'inizio di ogni sessione**: guardare le Segnalazioni gestionale nel Notion e le attività di prova; prima le correzioni, con una pull request nuova.
2. **Prove della fase 4** (Manu, poi l'ufficio): le attività nel Notion; le correzioni con una pull request nuova.
3. **Fase 5, integrazione e avvio**: cancellare i dati di prova (tranne scadenze, mezzi e documenti del personale) e importare quelli veri (articoli e clienti da Levante, Excel delle ore), inventario fisico, prova in parallelo con la carta, formazione dell'ufficio. Prima dell'avvio: Supabase Pro (niente pausa, protezione delle password), dominio dell'app e DNS di idroserviceubertini.it su Cloudflare, backup e ambiente di prova separato ([Sicurezza](../tecnica/03-sicurezza.md)), accesso di Idroservice a dominio e sito oggi sull'hosting di Manu.
4. **Fase 6, dopo l'avvio**: scorte minime e riordino, inventari periodici, matricole e garanzie, collegamenti con Make, Zapier e Claude, più le idee per dopo.

## Come si lavora

Regole generali in `CLAUDE.md` e in [Sviluppo](../tecnica/04-sviluppo.md). Qui quello che si è imparato nelle sessioni.

**Con Manu.** Le attività pesanti (browser, molte fonti, tanto codice) si annunciano in una riga e si aspetta l'ok. I blocchi si dividono in parti consegnabili, ognuna con la sua versione (0.x.0) e, se possibile, sulla stessa pull request; se i limiti di utilizzo non bastano per finire una parte, ci si ferma prima. Dall'11 dicembre Claude unisce da solo le pull request, con un merge commit, quando la build è senza errori; le prove si fanno dopo, con un'attività nel Notion. Negli articoli il nome si vede prima del codice interno, in tutto il gestionale; gli errori dei moduli compaiono vicino al campo e al pulsante Salva, non solo in cima. Le spiegazioni per Simone e la segreteria sono senza gergo: cosa cambia nell'app e come provarlo.

**Database unico.** Anteprime e sviluppo scrivono nel database di produzione. Una migrazione si applica prima di unire la pull request, quindi deve funzionare anche con la versione online: aggiungere va bene, togliere o rinominare in due passaggi (esempi: #24 e #25 per `fonte_materiali`, #26 e #29 per la chiave esterna). Nel database possono esserci migrazioni di pull request non ancora unite: rigenerando `database.types.ts` si prende solo la parte del proprio lavoro.

**Migrazioni.** Con il connettore Supabase: `apply_migration`, poi `list_migrations` per la versione registrata (il file in `supabase/migrations/` prende quel nome), tipi rigenerati, Advisors, [Database](../tecnica/02-database.md) aggiornato. Alcune migrazioni (vincoli tolti, `drop view`, cancellazioni, a volte solo funzioni con update dentro) chiedono una conferma che dal thread può scadere senza risposta: in quel caso si riprova al messaggio successivo di Manu, possibilmente con una versione che non elimina niente (`create or replace view` invece di `drop view`), oppure si prepara uno script con `begin;`, la migrazione, `insert into supabase_migrations.schema_migrations (version, name) values (...)` e `commit;`, da incollare nello SQL Editor (https://supabase.com/dashboard/project/sdclptqtaxwvmwtcmutn/sql/new).

**Provare sul database vero senza lasciare tracce.** Un blocco `do $$ ... $$` che imposta `set_config('request.jwt.claims', '{"sub":"<id del profilo ufficio>","role":"authenticated"}', true)` e `set local role authenticated`, chiama le funzioni e chiude con `raise exception` che riporta i risultati: tutto si annulla (le `notice` non arrivano al connettore). Per confrontare una funzione online con quella del repository: `md5(pg_get_functiondef('public.nome'::regproc))`.

**Prove locali del database.** Postgres 16 con tutte le migrazioni in ordine (initdb come utente non root): da `20261207122000_rapportini_ore` va tolto `alter column ore set expression` (solo Postgres 17); servono gli schemi `auth` e `storage` finti e `public.rls_auto_enable()`. `create or replace view` vuole anche lo stesso typmod delle colonne (per esempio `numeric(12,4)`).

**Prove dell'interfaccia senza credenziali.** Vite con `VITE_SUPABASE_URL` finto e Playwright che risponde alle chiamate a Supabase; sessione finta nel `localStorage` (`sb-<host>-auth-token`); le richieste HEAD dei conteggi vogliono `access-control-expose-headers: content-range`. La rotella di Playwright con il mouse in (0,0) scorre il menu: usare `window.scrollTo`. Le anteprime di Cloudflare hanno l'indirizzo nel commento del bot della pull request e cambiano a ogni push.

**Trappole del codice.** In `prestiti_attrezzature` ci sono due chiavi esterne verso `personale`: ogni lettura deve nominare la relazione (`personale!prestiti_attrezzature_personale_id_fkey`, `personale!prestiti_attrezzature_riportato_da_fkey`), altrimenti PostgREST dà errore. Nei `select` tipizzati di supabase-js niente stringhe concatenate (rompono l'inferenza dei tipi). Con react-router, `setSearchParams` in forma di funzione dentro un timer usa parametri vecchi: leggere `window.location.search`.

**Notion.** Le attività si leggono bene con la ricerca nel database in modalità righe (filtro su Stato diverso da Fatto). Database Attività (Chi: Manu, Simone, Martina, Francesco; Stato: Da fare, In corso, In attesa, Fatto), Registro e Segnalazioni gestionale (Stato: Nuova, Vista, In sviluppo, Risolta): collegamenti in [progetto/README.md](../../progetto/README.md). Nella pagina Gestionale c'è solo il riassunto per l'ufficio.

**Lettura con l'IA.** Usa i crediti della Console Anthropic (organizzazione Idroservice, area di lavoro Gestionale) con la chiave nei segreti di Supabase: se finiscono, la scheda lo dice e si ricaricano dalla Console. Modello di base Sonnet, con rilettura da Opus o Haiku scelta nelle Impostazioni. Le Edge Functions si pubblicano a parte ([Sviluppo](../tecnica/04-sviluppo.md)).

# Prossima sessione: da dove si riparte

Questa pagina dice dove si è arrivati e cosa fare dopo. Va tenuta breve: stato, cose in sospeso, domande e prossimi passi. Il racconto di ogni blocco, con scelte, prove e cose lasciate fuori, sta nello [Storico delle sessioni](03-storico-sessioni.md): a fine sessione il resoconto del lavoro fatto va lì, in cima, e qui si aggiornano solo le sezioni sotto.

Aggiornata l'11 dicembre 2026, per il passaggio dello sviluppo a Claude Code.

## Il passaggio dell'11 dicembre 2026

Fino all'11 dicembre lo sviluppo si è fatto in un progetto di claude.ai dell'account Idroservice, con una memoria di progetto e una cartella di file condivisi. Da qui si continua con Claude Code di Manu, collegato a GitHub, Supabase e Notion: quella memoria e quei file non si leggono più, e tutto quello che serve per ripartire è nel repository. In pratica:

- Gli script SQL che stavano nei file del progetto (`sql/...`) sono già stati lanciati tutti: le migrazioni corrispondenti sono in `supabase/migrations/` con la stessa versione registrata da Supabase. Nessuno script è in attesa.
- La guida passo per passo delle prove sul TC22 stava nei file del progetto; le impostazioni che servono (DataWedge, utente del terminale) sono nella Guida, in [Magazzino](../uso/06-magazzino.md) e in [Database](../tecnica/02-database.md) (creazione dell'utente magazzino).
- Il thread di claude.ai "Compilare il foglio Carichi dalle bolle" resta dov'è: le sue regole sono in `progetto/procedura-carichi-ia.md`.
- Le lezioni pratiche raccolte nelle sessioni (prove sul database, prove dell'interfaccia, connettori) sono in fondo a questa pagina, in **Come si lavora**.

## Stato verificato l'11 dicembre 2026

- **Codice**: `main` al merge della pull request #29, versione 0.20.0 in `package.json`, pubblicata su Cloudflare (build riuscita). App: https://gestionale.idroservicesrlubertini.workers.dev
- **Pull request**: nessuna aperta. Le ultime unite: #24 e #25 (10 dicembre), #26, #27, #28 e #29 (11 dicembre). Tutti i rami remoti sono già contenuti in `main`: si possono cancellare quando si vuole.
- **Database** (Supabase `sdclptqtaxwvmwtcmutn`, unico per produzione, anteprime e sviluppo): 32 migrazioni applicate, le stesse 32 di `supabase/migrations/` con versioni e nomi uguali. `src/lib/database.types.ts` è identico ai tipi generati dal database. Edge Functions `leggi-rapportino` e `leggi-bolla` attive, sorgenti in `supabase/functions/`.
- **Advisors di sicurezza**: solo "Leaked Password Protection Disabled" (si attiva con il piano Pro) e "RLS senza regole" sulle 6 tabelle dello schema `backup_prove` (copia delle prove del 7 dicembre, volutamente senza accesso: si può eliminare).
- **Segnalazioni gestionale** nel Notion: nessuna.
- **Dati** (tutti di prova, il gestionale non è ancora in uso): 330 clienti, 13 lavori, 10 rapportini, 1.335 articoli, 169 codici produttore, 45 righe in Da abbinare, 22 righe del terminale con un nome da assegnare (16 "Ckdksd", 5 "Via Trieste 27 ex brandoni", 1 "Prova cantiere nuovo terminale"), 1 prestito di attrezzature, 20 assenze, nessuna fattura emessa, nessuna scadenza, nessun furgone, nessun documento o DPI del personale, nessun articolo unito. Profili: uno ufficio e uno magazzino (TC22).
- **Fasi** ([progetto/fasi.md](../../progetto/fasi.md)): 0, 1 e 2 completate; fase 3 costruita in tutti e quattro i blocchi, con le prove in corso; fase 4 al blocco 1 di 4.

## Da provare (Manu)

Le prove si fanno sull'app online e scrivono nel database vero. Prima dell'avvio vero magazzino, clienti e dati di prova si cancellano e si riparte da zero (decisione di Manu del 10 dicembre): non serve ripulire le prove una per una. Ogni prova ha la sua attività nel Notion con i passi; il dettaglio è nello [Storico](03-storico-sessioni.md).

| Versione | Cosa | Come provarla, in breve |
| --- | --- | --- |
| 0.15.0 (#24, #25) | Materiali del lavoro (terminale più rapportino) e bolle consegnate in cantiere collegate dal rapportino | Lavoro 2026/003: riepilogo dei materiali; Da fatturare con gli avvisi; assegnare un'operazione da Uscite e rientri; caricare una bolla consegnata in cantiere, collegarla da un rapportino con il pulsante Bolla e controllare giacenza e sezione Bolle consegnate in cantiere; riga "vedi bolla N" con Prendi le righe della bolla |
| 0.16.0 (#26, #29) | Attrezzature prestate e rientrate dal TC22 | Uscita con un materiale e un'attrezzatura (pressatrice 26950466 o gruppo ATT0001); rientro con Solo attrezzature, senza lavoro, segnando un pezzo mancante; in ufficio chi l'ha riportata, Rientrata incompleta, Ritrovato tutto |
| 0.17.0-0.19.0 (#27) | Anagrafica: unione dei doppioni, confezioni sul codice del fornitore, codici produttore | Unire i doppi veri 12973788 e 12973820 (CENTRAL PAR IP65) e leggere col TC22 l'etichetta sparita; Confezione sf = 10 pz su un codice EDIF e abbinamento con la conversione in Da abbinare; Codici produttore nella scheda di un articolo EDIF e fattura di un altro fornitore con lo stesso codice |
| 0.20.0 (#28) | Scadenze in ufficio con i furgoni | Creare un furgone e due scadenze (una scaduta, una annuale tra 20 giorni); Home ed elenco; Segna fatta sulla ricorrente e controllare la prossima; manutenzione dalla scheda di un cliente |

Se una prova va male: segnalazione nel Notion o messaggio, e la correzione si fa con una pull request nuova.

## Cose in sospeso e chi le fa

Gestionale:

- **Manu**: le quattro prove qui sopra; le risposte alle domande della fase 4 (sotto); verificare il DPA di Anthropic per la lettura delle foto (trasferimento dei dati fuori dall'UE, informativa privacy); il vecchio test di abbinamento delle fatture EDIF con gli articoli di Levante (file nell'account di Manu); dire se le regole delle paghe (sotto) sono confermate da Martina.
- **Manu e Simone**: controllare con una bolla nuova di un fornitore già visto che Bolle da foto riconosca da sola le righe già abbinate.
- **Simone e Martina**: provare rapportini e ore inseriti a mano (fase 2, blocco 1); completare i dati di prova (preventivo di 2026/001 Tesori, comune di via Appennini 3 per 2026/002 Sestilli, categoria di EDILDUE ed EDIL NO PROBLEM).
- **Simone**: chiedere ai fornitori principali se mandano il DDT in PDF, dopo quanto rientrano le bolle dal cantiere e da quale programma si scaricano le fatture elettroniche; controllare la verifica in due passaggi su Google e Supabase.
- **Francesco**: parere sul modulo del rapportino ([progetto/modulo-rapportino.html](../../progetto/modulo-rapportino.html)); carta aziendale per Supabase Pro e dominio all'avvio.
- **Francesco e Simone**: scegliere e comprare il dominio dell'app (su Cloudflare); rispondere alle domande aperte di [progetto/domande-aperte.md](../../progetto/domande-aperte.md) (ricarico predefinito, contratti di manutenzione, chi fa l'inventario fisico e quando).
- **Idee per dopo** (attività "In attesa" nel Notion): sapere quali articoli hanno già l'etichetta stampata; tutte le fatture in ingresso con pagamenti e previsione di spesa; cruscotto dei costi dei fornitori. Sono anche in fondo a [progetto/requisiti.md](../../progetto/requisiti.md).

Fuori dal gestionale, nel Notion restano attività dell'azienda (sito, Levante, pagina Azienda): non riguardano lo sviluppo.

## Domande aperte per Manu

Servono dal blocco 2 della fase 4. Tra parentesi la scelta provvisoria usata finora.

1. **Email degli avvisi**: servizio (proposto Resend, gratis fino a 3.000 mail al mese: senza dominio verificato scrive solo all'indirizzo dell'account, per altri destinatari va verificato idroserviceubertini.it nel DNS); a chi vanno; una mail al giorno solo quando c'è qualcosa o un riepilogo il lunedì.
2. **Google Calendar**: indirizzo iCal privato aggiunto in Google Calendar con "Da URL" (niente accessi da configurare, ma Google lo aggiorna con i suoi tempi, anche ore) oppure eventi scritti dall'app con le API di Google (serve un progetto Google Cloud, più lavoro). (Proposto l'iCal.)
3. **Ricorrenza**: la prossima di una scadenza ricorrente parte dalla data di scadenza o dal giorno in cui è fatta. (Dalla data di scadenza, modificabile prima di salvare.)
4. **Furgoni**: targa e descrizione dei mezzi veri. (Tipi revisione e bollo aggiunti a tagliando, gomme e assicurazione.)
5. **Contratti di manutenzione**: per ora scadenza ricorrente legata a cliente o lavoro con le note; la scheda del contratto (impianti, importo, rinnovo) dopo, se serve. Va bene?
6. **Personale**: elenco vero di corsi e patentini con ogni quanto si rinnovano, da Simone o dalla segreteria (nessuna periodicità scritta a memoria); per i DPI serve la data di sostituzione e un modulo di consegna da stampare e far firmare?
7. **Regole delle paghe** (dal blocco 3 della fase 2): straordinari dal lunedì al venerdì oltre le 8 ore e il sabato tutte; buono pasto solo con 8 ore (deciso da Manu il 10 dicembre); festivi con Pasquetta e il 4 maggio; "NO" come assenza Altro. L'attività per Martina nel Notion è chiusa ma in [progetto/domande-aperte.md](../../progetto/domande-aperte.md) la domanda non è spuntata: sono confermate?
8. **Cose lasciate fuori dalla fase 3**, da fare solo se servono: attrezzature fuori nella scheda del lavoro; correggere o eliminare un prestito sbagliato dall'ufficio (oggi si chiude con un rientro); operazioni di sole attrezzature in Uscite e rientri; codici produttore nell'export e import Excel e nella ricerca degli articoli; `articoli.marca` di Levante (6 lettere) da rivedere; un campo apposta per "vedi bolla" nella lettura IA dei rapportini, se le letture vere sbagliano.
9. **Pulizie tecniche**, quando conviene: eliminare lo schema `backup_prove`; togliere `lavori.numero` (serve una migrazione che ricrei `v_lavori_consuntivo` e `v_certificazioni_da_fare` senza la colonna); cancellare i rami remoti già uniti; caricare solo all'apertura le schermate meno usate (il pacchetto supera i 600 kB).

## Prossimi passi

1. **All'inizio di ogni sessione**: guardare le Segnalazioni gestionale nel Notion e le attività di prova; prima le correzioni, con una pull request nuova.
2. **Fase 4, blocco 2, personale completo** (appena arrivano le risposte 4 e 6): nella scheda della persona qualifiche, patentini, corsi sulla sicurezza e visite mediche (solo date, nessun dato sanitario, file come link a Drive) e i DPI consegnati; le loro scadenze nell'elenco delle Scadenze e in Home; uno specchietto "chi ha cosa e cosa scade". Le tabelle ci sono dallo schema iniziale, vuote, con le regole solo ufficio: `personale_documenti` (tipo `qualifica`, `patentino`, `corso_sicurezza`, `visita_medica`; data di conseguimento e di scadenza, preavviso, `file_url`, note) e `dpi_consegnati` (dpi, quantità, data di consegna, note: per la sostituzione serve una colonna nuova). La vista `v_calendario_scadenze` unisce già scadenze aperte e documenti del personale. Versione 0.21.0.
3. **Fase 4, blocco 3, avvisi via email** (dopo la risposta 1): un invio programmato (per esempio Edge Function con pg_cron) delle scadenze entrate nel preavviso, con `scadenze.avviso_inviato_il` per non mandarle due volte; chiave del servizio nei segreti delle Edge Functions, mai nel repository.
4. **Fase 4, blocco 4, Google Calendar** (dopo la risposta 2): con l'iCal, una Edge Function che restituisce il calendario a un indirizzo con un token segreto.
5. **Fase 5, integrazione e avvio**: cancellare i dati di prova e importare quelli veri (articoli e clienti da Levante, Excel delle ore), inventario fisico, prova in parallelo con la carta, formazione dell'ufficio. Prima dell'avvio: Supabase Pro (niente pausa, protezione delle password), dominio dell'app e DNS di idroserviceubertini.it su Cloudflare, backup e ambiente di prova separato ([Sicurezza](../tecnica/03-sicurezza.md)), accesso di Idroservice a dominio e sito oggi sull'hosting di Manu.
6. **Fase 6, dopo l'avvio**: scorte minime e riordino, inventari periodici, matricole e garanzie, collegamenti con Make, Zapier e Claude, più le idee per dopo.

## Come si lavora

Regole generali in `CLAUDE.md` e in [Sviluppo](../tecnica/04-sviluppo.md). Qui quello che si è imparato nelle sessioni.

**Con Manu.** Le attività pesanti (browser, molte fonti, tanto codice) si annunciano in una riga e si aspetta l'ok. I blocchi si dividono in parti consegnabili, ognuna con la sua versione (0.x.0) e, se possibile, sulla stessa pull request; se i limiti di utilizzo non bastano per finire una parte, ci si ferma prima. Le pull request le unisce Manu, o Claude su suo ok, con un merge commit. Negli articoli il nome si vede prima del codice interno, in tutto il gestionale; gli errori dei moduli compaiono vicino al campo e al pulsante Salva, non solo in cima. Le spiegazioni per Simone e la segreteria sono senza gergo: cosa cambia nell'app e come provarlo.

**Database unico.** Anteprime e sviluppo scrivono nel database di produzione. Una migrazione si applica prima di unire la pull request, quindi deve funzionare anche con la versione online: aggiungere va bene, togliere o rinominare in due passaggi (esempi: #24 e #25 per `fonte_materiali`, #26 e #29 per la chiave esterna). Nel database possono esserci migrazioni di pull request non ancora unite: rigenerando `database.types.ts` si prende solo la parte del proprio lavoro.

**Migrazioni.** Con il connettore Supabase: `apply_migration`, poi `list_migrations` per la versione registrata (il file in `supabase/migrations/` prende quel nome), tipi rigenerati, Advisors, [Database](../tecnica/02-database.md) aggiornato. Nel progetto claude.ai alcune migrazioni (vincoli tolti, cancellazioni, a volte solo funzioni con update dentro) chiedevano una conferma che non arrivava e scadevano: in quel caso si prepara uno script con `begin;`, la migrazione, `insert into supabase_migrations.schema_migrations (version, name) values (...)` e `commit;`, da incollare nello SQL Editor (https://supabase.com/dashboard/project/sdclptqtaxwvmwtcmutn/sql/new). Con Claude Code la conferma dovrebbe arrivare nel terminale.

**Provare sul database vero senza lasciare tracce.** Un blocco `do $$ ... $$` che imposta `set_config('request.jwt.claims', '{"sub":"<id del profilo ufficio>","role":"authenticated"}', true)` e `set local role authenticated`, chiama le funzioni e chiude con `raise exception` che riporta i risultati: tutto si annulla (le `notice` non arrivano al connettore). Per confrontare una funzione online con quella del repository: `md5(pg_get_functiondef('public.nome'::regproc))`.

**Prove locali del database.** Postgres 16 con tutte le migrazioni in ordine (initdb come utente non root): da `20261207122000_rapportini_ore` va tolto `alter column ore set expression` (solo Postgres 17); servono gli schemi `auth` e `storage` finti e `public.rls_auto_enable()`. `create or replace view` vuole anche lo stesso typmod delle colonne (per esempio `numeric(12,4)`).

**Prove dell'interfaccia senza credenziali.** Vite con `VITE_SUPABASE_URL` finto e Playwright che risponde alle chiamate a Supabase; sessione finta nel `localStorage` (`sb-<host>-auth-token`); le richieste HEAD dei conteggi vogliono `access-control-expose-headers: content-range`. La rotella di Playwright con il mouse in (0,0) scorre il menu: usare `window.scrollTo`. Le anteprime di Cloudflare hanno l'indirizzo nel commento del bot della pull request e cambiano a ogni push.

**Trappole del codice.** In `prestiti_attrezzature` ci sono due chiavi esterne verso `personale`: ogni lettura deve nominare la relazione (`personale!prestiti_attrezzature_personale_id_fkey`, `personale!prestiti_attrezzature_riportato_da_fkey`), altrimenti PostgREST dà errore. Nei `select` tipizzati di supabase-js niente stringhe concatenate (rompono l'inferenza dei tipi). Con react-router, `setSearchParams` in forma di funzione dentro un timer usa parametri vecchi: leggere `window.location.search`.

**Notion.** Le attività si leggono bene con la ricerca nel database in modalità righe (filtro su Stato diverso da Fatto). Database Attività (Chi: Manu, Simone, Martina, Francesco; Stato: Da fare, In corso, In attesa, Fatto), Registro e Segnalazioni gestionale (Stato: Nuova, Vista, In sviluppo, Risolta): collegamenti in [progetto/README.md](../../progetto/README.md). Nella pagina Gestionale c'è solo il riassunto per l'ufficio.

**Lettura con l'IA.** Usa i crediti della Console Anthropic (organizzazione Idroservice, area di lavoro Gestionale) con la chiave nei segreti di Supabase: se finiscono, la scheda lo dice e si ricaricano dalla Console. Modello di base Sonnet, con rilettura da Opus o Haiku scelta nelle Impostazioni. Le Edge Functions si pubblicano a parte ([Sviluppo](../tecnica/04-sviluppo.md)).

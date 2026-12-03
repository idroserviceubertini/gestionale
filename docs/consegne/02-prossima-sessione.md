# Prossima sessione: cantieri e interventi

Questa pagina dice da dove si riparte. Si aggiorna alla fine di ogni sessione di sviluppo.

## Dove siamo (3 dicembre 2026)

Fase 1, seconda sessione chiusa: versione 0.2.0. Oltre ad accesso, Home e Guida funzionano:

- **Clienti**: elenco con ricerca, filtro per categoria, controlli dei dati (aziende senza partita IVA, senza recapiti, dati da correggere, possibili doppioni), ordinamento, selezione multipla per cambiare categoria e archiviare; scheda modificabile con avvisi e doppioni; nuovo cliente; archiviazione; import da Excel e CSV con abbinamento delle colonne, pulizia dei valori, anteprima, categoria per riga e aggiornamento dei clienti già presenti; export in Excel reimportabile. Uso descritto in [Clienti](../uso/03-clienti.md).
- **Impostazioni** modificabili: tariffa oraria, ricarico predefinito, anticipo degli avvisi, fonte dei materiali.
- **Database**: migrazione `clienti_cellulare` (campo cellulare separato dal fisso).

Dati nel database: 14 clienti di prova presi dall'esportazione di Levante, scelti tra quelli con la categoria sicura e i dati puliti (3 condomini, 3 aziende collaboratrici, 4 aziende finali, 4 privati), con il codice Levante nel codice esterno. L'import completo dei 328 clienti di Levante resta alla fase 5: un nuovo import li riconoscerà dal codice esterno senza creare doppioni.

L'esportazione di Levante (dicembre 2026) ha 24 colonne, ma Fax, PEC, Cod. dest., Stato e Link sono vuote per tutti e "Tipo" vale sempre "Cliente": Levante non registra la categoria. Ha 5 gruppi di doppioni, 3 clienti con il cellulare delle urgenze di Idroservice, e 231 clienti su 328 senza telefono né email.

## Come si riparte

1. Collegare alla sessione il repository GitHub `idroserviceubertini/gestionale` e leggere `CLAUDE.md`, questa guida e il documento mastro (link nel [passaggio di consegne](01-passaggio-di-consegne.md)).
2. Creare un ramo per la sessione, per esempio `fase-1-lavori`.
3. Il database si raggiunge con il connettore Supabase (progetto `sdclptqtaxwvmwtcmutn`), la pubblicazione è automatica dopo il merge.

## Obiettivo della sessione

| Parte | Cosa deve fare |
| --- | --- |
| Elenco lavori | Cantieri e interventi insieme, con ricerca per numero, titolo, cliente e indirizzo dei lavori; filtri per tipo, stato e cliente; ordinamento per colonna |
| Scheda lavoro | Tipo, titolo, committente scelto tra i clienti con la ricerca, indirizzo dei lavori separato da quello del committente (con "uguale al cliente"), stato, modalità a ore e materiali o a corpo con l'importo del preventivo, date, descrizione, note, cartella Drive |
| Nuovo lavoro | Dall'elenco e dalla scheda del cliente, con il committente già scelto |
| Certificazioni richieste | Dichiarazione di conformità, F-gas e CURMIT da segnare sul lavoro (tabella `certificazioni`, stato "da fare") |
| Documenti del lavoro | Link a preventivi, foto, schemi e libretti su Drive (tabella `documenti_lavoro`) |
| Campi personalizzati | Gestione dei campi aggiunti dall'ufficio per lavori e clienti (tabella `campi_personalizzati`) e loro compilazione nelle schede |
| Scheda cliente | La sezione "Cantieri e interventi", già predisposta, mostra i lavori e porta alla loro scheda |
| Guida | Pagina d'uso di cantieri e interventi, aggiornamento delle pagine tecniche |

## Da preparare prima della sessione

- **Un cantiere e un intervento veri**, anche da un rapportino o da un preventivo: servono a controllare che i campi bastino.
- **Gli stati che usate davvero**: nel database ci sono sopralluogo, preventivo, accettato, in corso, sospeso, chiuso, fatturato, incassato.
- **Campi personalizzati**: quali informazioni in più l'ufficio vuole sui lavori o sui clienti, se ce ne sono.

## Da decidere durante la sessione

- Numerazione dei lavori: oggi è un numero progressivo unico (1, 2, 3...). In alternativa numero per anno, per esempio 2026/001.
- Se l'indirizzo dei lavori va scritto sempre o solo quando è diverso da quello del committente.

## Lasciato aperto dalla sessione clienti

- Import completo dei clienti di Levante in fase 5, con la categoria proposta dall'app e da controllare. Prima conviene correggere in Levante i doppioni e il cellulare delle urgenze salvato su 3 clienti.
- Advisor di sicurezza di Supabase "Leaked Password Protection Disabled": si attiva con il piano Pro (vedi [Database](../tecnica/02-database.md)).
- Ricarico predefinito: appena deciso si inserisce da Impostazioni.

## Sessioni successive della fase 1

1. Personale con i soprannomi dei rapportini.
2. Articoli del magazzino con codice etichetta, costo medio e ricarico.

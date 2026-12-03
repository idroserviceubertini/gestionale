# Prossima sessione: articoli del magazzino

Questa pagina dice da dove si riparte. Si aggiorna alla fine di ogni sessione di sviluppo.

## Dove siamo (3 dicembre 2026)

Fase 1, quarta sessione chiusa: versione 0.4.0. Oltre ad accesso, Home, Clienti, Cantieri e interventi, Impostazioni e Guida funziona:

- **Ore e personale**: elenco con ricerca per nome, cognome, soprannome, qualifica e recapiti; filtro interni o esterni; controlli (senza soprannome, senza cognome); persone non attive nascoste. Scheda con nome, cognome, qualifica, rapporto interno o esterno, soprannomi scritti sui rapportini (uno per riga), recapiti e note; disattivazione al posto dell'eliminazione. Un soprannome già di un'altra persona non si salva e l'app dice di chi è. Uso descritto in [Personale](../uso/05-personale.md).
- **Database**: nessuna migrazione in questa sessione; tabelle, regole e permessi di `personale` e `personale_alias` erano già pronti.

Dati di prova: 10 persone, tutte interne e attive. Soprannomi: Fra (Francesco Ubertini, titolare), Marco (Marco Ubertini), Simo (Simone Ubertini), Manu (Manuel Andrelli), Ste (Stefano Gobbi), Nico (Niccolò Filippetti), Lino (Lino Saracini), Claudio (Claudio Scoponi). Senza soprannome: Cristiano Lillini (da chiedere) e Martina Tittarelli (segreteria). Restano il cantiere 2026/001 di Tesori Serena e l'intervento 2026/002 di Sestilli Fiorisa; nella nota del cantiere Tesori c'è l'offerta 189/2026 con le due opzioni (6.800 o 7.300 euro IVA esclusa), opzione scelta da verificare.

## Decisioni prese in questa sessione

- Non ci sono tecnici esterni: tutti i tecnici sono interni. Il campo interno o esterno resta per il futuro e parte da "interno". Si potranno aggiungere persone in qualunque momento.
- Martina è nel personale anche se di solito non è un costo dei cantieri: le sue ore, quando si registreranno, saranno di ufficio.
- Un soprannome indica una sola persona (chiave primaria del database): se due persone si firmano allo stesso modo, si usa un soprannome con l'iniziale del cognome.
- Le persone non si eliminano: si disattivano, così le ore restano nello storico.
- Telefono ed email del personale sono facoltativi e non generano controlli: per i dipendenti non servono.
- In questa fase i dati di prova incerti o sbagliati restano nel gestionale e si segnalano (note, controlli): servono a provare l'app e a scoprire funzioni utili. I dati veri si caricano nella fase 5.

## Come si riparte

1. Collegare alla sessione il repository GitHub `idroserviceubertini/gestionale` e leggere `CLAUDE.md`, questa guida e il documento mastro (link nel [passaggio di consegne](01-passaggio-di-consegne.md)).
2. Creare un ramo per la sessione, per esempio `fase-1-articoli`.
3. Il database si raggiunge con il connettore Supabase (progetto `sdclptqtaxwvmwtcmutn`), la pubblicazione è automatica dopo il merge.

## Obiettivo della sessione

| Parte | Cosa deve fare |
| --- | --- |
| Elenco degli articoli | Codice dell'etichetta interna, descrizione, unità di misura, costo, ricarico e prezzo di vendita (vista `v_articoli`), attivi e no, con ricerca |
| Scheda | Dati dell'articolo, ricarico proprio o predefinito da Impostazioni, prezzo di vendita calcolato |
| Fornitori | Elenco e scheda essenziali, perché il costo medio arriva dai prezzi dei fornitori |
| Import | Da Excel o CSV, se Idroservice ha già un elenco degli articoli |
| Guida | Pagina d'uso degli articoli |

## Da preparare prima della sessione

- Una foto di un'etichetta interna degli articoli, per capire com'è fatto il codice.
- Se esiste, l'elenco degli articoli (circa 500) in Excel o esportato da Levante, con codice, descrizione, unità di misura e costo.
- I fornitori principali.
- Il ricarico predefinito, se è stato deciso.

## Da ricordare per la sessione rapportini (fase 2)

Emerso dagli 8 rapportini del cantiere Tesori e dall'intervento Sestilli:

- Il cliente si scrive in molti modi ("Serena Tesori", "Serena (Edil 2)", "Serena / Edildue", "Edil No Problem", "Tosori" a matita): la lettura propone il lavoro aperto del cliente e usa `lavori.nomi_rapportini`. Quando l'ufficio conferma un abbinamento con un nome nuovo, il nome si aggiunge al lavoro.
- La via spesso manca o contiene il comune ("via Sirolo"): se il cliente ha un solo lavoro aperto in quel comune, l'app lo propone anche senza via.
- Date incomplete ("23/11/20") o con cifre ripassate: anno dal contesto, avviso se la data cade fuori dal periodo del lavoro o nel futuro.
- Orari e totali corretti a penna: l'app ricalcola ore e importi e segnala se non coincidono con quelli scritti.
- Extra scritti in tre modi (nelle note, cerchiati a margine, evidenziati sotto il riquadro) e a volte parziali, per esempio "4 ore per 2 operai" su 8,5 ore a testa.
- Nella verifica del rapportino serve poter indicare o correggere se il lavoro è a preventivo o a consuntivo. A preventivo il rapportino arriva spesso senza materiali (sparati con la pistola) e ogni riga di ore o materiali si può segnare come extra; a consuntivo ore e materiali si fatturano voce per voce.
- Dal rapportino nasce il lavoro se non esiste: cantiere "in corso", intervento "chiuso".
- I materiali possono superare il riquadro del modulo (22 righe sull'intervento Sestilli): il modulo nuovo ha bisogno di più righe o del retro.
- Le ore vanno a una persona del personale: la lettura cerca il nome scritto tra i soprannomi (`personale_alias`), poi tra nomi e cognomi. Se non trova nessuno o trova più persone, propone e chiede conferma; quando l'ufficio abbina un nome nuovo, l'app propone di aggiungerlo ai soprannomi di quella persona.
- Le ore di Martina, quando si registreranno, sono di ufficio e non vanno sui cantieri.

## Lasciato aperto

- Dati di prova da verificare, segnati nelle note: opzione scelta nell'offerta 189/2026 del cantiere Tesori (importo del preventivo vuoto), comune di via Appennini 3 (Sestilli), categorie di EDILDUE snc ed EDIL NO PROBLEM, soprannome di Cristiano Lillini.
- Idea da valutare: poter segnare a mano un dato come incerto o da verificare (clienti, lavori, personale), con un controllo che li elenca. Utile ora per provare l'app con dati di prova e dopo per l'ufficio.
- Fase 3: `movimenti_magazzino` oggi chiede un lavoro su ogni uscita; va ammesso lo scarico con il solo nome, da assegnare.
- Advisor di sicurezza di Supabase "Leaked Password Protection Disabled": si attiva con il piano Pro (vedi [Database](../tecnica/02-database.md)).
- Ricarico predefinito: appena deciso si inserisce da Impostazioni.
- Colonna `lavori.numero`: il codice pubblicato non la legge più, ma la usano le viste `v_lavori_consuntivo` e `v_certificazioni_da_fare`. Per toglierla serve una migrazione che ricrei le due viste senza `numero`.

## Sessioni successive della fase 1

Con gli articoli la fase 1 è completa. Poi la fase 2: rapportini e ore.

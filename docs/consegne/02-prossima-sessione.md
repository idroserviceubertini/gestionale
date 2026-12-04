# Prossima sessione: fase 2, rapportini

Questa pagina dice da dove si riparte. Si aggiorna alla fine di ogni sessione di sviluppo.

## Dove siamo (4 dicembre 2026)

Fase 1 chiusa con la quinta sessione: versione 0.5.0. Oltre ad accesso, Home, Clienti, Cantieri e interventi, Ore e personale, Impostazioni e Guida funziona il **Magazzino**, descritto in [Magazzino](../uso/06-magazzino.md):

- **Articoli**: materiali e lavorazioni con il codice dell'etichetta; costo netto, ricarico e prezzo di vendita collegati (si salvano costo e ricarico a 4 decimali, il prezzo si calcola in `v_articoli`); marca, fornitore abituale, ubicazione e scorta minima; controlli; modifiche in blocco di ricarico, fornitore e stato; giacenza calcolata, inventario dalla scheda e storico dei movimenti.
- **Export e import in Excel**: fa fede il codice; anteprima con i cambiamenti importanti (descrizione, tipo, unità, stato, costo o prezzo oltre il 20%); colonna "Giacenza contata" per l'inventario; riconosce l'esportazione di Levante salvata come .xlsx.
- **Attrezzature**: singole o gruppi di attrezzi con un solo codice e l'elenco del contenuto, codice automatico ATT0001, uscite e rientri registrati a mano dall'ufficio con persona e lavoro.
- **Fornitori**: elenco e scheda, disattivazione, nome unico.
- **Database**: migrazione `articoli_magazzino` (vedi [Database](../tecnica/02-database.md)).

Dati di prova caricati dall'esportazione di Levante del 4 dicembre 2026: 1.065 articoli (2 lavorazioni, i carotaggi; "RL" senza descrizione caricato come non attivo; 27 senza unità di misura messi a pz con una nota), 2 attrezzature (pressatrice Pressgun e Powerclear, che in Levante erano articoli a costo zero), 8 fornitori (EDIF, AEF, Cardinale, Unicom, Imeter, Arbo, Cambielli, Pesaresi). Il fornitore abituale è assegnato dal prefisso del codice solo dove è certo: AEF, EDI (EDIF), CAR (Cardinale), PES (Pesaresi), ARB (Arbo). La giacenza di Levante non è stata importata: 217 articoli erano in negativo, si parte dall'inventario fisico. I costi sono quelli di Levante, alcuni fermi al 2020-2023: si aggiornano alla configurazione finale.

## Decisioni prese in questa sessione

- Idroservice parte dal costo netto pagato al fornitore e applica un ricarico; lo sconto sul listino non si usa. Fa fede il costo netto dell'articolo, l'ultimo pagato, non la media tra i fornitori prevista nel documento mastro.
- Costo, ricarico e prezzo di vendita si aggiornano a vicenda: cambiando il prezzo si ricalcola il ricarico, cambiando il ricarico il prezzo, cambiando il costo il prezzo segue con lo stesso ricarico. Il ricarico si decide per singolo articolo.
- Export e reimport del magazzino in Excel, con il codice come chiave anche se cambia il nome, e segnalazione dei cambiamenti importanti.
- Le lavorazioni (per esempio i carotaggi) sono articoli che si fatturano ma non hanno giacenza.
- Le attrezzature speciali stanno in magazzino a costo zero, non vanno in fattura e servono a sapere chi le prende, quando e per quale lavoro. Un gruppo di attrezzi che esce insieme ha un solo codice.
- Un codice indica una sola cosa tra articoli e attrezzature.
- Desiderio per la fase 3: caricare bolle e fatture d'acquisto per tenere aggiornati i costi. Proposta: leggere il file XML della fattura elettronica del fornitore, che ha già codici, quantità e prezzi netti, invece della foto della bolla.

## Come si riparte

1. Collegare alla sessione il repository GitHub `idroserviceubertini/gestionale` e leggere `CLAUDE.md`, questa guida e il documento mastro (link nel [passaggio di consegne](01-passaggio-di-consegne.md)).
2. Creare un ramo per la sessione, per esempio `fase-2-rapportini`.
3. Il database si raggiunge con il connettore Supabase (progetto `sdclptqtaxwvmwtcmutn`), la pubblicazione è automatica dopo il merge.
4. Serve la carta aziendale per il credito dell'API di Anthropic (lettura dei rapportini con l'IA) e l'account della Console Anthropic con l'email di Idroservice.

## Obiettivo della fase 2

Rapportini fotografati e letti con l'IA, verifica dell'ufficio con foto e dati affiancati, ore per persona e giornata, materiali ed extra sul lavoro, consuntivo e da fatturare. Il piano di dettaglio della fase è nel documento mastro.

## Da ricordare per i rapportini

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
- Materiali dei rapportini: la lettura cerca l'articolo per codice, poi per descrizione e marca ("5 valvole RBM 3/8"); se non lo trova propone una voce libera con prezzo a mano, che l'ufficio può trasformare in articolo. Il prezzo di vendita si copia sulla riga al momento della conferma.

## Lasciato aperto

- Domande sul magazzino: regole fisse di ricarico per tipologia o fascia di costo, se ci sono; ricarico predefinito; fornitore dei codici di 8 cifre (747 iniziano per 12) e dei prefissi COM, CAGN, CMC, ROM e CRF; cos'è il numero piccolo in alto sull'etichetta (per esempio 00159719); con quale stampante e programma si stampano oggi le etichette, per stamparle dall'app.
- Stampa delle etichette con il codice a barre (Code 128) per articoli nuovi e attrezzature: da fare quando si conosce la stampante.
- Fase 3: `movimenti_magazzino` oggi chiede un lavoro su ogni uscita; va ammesso lo scarico con il solo nome, da assegnare. Le uscite dal terminale copiano il prezzo di vendita da `v_articoli`: per questo il ruolo magazzino ora legge le impostazioni.
- Dati di prova da verificare, segnati nelle note: opzione scelta nell'offerta 189/2026 del cantiere Tesori (importo del preventivo vuoto), comune di via Appennini 3 (Sestilli), categorie di EDILDUE snc ed EDIL NO PROBLEM, soprannome di Cristiano Lillini, articolo "RL" e articoli senza unità di misura.
- Idea da valutare: poter segnare a mano un dato come incerto o da verificare (clienti, lavori, personale, articoli), con un controllo che li elenca.
- Advisor di sicurezza di Supabase "Leaked Password Protection Disabled": si attiva con il piano Pro (vedi [Database](../tecnica/02-database.md)).
- Colonna `lavori.numero`: il codice pubblicato non la legge più, ma la usano le viste `v_lavori_consuntivo` e `v_certificazioni_da_fare`. Per toglierla serve una migrazione che ricrei le due viste senza `numero`.
- Il pacchetto principale dell'app supera i 600 kB e la build lo segnala: quando servirà, le schermate meno usate si possono caricare solo quando si aprono, come già la Guida e gli import.

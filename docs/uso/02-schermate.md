# Le schermate e le fasi

Il menu a sinistra (su telefono si apre con il pulsante **Menu** in alto) ha le stesse voci del prototipo approvato da Francesco e Simone. Sul computer **Riduci il menu**, in fondo al menu, lo stringe alle sole icone per avere più spazio; passando sopra un'icona si legge il nome della voce, e la freccia nello stesso punto lo riallarga. L'app ricorda la scelta. Ogni schermata ha in alto a destra il pulsante **?**, che porta alla pagina di questa guida che la spiega.

Negli elenchi (clienti, lavori, rapportini, personale, articoli, attrezzature, fornitori, righe da abbinare) la colonna **#** numera le righe come le vedi, con filtri e ordinamento di quel momento. Sul computer, scorrendo un elenco lungo, i controlli restano in cima in versione ridotta: ricerca, numero di righe e azioni sulle righe scelte. Gli altri filtri tornano tornando in cima.

Nelle schede (cliente, lavoro, rapportino, articolo e le altre) il collegamento sopra il titolo, con la freccia **‹**, riporta all'elenco. Se c'è un errore, il campo sbagliato diventa rosso con il perché sotto, e il messaggio compare vicino al pulsante di salvataggio. Se ci sono modifiche non salvate e premi una voce del menu o un altro collegamento dell'app, l'app chiede se uscire senza salvare; chiudendo o ricaricando la pagina lo chiede il browser. Il tasto Indietro del browser invece non avvisa.

Le schermate arrivano a fasi: quelle che mancano sono elencate in fondo, in **In arrivo**.

## Pronte

| Schermata | Cosa fa |
| --- | --- |
| Home | Saluto con la data, scadenze scadute o in arrivo, stato del collegamento al database con la tariffa oraria in uso, prossima sessione di sviluppo e avanzamento delle fasi |
| Clienti | Elenco con ricerca, filtri, controlli dei dati e ordinamento; scheda modificabile; nuovo cliente; archiviazione; import da Excel e CSV con anteprima; export in Excel. Tutto in [Clienti](03-clienti.md) |
| Cantieri e interventi | Elenco con numero per anno, ricerca, filtri, controlli e ordinamento; scheda con cliente, luogo dei lavori, modalità a consuntivo o a preventivo, riepilogo economico, rapportini, extra con il riepilogo da mandare al cliente, certificazioni e pratiche con cosa manca per rilasciarle, link a Drive. Tutto in [Cantieri e interventi](04-lavori.md) |
| Rapportini | Elenco con ricerca e filtri; inserimento a mano con gli stessi campi del modulo di carta: squadra con gli orari, lavoro svolto, stato del lavoro, materiali dal magazzino o voci libere, extra con ore e operai, conti del rapportino; rapportino letto dalle foto con Claude e verificato accanto alla foto. Tutto in [Rapportini](07-rapportini.md) |
| Da fatturare | Lavori con qualcosa da fatturare, dal più urgente, con quanto resta e da quanto aspetta il primo rapportino; registro delle fatture emesse con gli incassi; registrazione di una fattura con i lavori coperti, che segna fatturati i rapportini. Tutto in [Da fatturare, fatture e certificazioni](08-fatture-e-certificazioni.md) |
| Certificazioni | Certificazioni e pratiche di tutti i lavori, anche già incassati, con cosa manca per rilasciarle, e stato da cambiare una alla volta o insieme. Tutto in [Da fatturare, fatture e certificazioni](08-fatture-e-certificazioni.md) |
| Scadenze | Tutte le scadenze in un elenco: azienda (assicurazioni, DURC, certificazioni, tarature), mezzi, clienti, attrezzature e anche corsi e visite del personale; viste Da guardare, Tutte le aperte e Fatte; scheda con ente, preavviso, ripetizione e collegamenti; Segna fatta che prepara la prossima; mezzi con le loro scadenze; tipi di scadenza modificabili. Tutto in [Scadenze](09-scadenze.md) |
| Ore e personale | Personale: elenco con ricerca, filtri e controlli; scheda con i soprannomi scritti sui rapportini; disattivazione. Ore: ore di ogni persona dai rapportini e d'ufficio, riepilogo dell'anno, ufficio mese per mese, giorno per giorno. Assenze: ferie, permessi, malattia, corsi e fiere, anche per più persone e più giorni insieme. Corsi e visite: lo specchietto di chi ha cosa e cosa scade, con la scheda di ogni corso, patentino o visita e i rinnovi. Mese per le paghe: la griglia del mese con straordinari e buoni pasto, da scaricare in Excel o da mandare al commercialista con una mail Gmail già scritta. Tutto in [Personale](05-personale.md) |
| Magazzino | Articoli (materiali e lavorazioni) con codice dell'etichetta, codici dei fornitori, costo netto, ricarico e prezzo di vendita collegati, giacenza e inventario, export e reimport in Excel, bolle lette dalle foto con Claude, fatture caricate dal file XML della fattura elettronica, bolle e fatture caricate da file Excel, etichette Dymo; attrezzature singole e gruppi di attrezzi con uscite e rientri, anche dal terminale, e il controllo dei gruppi al rientro; fornitori. Tutto in [Magazzino](06-magazzino.md). Dal pulsante **Terminale** si apre la schermata del TC22; in **Uscite e rientri** si controllano e si assegnano le operazioni del terminale |
| Impostazioni | Valori usati nei calcoli, modificabili: tariffa oraria, ricarico predefinito sugli articoli, anticipo degli avvisi di scadenza, mail automatica delle scadenze (frequenza, ora, destinatari, prova), calendario Google delle scadenze, modello usato per leggere rapportini e bolle dalle foto, soglie di straordinari e buoni pasto del mese per le paghe, mail del commercialista. Spazio occupato dalle foto. Campi personalizzati di lavori e clienti. Da qui si cambia anche la password |
| Guida | Questa guida, con la ricerca: scrivi una funzione, un pulsante o un argomento nella casella in alto e compaiono solo le sezioni che ne parlano, con un pezzo del testo per capire se è quella giusta. Un clic apre la sezione; Invio apre la prima, Esc torna alla pagina |

Nelle pagine lunghe, scorrendo verso il basso compare in basso a destra un pulsante rotondo con la freccia: riporta in cima alla pagina.

## Le Impostazioni

| Valore | Cosa fa |
| --- | --- |
| Tariffa oraria | Euro più IVA per ora di ogni operaio. Si copia su ogni riga di ore quando la si registra: se la cambi, le ore già registrate restano con la tariffa di allora |
| Ricarico predefinito | Percentuale applicata al costo netto degli articoli che non hanno un ricarico proprio, fino a 4 decimali. Lascialo vuoto finché non è deciso: quegli articoli restano senza prezzo di vendita e compaiono nel controllo "Senza prezzo di vendita" |
| Anticipo degli avvisi | Quanti giorni prima di una scadenza arriva l'avviso, se la scadenza non ne ha uno suo |
| Lettura dei rapportini e delle bolle dalle foto | Il modello di Claude che legge le foto di rapportini e bolle: Haiku 5.5 (il più economico), Sonnet 5.5 (di partenza) o Opus 5.5 (il più preciso). Vale per le letture nuove; su un rapportino o una bolla da verificare si può rileggere con un altro modello |
| Mese delle ore per le buste paga | Ore di una giornata normale (8: dal lunedì al venerdì le ore in più sono straordinari) e ore minime per il buono pasto (8, la giornata intera). Valgono per la scheda Mese per le paghe di Ore e personale, anche per i mesi passati. **Mail del commercialista**: a chi va la mail con il riepilogo delle ore del mese. Vedi [Personale](05-personale.md) |

I numeri si scrivono con la virgola, per esempio 40,00. **Salva le impostazioni** si attiva quando cambi un valore.

Il riquadro **Avvisi delle scadenze via email** regola la mail automatica delle scadenze: se parte da sola (**Avvisi automatici attivi**), ogni quanti giorni, da che ora, a chi e con quale mittente. **Manda una prova adesso** la manda subito con le impostazioni salvate. Il riquadro **Scadenze nel calendario Google** accende o spegne la copia delle scadenze nel calendario "Scadenze Idroservice", con l'ID del calendario e **Sincronizza adesso**. Il funzionamento di entrambi è spiegato in [Scadenze](09-scadenze.md).

Il riquadro **Foto di rapportini e bolle** dice quante foto sono archiviate e quanto spazio occupano rispetto a 1 GB, con il dettaglio di rapportini e bolle, lo spazio del piano gratuito di Supabase. Quando ci si avvicina al limite si passa al piano a pagamento oppure si tolgono le foto più vecchie: i fogli di carta restano in ufficio.

## I campi personalizzati

In **Impostazioni**, nel riquadro **Campi personalizzati**, l'ufficio aggiunge le informazioni in più che vuole sulle schede di cantieri e interventi o dei clienti, per esempio "Tipo di impianto" con le voci Metano, GPL, Gasolio. Per ogni campo si sceglie la scheda, il nome e il tipo: testo, numero, data, sì o no, scelta da un elenco. I campi compaiono in fondo alla scheda, nel gruppo **Campi personalizzati**.

Nome e voci dell'elenco si cambiano in qualunque momento; il tipo no. Un campo che non serve più si disattiva togliendo la spunta **Attivo**: sparisce dalle schede, ma i valori già scritti restano salvati e ricompaiono se lo riattivi.

## In arrivo

| Schermata | Cosa farà | Fase |
| --- | --- | --- |
| Avvisi e calendario | Avvisi delle scadenze via email e calendario Google | 4 |

## Le fasi

| Fase | Cosa contiene | Stato |
| --- | --- | --- |
| 0: preparazione | Account, hosting, struttura del database | Completata |
| 1: fondamenta | Accesso, clienti, cantieri e interventi, personale, magazzino | Completata |
| 2: rapportini e ore | Rapportini, ore, conti del lavoro, lettura con IA, da fatturare, fatture | Completata |
| 3: magazzino | Fattura elettronica dei fornitori (fatta), terminale TC22 con uscite e rientri di materiale e attrezzature (fatto), materiali da fatturare dal magazzino (fatti), anagrafica degli articoli | In corso |
| 4: scadenze e personale | Scadenze di azienda, mezzi, clienti e attrezzature, corsi e visite del personale, avvisi via email, calendario Google: tutto costruito, con le prove in corso | In corso |
| 5: integrazione e avvio | Import dei dati reali, inventario, prova con la carta | Da iniziare |

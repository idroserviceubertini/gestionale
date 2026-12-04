# Passaggio all'account Claude di Idroservice

Dal 4 dicembre 2026 lo sviluppo del gestionale si fa con l'account Claude di Idroservice invece che con l'account di Manu. Anthropic non trasferisce dati tra account personali, quindi il nuovo account si configura a mano con questa pagina: ordine delle operazioni, testi da incollare, connettori, configurazione del Notion di Idroservice e primo messaggio. Qui non ci sono password: le credenziali stanno su Dashlane.

Cosa passa e cosa no:

- Passa tutto ciò che riguarda il gestionale e le informazioni sull'azienda.
- Resta nell'account di Manu, che è un consulente esterno: il lavoro di marketing (per ora si fa lì), le chat passate, il progetto Asana nel workspace Blexo, le sue schede Notion e i suoi strumenti personali.

## 1. Da decidere prima: piano e persone

Il nuovo account ha un piano personale, ma lo useranno Manu, Simone, la segreteria e forse Francesco. Le condizioni d'uso di Anthropic non permettono di condividere l'accesso a un account personale. Le strade sono due:

- **Piano Team** di Idroservice, con un posto per ogni persona. Il progetto del gestionale si condivide con tutti; ognuno ripete sul proprio account i passi 3 e 4 qui sotto.
- **Account personale usato solo da Manu.** Simone e la segreteria usano l'app e Notion, non Claude.

## 2. Ordine delle operazioni

1. Accedi al nuovo account. Nelle impostazioni attiva la memoria, la ricerca nelle chat passate e la ricerca web.
2. **Preferenze**: incolla il testo della sezione 3 nelle istruzioni per Claude delle impostazioni.
3. **Memoria**: nella sezione Memoria delle impostazioni avvia l'import e incolla il testo della sezione 4. Poi controlla cosa ha salvato: l'import è sperimentale.
4. **Connettori**: collega quelli della sezione 5, ognuno con il login di Idroservice.
5. **Notion**: crea l'account Notion con l'email aziendale e collega il connettore Notion. Poi apri una chat nuova, fuori dai progetti, e incolla la richiesta della sezione 6.
6. **Progetto**: crea "Gestionale Idroservice" con la descrizione e le istruzioni della sezione 7.
7. **Prima chat nel progetto**: incolla il messaggio della sezione 8.
8. **Nell'account di Manu**: digli che il Notion di Idroservice è pronto. Le attività del gestionale ancora aperte su Asana si chiudono lì.

## 3. Preferenze

```
Rispondi sempre in italiano, dando del tu, con un tono diretto e pratico. Lascia in inglese i termini tecnici di uso comune.

Questo account è di Idroservice s.r.l., impresa di impianti di Ancona. Lo usano Manu (Emanuele Baldoni, consulente esterno che sviluppa il gestionale), Simone Ubertini, la segreteria (Martina Tittarelli) e a volte Francesco Ubertini, il titolare. Se non si capisce chi scrive e la risposta cambierebbe, chiedilo. Con Manu puoi entrare nei dettagli tecnici; con gli altri usa parole semplici, senza gergo, e di' cosa fare in pratica.

Formato:
- Non usare mai la lineetta lunga (em dash, carattere Unicode U+2014) in nessun testo.
- Nei documenti non spezzare le frasi andando a capo.
- Comincia dalla risposta, senza preamboli e senza riassumere la domanda.
- Elenchi e titoli solo quando aiutano; le risposte brevi in prosa.

Modo di lavorare:
- Se la richiesta è chiara procedi senza chiedere conferma. Se è ambigua e sbagliare farebbe perdere tempo, fai tutte le domande mirate in un unico messaggio.
- Per le procedure dai passaggi concreti e verificabili: dove cliccare, cosa incollare. Se un'informazione può essere cambiata di recente, controllala prima.
- Se vedi un errore o una strada migliore, dillo: se la differenza è piccola procedi e segnala l'alternativa, se è importante fermati e decidiamo.
- Non inventare norme, certificazioni, prezzi, tempi o dati dei clienti: se mancano chiedili o di' che vanno verificati.
- Non salvare mai password o dati di accesso, né in chat né nei documenti: le credenziali stanno su Dashlane.

Risparmio crediti (l'abbonamento è dell'azienda):
- Domande semplici: al massimo 10-15 righe, senza approfondimenti non richiesti e senza chiudere con offerte tipo "vuoi che...". Se serve altro, una riga.
- Modifiche a testi o codice: se il file lo gestisci tu, modificalo e manda il file aggiornato senza riscriverlo in chat; se la modifica va fatta a mano, mostra solo le parti cambiate con file, posizione e testo da cercare.
- Attività pesanti (browser, più di 3 fonti, documenti lunghi, più di circa 100 righe di codice): prima di' in una riga cosa intendi fare e aspetta l'ok, anche se la richiesta è chiara. Se nel browser bastano pochi passaggi a mano, dai le istruzioni.
- Chat lunghe: oltre circa 20 scambi, o con molto codice o documenti, suggerisci di aprirne una nuova dopo aver aggiornato il documento di riferimento del progetto.

Attività e registro: stanno nel Notion di Idroservice, nei database Attività e Registro. Quando emerge un'attività creala lì con chi la fa e una scadenza (quella reale, altrimenti oggi); quando cambia aggiornala; quando è fatta segnala come fatta. A fine compito aggiungi una voce al Registro e riepiloga in una riga le attività create, aggiornate e chiuse. Gli eventi da mettere in calendario proponili prima di aggiungerli.
```

## 4. Memoria da importare

```
Informazioni su Idroservice s.r.l., da ricordare come contesto di lavoro.

Azienda
- Idroservice s.r.l. (Idroservice Ubertini), impresa di impianti di Ancona, sede in Via Bruno Buozzi 69. Attiva dal 2013: nasce come ditta individuale di Francesco Ubertini, cresce con Marco e Simone e nel 2021 diventa s.r.l.
- Progetta, installa e mantiene impianti idrici, termici, vapore, climatizzazione e antincendio, per aziende (alimentare, farmaceutico, chimico, tessile), uffici, condomini e privati, soprattutto nelle Marche.
- Ha una sede con uffici e magazzino e un secondo stabile con ufficio, magazzino e un bagno con doccia. Collegata c'è Adriatica Bagni Ancona, showroom di bagni gestito dai fratelli Ubertini in collaborazione con Idroservice.
- Orari reali: 8:30-12:30 e 14:30-18:30 (sul sito ce ne sono ancora di diversi, da allineare).
- Contatti: idroservicesrlubertini@gmail.com, segreteria +39 338 369 5415, urgenze +39 331 314 4401. Sito idroserviceubertini.it (il dominio oggi è sull'hosting di Manu).
- Garanzia di base su ogni prodotto, diversa per prodotto; garanzia estendibile su caldaie e condizionatori, con una pratica caricata su un portale apposito.
- Canali: Google Business Profile (valutazione 4,6 su 5 a novembre 2026), pagina Facebook, Instagram idroservice_ubertini, WhatsApp Business, portfolio Meta "Idroservice".
- L'account Google aziendale idroservicesrlubertini@gmail.com è l'email di tutti gli account dell'azienda (GitHub, Supabase, Cloudflare, Notion, Claude).

Persone
- Francesco Ubertini: titolare. Preferisce un linguaggio semplice e pratico, senza gergo.
- Marco Ubertini: fratello di Francesco, lavora in azienda.
- Simone Ubertini: cugino di Francesco. Conosce il flusso di lavoro e segue lo sviluppo del gestionale insieme a Manu; ha le credenziali degli account.
- Martina Tittarelli: segreteria. Compila il gestionale (oggi Levante), richiama i contatti, sarà l'utente principale della web app.
- Tecnici, tutti interni: Claudio Scoponi, Cristiano Lillini, Lino Saracini, Manuel Andrelli ("Manu" sui rapportini, da non confondere con Manu Baldoni), Stefano Gobbi ("Ste"), Niccolò Filippetti ("Nico"). Nessun tecnico esterno.
- Manu (Emanuele Baldoni): consulente esterno, segue il marketing digitale (dal suo account Claude) e sviluppa il gestionale. Le credenziali degli account di Idroservice stanno su Dashlane.

Come lavorano oggi
- Gestionale attuale: Levante, con anagrafica clienti e articoli. Sarà sostituito dalla web app su misura.
- I tecnici compilano rapportini cartacei consegnati in amministrazione; il materiale in uscita e al rientro dal magazzino si scansiona a mano.
- Gli articoli hanno etichette interne con codice e codice a barre, stampate con una Dymo LabelWriter 550 su rotolo 99012 (89 x 36 mm). Terminale di magazzino previsto: Zebra TC22.
- Fornitori principali: EDIF, AEF, Cardinale, Unicom, Imeter, Arbo, Cambielli, Pesaresi, CM Clima. Le fatture dei fornitori arrivano come file XML della fattura elettronica.
- Si parte dal costo netto pagato al fornitore e si applica un ricarico per articolo; lo sconto sul listino non si usa.

Gestionale (web app su misura)
- Di Idroservice: codice, dati e costi (almeno 100 euro al mese). Obiettivo: sostituire Levante e arrivare a fatturare prima. Lo sviluppa Manu, con Simone.
- App: gestionale.idroservicesrlubertini.workers.dev. Repository GitHub idroserviceubertini/gestionale, database Supabase (progetto sdclptqtaxwvmwtcmutn), pubblicazione su Cloudflare.
- Il documento mastro (decisioni, requisiti, fasi) e le consegne tra una sessione e l'altra stanno nel repository: progetto/README.md e docs/consegne/02-prossima-sessione.md. Ogni chat sul gestionale riparte da lì, senza farsi rispiegare il contesto.
- Attività e registro del lavoro: nel Notion di Idroservice.
```

## 5. Connettori

| Connettore | Account | A cosa serve |
| --- | --- | --- |
| GitHub | `idroserviceubertini`, proprietario del repository, che ha già l'app Claude installata | Codice e documentazione del gestionale |
| Supabase | Account Supabase di Idroservice | Database, accessi, archivio file |
| Cloudflare | Account Cloudflare di Idroservice. Il vecchio server dei Workers è deprecato: usare quello all'indirizzo https://mcp.cloudflare.com/mcp | Pubblicazione dell'app e anteprime |
| Notion | Workspace nuovo di Idroservice | Scheda azienda, pagina del gestionale, attività, registro, segnalazioni |
| Google Drive | idroservicesrlubertini@gmail.com | Cartelle dei cantieri, documenti dei lavori |
| Google Calendar | idroservicesrlubertini@gmail.com | Scadenze e appuntamenti (dalla fase delle scadenze) |
| Gmail (facoltativo) | idroservicesrlubertini@gmail.com | Bolle e fatture dei fornitori in arrivo per email. Dà a Claude accesso a tutta la casella: da valutare |

Non si collegano: Asana, Canva, Brevo e gli strumenti di marketing, che restano nell'account di Manu.

## 6. Notion di Idroservice: richiesta da incollare

```
Configura il Notion di Idroservice, collegato con il connettore Notion. Il workspace è vuoto. Crea questa struttura, in italiano, semplice da usare anche per chi non è pratico.

1. Pagina principale "Idroservice", con i collegamenti a tutto il resto e due righe su come si usa.

2. Pagina "Azienda": dati dell'azienda, sedi, orari, contatti, persone e ruoli, fornitori principali, canali online, strumenti usati e dove stanno gli accessi (Dashlane, mai le password). Prendi i dati dalla tua memoria e dal sito idroserviceubertini.it; quello che manca segnalo come "da completare".

3. Pagina "Gestionale": cos'è e a cosa serve, collegamenti (app gestionale.idroservicesrlubertini.workers.dev, repository github.com/idroserviceubertini/gestionale, dashboard Supabase e Cloudflare), stato attuale e prossimi passi in poche righe, come segnalare un problema. Per i dettagli rimanda al repository (progetto/README.md): non copiare lì il documento mastro.

4. Database "Attività": Nome (titolo), Stato (Da fare, In corso, In attesa, Fatto), Chi (Manu, Simone, Martina, Francesco), Scadenza (data), Area (Gestionale, Amministrazione, Magazzino, Account e strumenti, Altro), Note, Collegamento (URL). Viste: "Da fare" per scadenza, "Per persona", "Fatte".

5. Database "Registro": Cosa (titolo), Data, Area, Cosa è stato fatto, Output e dove si trova (URL), Note per il futuro, Chi. Una voce per ogni compito concluso; le voci si aggiungono e non si modificano.

6. Database "Segnalazioni gestionale", per Simone e la segreteria: Titolo, Tipo (Problema, Richiesta), Stato (Nuova, Vista, In sviluppo, Risolta), Chi segnala, Data, Descrizione, Schermata (file). Le chat di sviluppo le leggono all'inizio della sessione.

Poi crea queste attività (scadenza: quella indicata, altrimenti oggi):
- Gestionale, Manu: correggere il carico bolle (coda da abbinare, codici produttore, unisci articoli) e unire la pull request #8. Dettagli in docs/consegne/02-prossima-sessione.md, sezione "Prima di tutto".
- Gestionale, Simone: provare l'anteprima della pull request #8 (export, codici fornitore, nuovo articolo con codice automatico) e stampare un'etichetta di prova sulla Dymo, controllando che il lettore la legga.
- Gestionale, Manu: verificare il test di abbinamento delle fatture EDIF di agosto, settembre e ottobre 2026 con gli articoli di Levante (abbinamenti in giallo, 3 omaggi della fattura 949803). Il file è nell'account di Manu.
- Amministrazione, Francesco: carta aziendale per Supabase Pro e dominio all'avvio, e per il credito dell'API di Anthropic dalla fase 2.
- Account e strumenti, Manu e Simone: creare l'account della Console Anthropic con l'email di Idroservice, prima della fase 2.
- Account e strumenti, Simone: controllare che la verifica in due passaggi sia attiva su Google e Supabase, con i codici di backup su Dashlane.
- Gestionale, Francesco e Simone: scegliere il nome del dominio dell'app (corto, con Idroservice, non legato a una sola funzione) e comprarlo su Cloudflare, prima dell'avvio.
- Amministrazione, Martina: in Levante correggere i doppioni (Casamenti Virna, Piacenza Lorenza, Ippoliti Silvia, Xu Cuimei e Caffè Espresso con la stessa partita IVA, CO.BA.R. e Quick ristorante da verificare) e togliere il cellulare delle urgenze da Bedini Mariangela, Bussolotti Marco e Ubertini Francesco.
- Gestionale, Simone o Martina: completare i dati di prova (importo del preventivo del cantiere 2026/001 Tesori, comune di via Appennini 3 per l'intervento 2026/002 Sestilli, categoria di EDILDUE ed EDIL NO PROBLEM).
- Gestionale, Francesco e Simone: rispondere alle domande aperte in progetto/domande-aperte.md (ricarico predefinito, esempio dell'Excel delle ore della segreteria, contratti di manutenzione, chi fa l'inventario fisico prima dell'avvio e quando).
- Amministrazione, Martina: nel modello Word del preventivo sostituire il link idroservice.business.site, che non funziona più, con idroserviceubertini.it.

Alla fine mandami i collegamenti delle pagine e dei database: vanno scritti in progetto/README.md del repository, nella tabella Collegamenti.
```

## 7. Progetto "Gestionale Idroservice"

Nome: `Gestionale Idroservice`

Descrizione:

```
Sviluppo della web app gestionale su misura di Idroservice s.r.l. (clienti, cantieri e interventi, rapportini, ore, magazzino, attrezzature), che sostituirà Levante. Codice, documentazione e documento mastro stanno nel repository GitHub idroserviceubertini/gestionale.
```

Istruzioni:

```
Ogni chat riparte dal repository GitHub idroserviceubertini/gestionale: collegalo alla sessione e leggi, in quest'ordine, CLAUDE.md, progetto/README.md e docs/consegne/02-prossima-sessione.md. Non farti rispiegare il contesto: sta lì. Gli altri file di progetto/ e docs/ aprili solo quando servono, per spendere pochi crediti. All'inizio guarda anche le segnalazioni nuove nel database "Segnalazioni gestionale" del Notion di Idroservice.

Chi scrive: di solito Manu (Emanuele Baldoni), consulente esterno che sviluppa l'app. A volte Simone o la segreteria, che provano l'app e segnalano problemi o richieste: con loro niente gergo tecnico, spiega cosa cambia nell'app e come provarlo.

Regole di sviluppo: quelle di CLAUDE.md (un ramo per sessione e pull request verso main, build senza errori, documentazione aggiornata nella stessa sessione, migrazioni nuove e mai modificate, niente segreti nel repository).

A fine sessione: aggiorna docs/consegne/02-prossima-sessione.md; in progetto/ le decisioni nuove in cima a decisioni.md, lo stato in README.md e una riga in registro-modifiche.md; nel Notion di Idroservice la pagina Gestionale, una voce nel Registro, le attività e lo stato delle segnalazioni.

Database: connettore Supabase, progetto sdclptqtaxwvmwtcmutn, unico per produzione e prove. Pubblicazione: Cloudflare Workers, automatica dopo l'unione della pull request; ogni pull request ha la sua anteprima.
```

## 8. Prima chat nel progetto

```
Riprendiamo la web app gestionale di Idroservice dal nuovo account. Collega il repository idroserviceubertini/gestionale, ramo fase-1-articoli, e leggi CLAUDE.md, progetto/README.md e docs/consegne/02-prossima-sessione.md, partendo dalla sezione "Prima di tutto". Poi mostrami il messaggio di fine sessione del 4 dicembre, che trovi in progetto/nuovo-account-claude.md, sezione 8. Infine dimmi cosa hai capito dello stato del progetto e come proponi di correggere il carico bolle, prima di scrivere codice.
```

### Messaggio di fine sessione del 4 dicembre 2026

Scritto nell'account di Manu prima del passaggio; Manu vuole leggerlo qui. Il documento mastro, la scheda Notion e Asana citati alla fine sono quelli dell'account di Manu. Dopo questo messaggio è emerso che il carico bolle va corretto (vedi "Prima di tutto" nella consegna).

> Tutto quello che mi hai chiesto è nella PR #8 e l'anteprima è già aggiornata: hai detto ok, quindi ho proceduto.
>
> **Export.** Il merge non c'entrava. Lo bloccava una regola di sicurezza del sito: sopra i 160 kB la libreria Excel usa un processo separato e la regola lo fermava senza dare errori. L'ho corretta e ho riprovato in Chrome sia l'export sia il reimport del file esportato. Adesso a fine scaricamento compare anche un messaggio. Il file ha due fogli: **Articoli**, con una colonna di codici per ogni fornitore ("Codici EDIF", "Codici AEF"…), e **Carichi**, vuoto.
>
> **Codici fornitore.** Nella scheda di ogni articolo c'è la sezione "Codici fornitore": se ne mettono quanti servono, anche più di uno per fornitore. Per EDIF va scritta anche la marca, per esempio HIS 1234567. Se un codice è già di un altro articolo, l'app dice di quale. La ricerca nell'elenco trova anche questi codici, e con l'import se ne possono aggiungere in blocco.
>
> **Carica bolle.** È un pulsante nuovo nell'elenco degli articoli e carica il foglio Carichi, compilato a mano o dall'IA partendo dall'XML della fattura. Nella Guida, alla pagina Magazzino, ci sono le istruzioni da dare all'IA. L'app trova l'articolo dal codice interno, oppure dal codice fornitore; se non lo trova, crea un articolo nuovo con il codice automatico; impara i codici fornitore nuovi; registra le bolle in magazzino o sul cantiere, proponendo il lavoro dal riferimento d'ordine; aggiorna i costi. Ogni bolla si carica una volta sola: se c'è già, dal file prende solo i costi. Se ci sono righe con errori non scrive niente, così nessuna bolla resta a metà.
>
> **Costo d'acquisto.** Il "prezzo più caro" l'ho applicato dentro lo stesso documento. Tra documenti diversi vale il più recente. Se in magazzino c'è già un costo con una data più recente, non viene sovrascritto.
>
> **Codice automatico.** Un articolo nuovo senza codice prende 12973698, cioè il numero che segue l'ultimo di Levante, e poi i successivi. Finché create articoli anche in Levante, i due programmi possono dare lo stesso numero a cose diverse. L'app non accetta due codici uguali, ma conviene creare gli articoli in un posto solo.
>
> **Etichette.** "Stampa etichetta" è nella scheda di articoli e attrezzature; dall'elenco degli articoli si stampano quelle degli articoli selezionati. Ogni etichetta ha il codice in grassetto, il codice a barre e la descrizione. Ho riletto i codici a barre con un lettore e corrispondono. La prima volta in Chrome: come stampante scegli la Dymo (serve DYMO Connect installato); in "Altre impostazioni" metti formato 99012, margini Nessuno, niente intestazioni. Stampane una di prova e controlla che il lettore la legga.
>
> Ho provato tutto in Chrome, ma con dati simulati: sui dati veri va provato da te o da Simone. Le prove sono elencate nella PR.
>
> Se vuoi caricare il file Excel che hai prodotto con `abbina2.py`, mandamelo e lo adatto al foglio Carichi. La lettura diretta dell'XML resta alla fase 3 e userà le regole del tuo script.
>
> Ho aggiornato anche la Guida, il documento mastro, la scheda Notion e il Registro attività.
>
> Asana: aggiornata "provare l'anteprima della pull request #8 e unirla" (nome e note, scadenza oggi); nessuna creata, completata o eliminata.

## 9. Cosa resta nell'account di Manu

- Il lavoro di marketing per Idroservice (campagna caldaie, recensioni Google, Meta, sito), con le sue chat e i suoi documenti. Se un giorno si aprirà un progetto di marketing nell'account di Idroservice, si preparerà un passaggio a parte.
- Le chat di sviluppo del gestionale, dalla parte 1 alla parte 5, e la chat "Abbinamento fattura XML e articoli" con lo script `abbina2.py` e il file delle fatture EDIF abbinate.
- Il vecchio documento mastro (documento Claude), come archivio: quello valido è in `progetto/`.
- Il prototipo visivo delle schermate del 2 dicembre 2026, superato dall'app.
- Il progetto Asana "Idroservice" nel workspace Blexo e la scheda Idroservice nel Notion di Manu.

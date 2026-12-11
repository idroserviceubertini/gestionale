# Magazzino

La schermata **Magazzino** ha sette parti, che si scelgono con i pulsanti sotto il titolo: **Articoli**, **Attrezzature**, **Fornitori**, **Bolle da foto**, **Bolle caricate**, **Da abbinare** e **Uscite e rientri**. Gli articoli sono materiali e lavorazioni che si fatturano; le attrezzature sono gli attrezzi che si prestano ai tecnici e tornano indietro, senza costo e mai in fattura; i fornitori sono quelli da cui si compra; in Bolle da foto si caricano le foto delle bolle dei fornitori, che legge Claude, e aspettano quelle da verificare; in Bolle caricate c'è lo storico di tutte le bolle già entrate in magazzino; in Da abbinare aspettano le righe di bolle e fatture che l'app non ha riconosciuto; in Uscite e rientri ci sono le operazioni registrate dal terminale, con quelle da assegnare a un lavoro. Accanto a Bolle da foto, Da abbinare e Uscite e rientri c'è quante ne aspettano. I pulsanti stanno negli elenchi: aprendo un articolo, un'attrezzatura, un fornitore o un'operazione spariscono, e il collegamento sopra il titolo (per esempio **‹ Uscite e rientri**) riporta all'elenco. Negli elenchi e nelle schede si legge prima il nome dell'articolo, il codice è più piccolo accanto o sotto.

Dal terminale Zebra TC22 i tecnici registrano uscite e rientri di materiale e attrezzature leggendo le etichette (vedi [Il terminale di magazzino](#il-terminale-di-magazzino-tc22)). Dall'ufficio si preparano articoli, prezzi, inventario, codici dei fornitori, attrezzature e fornitori, si caricano le bolle dalle foto, le fatture dal file XML della fattura elettronica e bolle e fatture da un file Excel, si stampano le etichette e si controllano uscite e rientri del terminale (vedi [Uscite e rientri in ufficio](#uscite-e-rientri-in-ufficio)).

## Il codice

Ogni articolo e ogni attrezzatura ha un codice: quello stampato sull'etichetta interna e nel codice a barre che il TC22 leggerà. Per gli articoli che arrivano da Levante è il codice in grassetto dell'etichetta, per esempio 12591109.

- Il codice è unico: lo stesso codice non può stare su due articoli, e nemmeno su un articolo e un'attrezzatura, altrimenti il terminale non saprebbe cosa ha letto. Maiuscole e minuscole non contano.
- Un articolo nuovo senza codice prende il numero di 8 cifre che segue quelli di Levante, dal 12973698 in poi; i numeri già usati si saltano. Finché si creano articoli anche in Levante i due programmi possono dare lo stesso numero a cose diverse: l'app non accetta due codici uguali, ma conviene creare gli articoli in un posto solo.
- Negli import fa fede il codice: se in un file un articolo ha un nome diverso ma lo stesso codice, è lo stesso articolo e l'anteprima segnala il cambio di nome.
- Quando due articoli doppi si uniscono, il codice di quello che sparisce resta valido: le sue etichette portano all'articolo rimasto e nessun articolo o attrezzatura nuova può prendere quel codice (vedi [Unire due articoli doppi](#unire-due-articoli-doppi)).

## Gli articoli

### L'elenco

- **Cerca**: per codice, descrizione, marca, fornitore, ubicazione, note e codici dei fornitori (con o senza spazi). Più parole restringono la ricerca.
- **Tipo**: solo i materiali o solo le lavorazioni.
- **Fornitore**: gli articoli di un fornitore abituale, oppure quelli senza fornitore.
- **Controlli**: gli articoli con qualcosa da guardare (vedi sotto).
- **Mostra non attivi**: fa vedere anche gli articoli disattivati.

Un clic sull'intestazione di una colonna ordina l'elenco, un secondo clic inverte l'ordine. La colonna **#** numera le righe come le vedi in quel momento, con filtri e ordinamento. Accanto alla descrizione compare **Lavorazione** in blu per le lavorazioni e **Da controllare** in arancione se un controllo segnala qualcosa: passando sopra con il mouse si legge cosa.

### Più articoli insieme

Con le caselle a sinistra si scelgono più articoli (quella nell'intestazione li sceglie tutti quelli visibili). Compare una barra con:

- **Applica il ricarico**: dà a tutti la stessa percentuale, per esempio a tutta la raccorderia cercata per descrizione;
- **Usa il predefinito**: toglie il ricarico proprio, così vale quello delle Impostazioni;
- **Cambia fornitore in**: assegna il fornitore abituale;
- **Disattiva**, oppure **Riattiva** quando si guardano i non attivi;
- **Stampa etichette**: un'etichetta per ogni articolo scelto (vedi Etichette, più sotto).

### La scheda

| Campo | Cosa scrivere |
| --- | --- |
| Codice | Quello dell'etichetta. In un articolo nuovo si può lasciare vuoto: lo assegna l'app |
| Tipo | Materiale, oppure lavorazione (per esempio un carotaggio): si fattura ma non ha giacenza |
| Descrizione | Obbligatoria |
| Marca | Facoltativa, aiuta a riconoscere i materiali scritti sui rapportini |
| Unità di misura | pz, m, conf, coppia, kg. NR e PZ di Levante diventano pz, MT diventa m |
| Fornitore abituale | Da chi si compra di solito |
| Costo netto d'acquisto | Quanto lo paghiamo al fornitore, IVA esclusa |
| Ricarico | Percentuale sul costo. Vuoto: vale il ricarico predefinito delle Impostazioni |
| Prezzo di vendita | Costo più ricarico |
| Ubicazione e scorta minima | Solo per i materiali: dove sta e sotto quale quantità va riordinato |
| Note | Quello che serve ricordare |

### Costo, ricarico e prezzo di vendita

I tre valori sono collegati e si aggiornano a vicenda mentre scrivi:

| Cosa cambi | Cosa succede |
| --- | --- |
| Costo netto | Il ricarico resta, il prezzo di vendita si ricalcola |
| Ricarico | Il prezzo di vendita si ricalcola |
| Prezzo di vendita | Si ricalcola il ricarico che dà esattamente quel prezzo |

Si salvano il costo e il ricarico, non il prezzo: quando il costo cambia (a mano, da Excel o, dalla fase 3, dalle bolle) il prezzo di vendita segue con lo stesso ricarico. Il ricarico si tiene con 4 decimali, così un prezzo scritto a mano, per esempio 1.200,00 euro, resta tale al centesimo. Il pulsante **Predefinito** accanto al ricarico torna al ricarico delle Impostazioni. Un prezzo di vendita più basso del costo non si salva.

Il prezzo copiato su rapportini e uscite di magazzino è quello del momento in cui si registrano: se domani cambia, i lavori già registrati restano come sono.

### I codici dei fornitori

Lo stesso materiale si compra da più fornitori e ognuno lo chiama con il suo codice. L'articolo resta uno, con il codice interno dell'etichetta, e nella sezione **Codici fornitore** della scheda si aggiungono i codici di ogni fornitore, anche più di uno per fornitore. Con questi l'app riconosce l'articolo nelle bolle e nelle fatture.

- Per EDIF il codice comprende la marca, come nella fattura: per esempio HIS 1234567. Lo stesso numero può esistere per marche diverse.
- Spazi e maiuscole non contano: "his 123 45" e "HIS12345" sono lo stesso codice.
- Per ogni fornitore un codice porta a un solo articolo. Se lo aggiungi a un secondo articolo, l'app dice a quale è già assegnato.
- I codici si aggiungono anche con l'import (colonne "Codici EDIF", "Codici AEF"…) e si imparano abbinando le righe di bolle e fatture: vedi sotto.
- Accanto a ogni codice la tabella mostra la **descrizione del fornitore** (come lo chiama nell'ultimo documento caricato), la **data dell'ultimo acquisto** e l'**ultimo costo** pagato a quel fornitore, già nell'unità dell'articolo. Si aggiornano da soli caricando bolle e fatture con quel codice; per i codici imparati prima della versione 0.18.0 compaiono dal primo carico successivo.

**Confezioni.** Se un fornitore vende a confezioni quello che in magazzino si conta a pezzi (per esempio EDIF "KIT 10 DADI" in sf, con 10 dadi in una), premi **Confezione** accanto al suo codice e scrivi l'unità del fornitore (sf) e quante unità dell'articolo ci sono in una (10). Da quel momento, caricando bolle e fatture con quel codice, l'app converte da sola: 3 sf diventano 30 pz in giacenza e un costo di 2,50 € a sf diventa 0,25 € a pz. La conversione vale quando il documento è nell'unità del fornitore o non scrive l'unità; se il documento è già nell'unità dell'articolo non cambia niente. Con **Togli la confezione** il codice torna normale. La confezione si può scrivere anche in Da abbinare, quando si abbina la prima volta.

### I codici produttore

Il codice produttore è il codice con cui la casa produttrice chiama l'articolo, con la sua marca: per esempio GEWISS GW44206. È uguale da qualsiasi fornitore, quindi serve a riconoscere l'articolo anche nella prima bolla o fattura di un fornitore da cui non l'hai mai comprato. Nella scheda, sezione **Codici produttore**, si aggiungono marca e codice (la marca si sceglie tra quelle già usate, per scriverla sempre allo stesso modo) e si tolgono con **Togli**.

- Una marca con un codice porta a un solo articolo. Spazi e maiuscole non contano; nella marca non conta nemmeno la punteggiatura (G.E.W. e GEW sono uguali). Lo stesso codice con due marche diverse (GEW e GEWISS) può stare sullo stesso articolo.
- I fornitori che scrivono la sigla della marca all'inizio dei loro codici, come EDIF ("GEW GW44206"), hanno nella loro scheda la casella **I suoi codici cominciano con la sigla della marca**: ogni loro codice imparato diventa da solo anche un codice produttore, con la sigla come marca. I codici EDIF già presenti sono stati ricopiati l'11 dicembre (169). Se attivi la casella per un altro fornitore, vale per i codici imparati da quel momento.
- Caricando bolle e fatture (foglio Carichi, bolla da foto, fattura XML), una riga che non si riconosce dal codice del fornitore si riconosce dal codice produttore solo se il codice della riga è un codice produttore noto **e** la marca compare nella riga (anche come sigla: GEW per GEWISS), e solo se porta a un articolo solo. La riga ha l'avviso "Riconosciuto da marca e codice produttore: controlla che sia l'articolo giusto" e, caricando, l'app impara anche il codice di quel fornitore. Nella bolla da foto la riga è evidenziata.
- Se manca la marca, o il codice è solo nella descrizione, la riga va in **Da abbinare** con l'articolo proposto (vedi sotto): un codice nella descrizione può essere quello di un altro articolo, per esempio "PLENUM PER DAIKIN FBA50A9" cita il codice dell'unità interna.

### Unire due articoli doppi

Lo stesso materiale può finire in magazzino due volte, per esempio una volta da Levante e una da una bolla, o con due descrizioni diverse. In fondo alla scheda di uno dei due c'è **Unisci a un altro articolo**: **Cerca il doppione** mostra gli articoli più simili (con le parole in comune) e una ricerca per codice, descrizione, marca o codice fornitore. Scelto l'altro, una tabella mette a confronto i due articoli; si sceglie **Quale tenere**, si preme **Unisci gli articoli** e si conferma.

- Resta l'articolo scelto, con il suo codice, la descrizione e il ricarico. Il costo è il più recente dei due; marca, fornitore abituale, ubicazione e scorta minima si prendono dall'altro se mancano; le note si uniscono, con una riga che ricorda l'unione.
- Passano all'articolo che resta giacenza e movimenti (inventari, uscite e rientri), righe delle bolle, righe dei rapportini ed extra, codici dei fornitori e codici produttore e righe già abbinate in Da abbinare. L'altro articolo sparisce.
- Le etichette dell'articolo che sparisce valgono ancora: il terminale le legge come l'articolo che resta. Nella scheda, **Etichette di articoli uniti** elenca questi codici; quando le etichette sugli scaffali sono state sostituite, **Togli** li leva e il codice torna libero.
- Non si uniscono un materiale e una lavorazione, né due articoli con unità di misura diverse (per esempio pz e m), perché le giacenze non si possono sommare: se sono davvero lo stesso articolo, prima si corregge l'unità e la quantità di uno dei due.
- L'unione non si può annullare. Un export fatto prima dell'unione, se reimportato, segnala come errore le righe con il codice dell'articolo sparito.

### Giacenza e inventario

Per i materiali, sotto la scheda ci sono la giacenza, la scorta minima, il valore al costo e lo storico dei movimenti.

- La giacenza non si scrive a mano: si calcola da inventari, uscite e rientri del terminale, carichi da bolla (anche quelle consegnate in cantiere) e materiale preso da una bolla e scritto sul rapportino. Nello storico dei movimenti la **Data** è il giorno in cui il movimento è stato registrato nell'app: per un carico da bolla è il giorno in cui la bolla è stata caricata, non la data scritta sulla bolla (quella si vede nella scheda della bolla). **Uscita da rapportino** apre il rapportino che l'ha registrata; nei carichi, il numero della bolla apre la sua scheda in **Bolle caricate** e, per le bolle consegnate in cantiere, la colonna **Lavoro** apre il lavoro.
- Per l'inventario si scrive la **Quantità contata** e si preme **Registra inventario**: l'app registra la differenza con la giacenza calcolata come movimento d'inventario, con la nota scritta.
- Per l'inventario di tutto il magazzino si usa l'export: vedi sotto.

### I controlli

| Controllo | Quando compare |
| --- | --- |
| Senza costo | Manca il costo netto, o è zero: senza costo non c'è prezzo di vendita |
| Senza prezzo di vendita | C'è il costo ma manca il ricarico, e il ricarico predefinito non è ancora deciso |
| Costo fermo da più di un anno | Il costo non cambia da oltre dodici mesi: da controllare |
| Sotto la scorta minima | La giacenza è sotto la scorta minima |
| Giacenza negativa | Sono uscite più quantità di quelle caricate: va corretta con l'inventario |
| Senza fornitore | Un materiale senza fornitore abituale |

I controlli segnalano e non bloccano niente.

## Export e import in Excel

**Esporta** scarica in Excel gli articoli che vedi nell'elenco, con i filtri applicati, e a fine scaricamento lo conferma con un messaggio. Il file ha due fogli: **Articoli**, con una colonna di codici per ogni fornitore ("Codici EDIF", "Codici AEF"…, più codici separati da " / "), e **Carichi**, vuoto, per caricare bolle e fatture (vedi Bolle e fatture da file, più sotto). Il foglio Articoli si modifica in Excel e si reimporta con **Importa**:

1. **File**: un .xlsx o un CSV con una riga di intestazioni. L'esportazione degli articoli di Levante va prima aperta in Excel e salvata come .xlsx.
2. **Colonne**: le colonne riconosciute sono già abbinate; controlla e cambia se serve. Serve almeno il codice.
3. **Anteprima**: per ogni riga cosa cambia. Niente viene scritto finché non premi **Importa**.
4. **Fatto**: quanti articoli nuovi, aggiornati e inventari registrati, e le righe non importate con il motivo.

Regole dell'import:

- Fa fede il codice. Un codice nuovo crea un articolo (serve anche la descrizione), un codice presente aggiorna quell'articolo.
- Le celle vuote non cancellano i dati già presenti.
- Per aggiornare i prezzi basta cambiare il **Costo netto**: il prezzo di vendita segue con lo stesso ricarico. Se cambi il **Ricarico %** vale quello; se cambi solo il **Prezzo di vendita**, l'import ricava il ricarico che lo dà.
- Nella colonna **Giacenza contata** si scrivono le quantità dell'inventario: per ogni riga l'import registra la differenza con la giacenza. La colonna **Giacenza** è solo da leggere e non si importa.
- Un fornitore scritto nel file che non c'è ancora viene creato.
- Nelle colonne dei codici fornitore i codici nuovi si aggiungono e una cella vuota non toglie niente (un codice si toglie dalla scheda). Un codice che oggi è di un altro articolo passa a questo ed è segnalato come cambiamento importante.
- Listini e sconti di altri programmi non si importano: conta il costo netto.

Nell'anteprima i **Cambiamenti importanti** sono quelli da guardare prima di confermare: descrizione, tipo, unità di misura o stato cambiati, costo o prezzo di vendita che variano più del 20%. Il filtro con lo stesso nome li mostra tutti insieme; ogni riga si può escludere togliendo la spunta.

## Carica bolle e fatture

Il pulsante **Carica bolle e fatture**, in alto nel magazzino, apre una pagina dove si sceglie prima il documento e poi come arriva:

- **Bolla, da foto o PDF** (con l'IA): porta a **Bolle da foto**, dove la bolla la legge Claude e tu controlli prima di caricare;
- **Bolla, da file Excel** (senza IA): porta al foglio **Carichi**, con Bolle già scelto;
- **Fattura, file XML della fattura elettronica** (senza IA): porta a **Fattura elettronica**, dove l'app legge da sola il file del fornitore (vedi sotto);
- **Fattura, da file Excel** (senza IA): porta al foglio **Carichi**, con Fattura già scelto;
- **Fattura, da foto o PDF**: non serve, perché il file XML ha già i prezzi esatti.

L'etichetta **Con l'IA** vuol dire che i dati li legge Claude: ogni lettura ha un piccolo costo, che si vede nella scheda, e i dati vanno sempre controllati sulla foto prima di caricare. **Senza IA** vuol dire che l'app usa i dati del file così come sono scritti. La stessa etichetta compare anche nella pagina dei rapportini da foto.

## Bolle da foto

La bolla si fotografa e la legge Claude: non serve compilare niente a mano. Come per i rapportini si lavora in due momenti.

**1. Caricare la bolla (anche dal telefono).** In **Bolle da foto**, sotto **Nuova bolla da foto**:

- con **Scatta una foto** si fotografa ogni pagina della bolla, una foto per pagina; se la bolla è già in PDF o in foto (per esempio arrivata per mail o scansionata) si usa **Scegli foto o PDF**;
- si controlla l'ordine delle pagine (Prima, Dopo, Togli);
- si preme **Carica**. Le foto vengono ridotte e salvate, e Claude legge la bolla da solo, anche se si chiude l'app. Si può caricare subito la bolla successiva.

Si carica una bolla alla volta, con al massimo 8 pagine.

**2. Verificare e caricare (meglio dal computer).** Sotto, in **Bolle da verificare**, ci sono le bolle caricate, dalla prima, con lo stato della lettura (In lettura, Pronto da verificare, Lettura non riuscita, Lettura interrotta), fornitore, numero e data letti e i punti da controllare. L'elenco si aggiorna da solo mentre Claude legge. Aprendo una bolla, a sinistra c'è la foto (Ingrandisci, o apri a tutto schermo) e a destra quello che Claude ha letto:

- **Fornitore**: scelto dall'elenco dei fornitori, dal nome o dalla partita IVA scritti sulla bolla. La partita IVA di Idroservice (02891490423), che sulle bolle compare come destinatario, non conta mai come quella del fornitore. Se Claude non lo riconosce, sotto c'è il nome letto sulla bolla: se il fornitore non è nell'elenco va aggiunto da **Fornitori** e poi si ricarica la pagina.
- **Numero** e **Data** del DDT. Sotto la data c'è come è scritta sulla bolla.
- **Consegnata in**: **Magazzino** o il cantiere dove è arrivata la merce. Ogni bolla carica il magazzino: il cantiere è un'indicazione, che serve a proporre la bolla sui rapportini di quel lavoro e a ricordarla nella sua scheda. Il materiale va al lavoro solo quando il rapportino dice di averlo usato ("vedi bolla", vedi [Rapportini](07-rapportini.md#materiale-arrivato-con-una-bolla)). Claude elenca le scritte della bolla che possono indicare un cantiere o un intervento: luogo di consegna, riferimento d'ordine con un nome, note stampate o a penna (per esempio "x Rossi", "cantiere via Zara Osimo", "2026/007"). Le trovi sotto il campo, in **Sulla bolla, per il cantiere**, con i **lavori che somigliano** (cliente, titolo, via e comune, prima quelli aperti): tocca quello giusto per sceglierlo. Se una scritta nomina senza dubbi un lavoro aperto (il numero 2026/007 o il titolo), il cantiere è già scelto; se ci sono scritte ma nessun lavoro sicuro, resta da scegliere; senza scritte è il magazzino. Se il lavoro non c'è ancora, crealo in un'altra scheda e premi **Aggiorna i lavori**: le correzioni fatte sulla bolla restano. Le scritte si vedono anche nell'elenco delle bolle da verificare, sotto il fornitore.
- **Righe**: codice del fornitore, descrizione, quantità e unità, tutte correggibili, con **Togli** e **Aggiungi una riga**. Sotto ogni descrizione l'app dice cosa succederà: **Si carica** sull'articolo riconosciuto dal codice del fornitore (se il codice ha una confezione, anche la quantità convertita, per esempio "Si carica come 30 pz"), **Da abbinare** se il codice non è ancora noto, **Non si carica** per resi e quantità zero.

Le righe evidenziate sono da controllare sulla foto: Claude ha un dubbio, la quantità stampata è stata corretta a penna (si carica quella corretta e sotto si vede quella stampata) oppure l'unità della bolla è diversa da quella dell'articolo (vedi sotto, Unità di misura). In cima ci sono i dubbi sul resto della bolla e le righe che Claude non ha trascritto perché non sono merce (trasporto, imballo, RAEE, CONAI e simili). I prezzi della bolla non si leggono: i costi li aggiorna la fattura.

Con **Carica la bolla** la bolla si registra come quelle caricate da file: le righe riconosciute entrano in giacenza, le altre vanno in **Da abbinare**, dove si sceglie l'articolo una volta e la volta dopo l'app lo riconosce da sola. Ogni bolla (fornitore, numero, data) si carica una volta sola: se c'è già, l'app lo dice e si può togliere dalle bolle da verificare.

Altre cose utili:

- **Rileggi le foto** fa rileggere la bolla, anche con un altro modello (Haiku 5.5 il più economico, Sonnet 5.5 quello di partenza, Opus 5.5 il più preciso; il modello di partenza si sceglie nelle **Impostazioni**, lo stesso dei rapportini). Se la lettura non è riuscita o si è interrotta, il pulsante diventa **Riprova la lettura**.
- Se la bolla è stata corretta e arriva una lettura nuova, la bolla resta com'è finché non premi **Mostra i dati letti**. **Riparti dalla lettura** toglie le correzioni fatte.
- **Scarta** elimina la bolla con le sue foto, senza caricare niente: serve per una foto sbagliata o una bolla caricata due volte.
- Se la foto non si legge si rifà la foto, oppure si scrivono le righe a mano guardando la carta.
- Una bolla già caricata, riaperta da qui, ha il collegamento alla sua scheda in **Bolle caricate**.

## Bolle caricate

**Bolle caricate** è lo storico delle bolle entrate in magazzino, sia dalle foto sia dal foglio Carichi, dall'ultima caricata. Per ogni bolla si vedono numero e data scritti sulla bolla, fornitore, dove è stata consegnata (magazzino o il lavoro, che si apre con un clic), quante righe ha e quando è stata caricata. **Cerca** trova per numero, fornitore o lavoro (per esempio 2026/014).

La scheda della bolla è solo da leggere: fornitore, numero e data, dove è stata consegnata, quando e come è stata caricata, le note e le righe con l'articolo (che si apre con un clic), la descrizione scritta sulla bolla, la quantità e il costo. Le righe che l'app non ha ancora riconosciuto sono segnate **Da abbinare**: non sono ancora entrate in giacenza. Se la bolla viene dalle foto, le foto sono a sinistra e **Rivedi la lettura delle foto** apre la lettura di Claude. Per le bolle consegnate in cantiere c'è anche l'elenco dei rapportini che usano il materiale della bolla.

Per correggere una bolla già caricata non si modifica la scheda: si correggono le righe in **Da abbinare** o la giacenza con l'inventario.

## Fattura elettronica (XML)

La fattura del fornitore si carica dal suo file XML, quello della fattura elettronica: l'app lo legge da sola, senza IA e senza compilare il foglio Carichi. Come ogni fattura **aggiorna solo il costo degli articoli**: le quantità le carica la bolla.

**Il file.** Va bene il file `.xml`, quello firmato `.xml.p7m` e un archivio `.zip` con più fatture; si possono scegliere anche più file insieme, per esempio le fatture di un mese. Il file dei metadati (quello con `_MT_` nel nome) e il PDF non servono: se li scegli l'app lo dice e carica gli altri. Una fattura emessa da Idroservice viene rifiutata, perché qui si caricano solo quelle dei fornitori.

**L'anteprima** ha quattro parti:

- **Fatture**: fornitore, numero, data, imponibile, righe e bolle di ogni fattura, con l'esito. Il fornitore si riconosce dalla **partita IVA**. Se nessun fornitore dell'elenco ce l'ha, l'app lo cerca per nome: se lo trova, caricando la fattura salva la partita IVA nella sua scheda, così la volta dopo lo riconosce da quella. Se non lo trova, nella riga ci sono **Aggiungi ai fornitori** (con il nome e la partita IVA della fattura) e **Oppure è questo fornitore**, per collegarlo a uno dell'elenco che non ha ancora la partita IVA. Se nell'elenco c'è un nome simile (per esempio "Pesaresi" per "PESARESI RENATO S.R.L.") l'app lo propone già scelto: se è lui premi **Collega**, e la partita IVA si salva nella sua scheda. Finché il fornitore manca, quella fattura non si carica. Per non caricare una o più fatture spuntale (la casella in alto le sceglie tutte) e premi **Togli dal carico**: l'anteprima si rifà con le altre; per riaverle si scelgono di nuovo i file. Le **note di credito** e gli altri documenti che non sono fatture di merce (acconti, parcelle) si mostrano ma non cambiano i costi; una fattura scelta due volte si carica una volta sola.
- **Bolle della fattura**: i DDT citati nella fattura, con il riferimento d'ordine (spesso il cantiere), le righe di materiale di ognuno e se la bolla è già caricata nell'app, in magazzino o su quale lavoro. Il numero si confronta senza badare agli zeri e ai prefissi: "BL/BAN/0000590" è la bolla 590 dello stesso giorno, "5.092 MAG.001" di EDIF è la bolla 5092. Una bolla **Non trovata** vuol dire che quella merce non è entrata in magazzino: va caricata da **Bolle da foto**, perché la fattura non carica le quantità. Se il numero coincide ma la data no, l'app lo segnala.
- **Costi**: gli articoli il cui costo cambia, prima e dopo, con la variazione.
- **Righe**: ogni riga di materiale con l'esito, spiegato nella legenda sopra la tabella: **Aggiorna il costo** (articolo riconosciuto, il suo costo diventa quello della riga), **Riconosciuta** (articolo riconosciuto ma il costo non cambia: è già quello, in magazzino ce n'è uno più recente o lo dà un'altra riga dello stesso articolo), **Da abbinare**, **Saltata**. In fondo, **Righe saltate perché non sono materiale** elenca righe di testo (come "DDT N. 4711 DEL 02/11/2026"), spese (trasporto, incasso, imballo, RAEE, CONAI, bolli), sconti e righe escluse dall'IVA, come la merce in omaggio.

Regole:

- Alcuni fornitori (per esempio Imeter) scrivono nella fattura il **codice articolo di Idroservice**: se quell'articolo è in magazzino la riga si riconosce subito, senza abbinarla. Se il codice non c'è (articoli di Levante non ancora nel gestionale) la riga va in Da abbinare con quel codice.
- Altrimenti l'articolo si trova dal **codice del fornitore**. L'app cerca prima i codici che conosce già (anche quelli imparati dalle bolle), poi il codice articolo scritto nella fattura, poi marca e codice all'inizio della descrizione: EDIF li scrive in colonne fisse, 6 caratteri di marca e 16 di codice ("VLS   VS0650183       TH/CURVA..." diventa VLS VS0650183, come sulle bolle). Per le righe da abbinare l'anteprima mostra da dove ha preso il codice e la descrizione com'è nella fattura.
- Il costo è il prezzo unitario netto della riga, IVA esclusa; se la riga ha uno sconto, il prezzo totale diviso la quantità. Uno sconto su tutta la fattura o in righe a parte non entra nei costi: l'app lo segnala. Una riga di materiale segnata come sconto ma con il prezzo pieno (lo fa Cardinale) resta una riga normale.
- La data di ogni riga è quella della sua bolla, o della fattura se la bolla non c'è. Se la fattura indica la bolla solo sulla prima riga del gruppo, come fa EDIF, le righe dopo sono della stessa bolla. Per ogni articolo vale il documento più recente e, nello stesso documento, il prezzo più alto; un costo più recente già in magazzino non cambia. Righe a costo zero (omaggi) e negative (resi) si saltano.
- Le righe con errori si saltano e le altre si caricano. Una fattura caricata di nuovo non ripete le righe in Da abbinare; l'anteprima lo dice ("Già caricata in passato").
- Caratteri come ½, ¼ e ° che alcuni fornitori scrivono male (per esempio "1«" o "87ø") si correggono.

**Carica** aggiorna i costi e manda le righe non riconosciute in **Da abbinare**, tutto insieme: se qualcosa va storto non resta scritto niente. Le prime volte quasi tutte le righe saranno da abbinare: abbinate una volta, la fattura dopo le riconosce da sola, e le riconoscono anche le bolle dello stesso fornitore.

## Bolle e fatture da file

La regola è semplice: **la bolla carica le quantità, la fattura aggiorna i costi**, e l'una non tocca mai il lavoro dell'altra. La bolla arriva per prima con la merce; la fattura arriva dopo e serve solo a tenere aggiornati i costi d'acquisto, e quindi i prezzi di vendita.

**Carica bolle e fatture**, scegliendo **Da file Excel** sotto Bolla o sotto Fattura, carica il foglio **Carichi** del file che scarichi con **Esporta**, compilato a mano o preparato con l'IA fuori dall'app. L'app non usa l'IA: legge il foglio così com'è. Prima di scegliere il file si dice cosa contiene (è già scelto da come ci sei arrivato, ma si può cambiare):

- **Bolle**: ogni riga è una riga di bolla. Si caricano le quantità in magazzino, anche quelle consegnate in cantiere. Il costo degli articoli non cambia.
- **Fattura**: ogni riga è una riga di fattura. Si aggiorna solo il costo degli articoli; le quantità non cambiano.

| Colonna | Bolle | Fattura |
| --- | --- | --- |
| Fornitore | Obbligatorio, come nell'elenco dei fornitori | Obbligatorio |
| Documento | Facoltativo: finisce nelle note della bolla | Obbligatorio: il numero della fattura, per esempio "EDIF 956010" |
| Bolla n. | Obbligatorio: il numero del DDT | Non serve |
| Data bolla | Obbligatoria: la data del DDT | Obbligatoria: la data del DDT o della fattura. Decide quale costo è il più recente |
| Cantiere | Facoltativo: il numero del lavoro (2026/007) o il nome del cantiere, se la merce è stata consegnata lì | Non serve |
| Codice articolo | Il codice interno, quando si sa | Come per le bolle |
| Codice fornitore | Il codice del fornitore, per EDIF con la marca | Come per le bolle |
| Descrizione e Unità di misura | Servono per abbinare le righe non riconosciute | Come per le bolle |
| Quantità | Obbligatoria. Negativa è un reso: la riga si salta | Facoltativa, solo informativa |
| Costo unitario | Facoltativo: di solito la bolla non ce l'ha. Resta sulla riga e non cambia il costo dell'articolo | Obbligatorio: il prezzo netto della riga, IVA esclusa |

Regole:

- L'articolo si trova dal **Codice articolo**, altrimenti dal **Codice fornitore**, altrimenti da marca e codice produttore (vedi [I codici produttore](#i-codici-produttore)). Se l'app non lo riconosce **non crea niente**: la riga va in **Da abbinare** (vedi sotto).
- Un codice fornitore scritto accanto a un codice articolo si aggiunge ai codici di quell'articolo.
- Ogni bolla (fornitore, numero, data) si carica una volta sola: se c'è già, la si salta.
- Nell'anteprima si sceglie, in **Consegnata in**, dove è arrivata ogni bolla: **Magazzino** o un lavoro. Tutte caricano il magazzino; il cantiere è un'indicazione per i rapportini (vedi sopra). L'app lo propone dalla colonna Cantiere; se non riconosce il cantiere chiede di sceglierlo.
- Costi (solo fattura): per ogni articolo vale il documento più recente e, nello stesso documento, il prezzo più alto. Se in magazzino c'è un costo con una data più recente, non cambia. Le righe a costo zero (omaggi) e quelle negative (resi, note di credito) si saltano.
- **Unità di misura**: prima di confrontarle l'app traduce le sigle dei fornitori (NR, N e NUM diventano pz; MT e ML diventano m; CF diventa conf), quindi NR al posto di pz va bene così. Una riga riconosciuta si carica sempre nell'unità dell'articolo. Se il codice del fornitore ha una **confezione** (vedi I codici dei fornitori), l'app converte da sola quantità e costo e sotto la riga scrive com'era sul documento, per esempio "Convertita: sul documento 3 sf a 2,50 € (1 sf = 10 pz)". Se invece l'unità è diversa e il codice non ha una confezione (per esempio 2 CF su un articolo in pz, con scatole da 10) l'app la segnala con "Unità diversa" e la quantità va corretta a mano (20) cambiando l'unità in pz, altrimenti entrerebbero 2 pezzi invece di 20; per la fattura l'avviso chiede di controllare che il costo sia per l'unità dell'articolo. Se il fornitore lo vende sempre così, conviene scrivere la confezione sul suo codice: dalla volta dopo la conversione è automatica.
- Finché ci sono righe con errori non si carica niente. Il carico si registra tutto insieme: se qualcosa va storto non resta scritto niente, così nessuna bolla resta a metà.

### Da abbinare

Qui finiscono le righe che l'app non ha riconosciuto. Righe uguali (stesso fornitore e stesso codice) stanno insieme e si abbinano in una volta. Con **Abbina** si apre la riga e si sceglie:

- **È questo**, accanto a uno degli articoli proposti o a uno trovato con la ricerca. L'app propone gli articoli che hanno lo stesso codice presso un altro fornitore, lo stesso codice produttore (più in alto se nella riga c'è anche la marca; se è solo nella descrizione va controllato), la stessa descrizione, il codice del fornitore scritto nella descrizione (va controllato: a volte sbaglia) o una descrizione simile. Le descrizioni simili partono dalla più vicina: contano le parole in comune, e di più misure e codici (32X3, 3/4, 41.10.20) e le parole rare; un'abbreviazione vale come la parola intera (RACC come RACCORDO). Accanto a ogni proposta ci sono le parole in comune. Si confrontano descrizione, marca e codici fornitore degli articoli. Anche i risultati della ricerca partono dai più simili alla riga. Nessuna proposta si abbina da sola.
- **Crea articolo nuovo**, se l'articolo non c'è: crea l'articolo con il codice automatico e il fornitore della riga, e gli collega il codice del fornitore, così la prossima volta la riga si riconosce da sola. Conviene una descrizione generica, che vada bene anche per lo stesso materiale di altre marche, per esempio "Interruttore bipolare 16A". Poi si apre la scheda e si stampa l'etichetta.

**Unità diverse.** Se la riga è in un'unità diversa da quella dell'articolo scelto (la riga in sf, l'articolo in pz), dopo **È questo** l'app chiede quanti pz ci sono in 1 sf e mostra l'effetto su quantità e costo della riga. **Abbina con la conversione** converte le righe nell'unità del fornitore e scrive la confezione sul codice, così la volta dopo la conversione è automatica; **Abbina senza conversione** abbina così com'è (per esempio se la quantità è già in pezzi). Lo stesso vale creando un articolo nuovo: se scegli un'unità diversa da quella della riga compare il campo "1 sf = quanti pz?", che si può lasciare vuoto.
- **Non è materiale: scarta**, per righe come trasporto e imballo: non entrano in magazzino e non cambiano costi.

Quando la riga ha una proposta forte (stesso codice presso un altro fornitore, codice produttore, stessa descrizione o codice scritto nella descrizione), la proposta compare già nell'elenco, sotto la descrizione: va controllata prima di creare un articolo, per non fare doppioni.

**Più righe insieme (in blocco).** Con le caselle a sinistra si scelgono più righe; la casella nell'intestazione sceglie tutte quelle **senza** una proposta forte, che sono quasi sempre articoli davvero nuovi. Compare una barra con due azioni, e ognuna chiede conferma prima di fare qualcosa:

- **Crea N articoli nuovi**: un articolo per riga, con codice automatico, descrizione e unità di misura scritte dal fornitore. Le descrizioni si correggono dopo dalla scheda. Alla fine il messaggio offre **Stampa le etichette** degli articoli appena creati.
- **Non sono materiale: scarta**: per trasporto, imballo e simili.

Se qualcosa va storto non viene creato niente.

Abbinando, l'app ricorda il codice del fornitore, così la volta dopo la riga si riconosce da sola. Le righe di bolla entrano in quel momento in giacenza; quelle di fattura aggiornano il costo con la stessa regola di sopra.

Le prime settimane quasi tutte le righe saranno da abbinare. Per far imparare i codici più in fretta si possono caricare da **Fattura elettronica** i file XML delle fatture degli ultimi mesi dei fornitori principali, anche tutti insieme in un archivio .zip, e abbinarne le righe: non toccano le quantità.

### Con l'IA fuori dall'app

Le bolle si caricano più comodamente da **Bolle da foto** e le fatture da **Fattura elettronica** (vedi sopra). Queste istruzioni restano per quando si preferisce far compilare il foglio a una chat di Claude, per esempio per una fattura di cui c'è solo il PDF.

**Bolla.** Si dà all'IA la foto o il PDF della bolla e il file esportato, e le si chiede di compilare il foglio Carichi:

- una riga del foglio per ogni riga della bolla, senza sommare le righe dello stesso articolo;
- Fornitore, Bolla n. e Data bolla dall'intestazione del DDT; Cantiere dal riferimento d'ordine o dall'indirizzo di consegna, se nomina un cantiere;
- saltare righe di trasporto, imballo e spese, e le righe da consegnare in seguito; per le consegne parziali scrivere solo la quantità consegnata;
- se una quantità è corretta a penna, scrivere quella corretta e segnalarlo;
- Codice fornitore e Descrizione come scritti sulla bolla, per EDIF con la marca, per esempio HIS 1234567;
- Codice articolo solo se è sicuro, cercando il codice fornitore nelle colonne "Codici …" del foglio Articoli; altrimenti vuoto.

**Fattura.** Se c'è il file XML conviene caricarlo da **Fattura elettronica**, senza IA. Altrimenti si dà all'IA la fattura (il file XML senza `_MT_` nel nome o, se manca, il PDF) e il file esportato:

- una riga del foglio per ogni riga della fattura;
- saltare spese di trasporto e d'incasso, RAEE e CONAI;
- Documento: il numero della fattura; Data bolla: la data del DDT della riga o, se manca, quella della fattura;
- Costo unitario: il prezzo unitario della riga, che è già netto;
- Codice fornitore: per EDIF la marca (i primi 6 caratteri della descrizione) e il codice (i 16 caratteri dopo), per esempio HIS 1234567;
- Codice articolo solo se è sicuro, come per le bolle.

Poi si carica il file con **Carica bolle e fatture**, **Da file Excel** sotto Bolla o sotto Fattura, e si controlla l'anteprima.

## Il terminale di magazzino (TC22)

Sul TC22 l'app si apre in Chrome con l'accesso **Magazzino** e mostra solo questa schermata. Dall'ufficio la stessa schermata si apre con il pulsante **Terminale** in alto nel magazzino, per provarla o per registrare un'uscita dal banco; **Torna al gestionale** riporta indietro.

Ogni operazione ha quattro passi, riassunti nella fascia azzurra in alto: toccando una voce (**Chi**, **Cosa**, **Lavoro**) la si cambia senza perdere gli articoli già letti.

1. **Chi sei?**: il tecnico tocca il suo nome. Ci sono le persone interne e attive di Ore e personale.
2. **Cosa fai?**: **Uscita** se prende materiale o attrezzature, **Rientro** se riporta materiale non usato o attrezzature.
3. **Per quale lavoro?**: i cantieri e gli interventi accettati o in corso, con il cliente; si cerca per cliente, via, comune, numero o per i nomi usati sui rapportini. Se il lavoro non c'è, **Non lo trovo: scrivo il nome** fa scrivere cliente, via o comune: l'uscita resta **da assegnare** e l'ufficio la collega al lavoro giusto. Chi prende o riporta solo attrezzature, senza materiale, tocca **Solo attrezzature, senza lavoro** in cima.
4. **Leggi**: si punta l'etichetta e si preme il tasto giallo. Ogni lettura aggiunge l'articolo, o ne aumenta di 1 la quantità se c'è già; il terminale vibra e dice cosa ha letto. La quantità si cambia con **−** e **+** o toccando il numero e scrivendola (metri e chili anche con i decimali, per esempio 25,5); **Togli** leva la riga. Le etichette delle attrezzature finiscono sotto, in **Attrezzature** (vedi [Le attrezzature dal terminale](#le-attrezzature-dal-terminale)). Se l'etichetta manca o non si legge: **Cerca per nome** (articoli e attrezzature) o **Scrivi il codice**. Alla fine **Registra l'uscita** (o il rientro): materiale e attrezzature si registrano insieme.

Cosa può succedere:

- **Codice non trovato**: l'etichetta non corrisponde a nessun articolo attivo. Si cerca l'articolo per nome; se non c'è, il pezzo si mette da parte per l'ufficio.
- Con **Solo attrezzature** il materiale non si registra: il terminale lo dice e, per prenderlo, si tocca **Lavoro** in alto e si sceglie il lavoro.
- Le **lavorazioni** non escono dal magazzino.
- Se il codice letto è il codice di un fornitore, l'app trova l'articolo dai codici dei fornitori; se porta a più articoli chiede quale.
- **Senza Wi-Fi** la registrazione non parte: le letture restano sullo schermo e si riprova. Anche se la prima volta il terminale non ha ricevuto la risposta, l'operazione non viene registrata due volte.
- Se Chrome si chiude o si ricarica a metà, l'operazione riparte da dove era rimasta (fino a 12 ore).
- Dopo la registrazione **Altra operazione** riparte con la stessa persona, **Ho finito** torna alla scelta del nome; dopo 45 secondi ci torna da solo.

Ogni uscita copia il prezzo di vendita dell'articolo in quel momento, come i rapportini; se l'articolo non ha un costo resta senza prezzo. Uscite e rientri cambiano subito la giacenza e si vedono nella scheda dell'articolo, in **Movimenti**, con il lavoro o la scritta **Da assegnare** e il nome scritto dal tecnico; toccando Uscita o Rientro si apre l'operazione. In ufficio si controllano tutte in [Uscite e rientri](#uscite-e-rientri-in-ufficio).

### Le attrezzature dal terminale

Le etichette delle attrezzature (ATT0001... o il codice scritto nella scheda) si leggono nella stessa operazione del materiale. Ogni attrezzatura entra una volta sola, senza quantità.

- **All'uscita** si apre il prestito: chi la prende, quando e per quale lavoro (o il nome scritto, o nessun lavoro). Per i gruppi il terminale mostra cosa contengono. Se l'attrezzatura risultava ancora fuori, perché qualcuno non ha registrato il rientro, il terminale lo dice e alla registrazione quel prestito si chiude da solo, con una nota nello storico. Se all'ultimo rientro mancava qualcosa, il terminale lo ricorda.
- **Al rientro** il prestito si chiude con chi la riporta, anche se l'aveva presa un altro. Per un **gruppo** compare l'elenco di cosa contiene: si tocca quello che manca (per i pezzi uguali, con **−** e **+**, quanti ne mancano) e si conferma, oppure **C'è tutto**. **Ricontrolla** riapre l'elenco prima di registrare. Un'attrezzatura che risulta già in magazzino non si aggiunge: non c'è niente da registrare.
- Cambiando tra uscita e rientro le attrezzature lette si tolgono e si rileggono, perché i controlli sono diversi.

L'ufficio vede tutto nella scheda dell'attrezzatura (vedi [Le attrezzature](#le-attrezzature)). Le attrezzature non hanno valore e non entrano nei conti del lavoro.

### Preparare il TC22

1. **Accesso Magazzino**: chi amministra Supabase crea l'utente in Authentication, Users, **Add user** (email e password, con **Auto Confirm User**), poi gli dà il ruolo magazzino come spiegato in [Database](../tecnica/02-database.md). La password non si scrive da nessuna parte se non nel gestore delle password.
2. Su Chrome del TC22 si apre l'indirizzo dell'app, si entra con l'accesso Magazzino e si aggiunge l'app alla schermata Home (menu di Chrome, **Aggiungi a schermata Home**).
3. **DataWedge** (l'app Zebra che comanda il lettore): nel profilo usato da Chrome, **Keystroke output** attivo; in **Basic Data Formatting** spuntare **Send ENTER key**. L'app legge il codice anche senza Invio, ma con l'Invio è più rapida. Il lettore deve leggere il Code 128, quello delle etichette Dymo.
4. Prova: stampare un'etichetta, leggerla e controllare che compaia l'articolo giusto.

## Uscite e rientri in ufficio

In **Magazzino**, **Uscite e rientri** ci sono le operazioni registrate dal terminale di magazzino TC22, dalla più recente: quando, chi, uscita o rientro, il lavoro (con il nome scritto dal tecnico, se c'era), quanti articoli e il loro valore al prezzo di vendita. Accanto al pulsante c'è quante operazioni sono **da assegnare**.

- **Da assegnare** mostra solo le operazioni con il nome del cantiere scritto dal tecnico perché sul terminale non ha trovato il lavoro; è la vista di partenza quando ce ne sono. **Tutte** le mostra tutte.
- **Cerca** trova chi, cliente, numero o titolo del lavoro, nome scritto e note; **Cosa** sceglie solo le uscite o solo i rientri; **Chi** una persona. Si vedono le 100 più recenti: **Mostra le precedenti** carica le altre.
- Il valore è quello delle righe con il prezzo; **senza prezzo** segnala le righe di articoli che all'uscita non avevano un costo d'acquisto.

### Assegnare a un lavoro

Si spuntano una o più operazioni da assegnare (di solito quelle con lo stesso nome) e sotto i filtri compare **Assegna a un lavoro** (le attrezzature uscite nella stessa operazione prendono lo stesso lavoro): l'app propone i lavori che somigliano ai nomi scritti dai tecnici, oppure si cerca per numero, titolo, cliente, via o comune. Si può scegliere anche un lavoro chiuso, fatturato o incassato (per esempio un rientro dopo la chiusura): l'app avvisa che quei materiali non sono nelle fatture già registrate. Con **Ricorda tra i nomi del lavoro**, già spuntato, il nome scritto dal tecnico si aggiunge ai nomi del lavoro, così la volta dopo il terminale lo trova cercando quel nome. Il nome scritto resta comunque nell'operazione, come promemoria.

### Correggere o eliminare un'operazione

Toccando una riga si apre l'operazione. In cima si cambiano **Cosa** (uscita o rientro, se il tecnico ha sbagliato), **Chi**, il **Lavoro** (o **Nessun lavoro**, con il nome da assegnare) e le **Note**; sotto ci sono gli articoli con quantità e prezzo, che si correggono, e **Togli** per levare una riga letta per sbaglio (**Rimetti** la riporta). **Salva le correzioni** salva tutto insieme; **Annulla le modifiche** torna a com'era.

- Le quantità cambiano la giacenza: togliere una riga o eliminare l'operazione rimette la giacenza come prima.
- Per i pezzi la quantità è un numero intero; metri, chili e litri ammettono i decimali. Una quantità o un prezzo sbagliati si segnano in rosso con il perché sotto il campo; premendo **Salva le correzioni** il riepilogo di cosa sistemare compare sopra il pulsante.
- Il prezzo è quello di vendita copiato all'uscita. Cambiarlo qui vale solo per quella riga, cioè per il valore del materiale in quel lavoro: costo e prezzo dell'articolo in magazzino non cambiano. Una riga è senza prezzo quando l'articolo, all'uscita, non aveva ancora un costo d'acquisto e quindi nemmeno un prezzo di vendita; se nel frattempo il costo è arrivato con la fattura, **Prendi i prezzi di oggi** scrive il prezzo attuale, altrimenti si scrive a mano.
- Un articolo dimenticato non si aggiunge qui: si registra un'altra operazione dal **Terminale**, anche dall'ufficio.
- **Elimina l'operazione** toglie tutte le sue righe, dopo una conferma: non si può annullare. Le attrezzature lette nella stessa operazione non cambiano: si sistemano dalla loro scheda.
- Qui ci sono solo le righe di materiale: un'operazione di sole attrezzature non compare, si vede nella scheda dell'attrezzatura.

Nella scheda del lavoro la parte **Materiali dal magazzino** mostra cosa è uscito per quel lavoro: vedi [Cantieri e interventi](04-lavori.md#materiali-dal-magazzino). Uscite meno rientri entrano nei conti del lavoro e in **Da fatturare**, insieme ai materiali scritti sui rapportini; le operazioni da assegnare contano solo dopo l'assegnazione (vedi [Quali materiali contano](04-lavori.md#quali-materiali-contano)).

## Etichette

Le etichette si stampano con la Dymo LabelWriter 550 sul rotolo 99012 (89 x 36 mm): codice in grassetto, codice a barre (Code 128, quello che legge il TC22) e descrizione. **Stampa etichetta** è nella scheda dell'articolo e dell'attrezzatura; dall'elenco degli articoli **Stampa etichette** ne stampa una per ogni articolo scelto.

Si apre la stampa del browser. La prima volta, in Chrome:

1. **Destinazione**: la Dymo LabelWriter 550 (sul computer deve esserci il programma DYMO Connect, che installa la stampante).
2. **Altre impostazioni**: formato carta 99012 Large Address, margini Nessuno, scala Predefinita, senza intestazioni e piè di pagina.
3. Stampa. Chrome ricorda le scelte per le volte dopo.

Prima di etichettare il magazzino conviene stamparne una di prova e controllare che il lettore la legga.

## Le attrezzature

Sono gli attrezzi che si prendono in magazzino e si riportano: pressatrici, avvitatori, cassette di attrezzi. Non hanno costo e non vanno in fattura: servono a sapere chi le ha prese, quando e per quale lavoro.

- **Attrezzo singolo**: un attrezzo con il suo codice, per esempio una pressatrice, con il numero di serie se c'è.
- **Gruppo di attrezzi**: più attrezzi che escono sempre insieme con un solo codice. Invece di leggere dieci etichette se ne legge una. Nella scheda si scrive cosa contiene, un attrezzo per riga; per più pezzi uguali si mette la quantità con una x davanti, per esempio "2 x chiave a pappagallo". Al rientro serve a controllare che torni tutto.
- **Codice**: se lo lasci vuoto lo assegna l'app (ATT0001, ATT0002...). È quello da stampare sull'etichetta.

L'elenco dice per ognuna se è **In magazzino** o **Fuori**, con chi l'ha presa, per quale lavoro (o il nome scritto sul terminale) e da quando. Un gruppo rientrato con dei pezzi mancanti ha sotto **Rientrata incompleta** con cosa manca. Il filtro **Dove si trova** mostra solo quelle fuori o solo quelle rientrate incomplete.

Nella scheda, **Uscite e rientri** ha lo storico: uscita, chi e per quale lavoro, rientro con chi l'ha riportata e cosa mancava. Di solito uscite e rientri arrivano dal terminale (vedi [Le attrezzature dal terminale](#le-attrezzature-dal-terminale)); l'ufficio può registrarli anche a mano: l'uscita con chi la prende, il lavoro e una nota, il rientro con chi la riporta e, per i gruppi, cosa manca (vuoto se c'è tutto). Un'attrezzatura fuori non può uscire una seconda volta prima del rientro.

Se all'ultimo rientro mancava qualcosa, in cima allo storico c'è l'avviso con cosa mancava: quando i pezzi sono stati ritrovati o sistemati, **Ritrovato tutto** toglie l'avviso, e nello storico resta quello che mancava con la data in cui è stato ritrovato. Se un pezzo è perso per sempre, conviene anche toglierlo da **Cosa contiene il gruppo**. Le attrezzature non si eliminano: si disattivano e lo storico resta.

## I fornitori

L'elenco mostra i fornitori con quanti articoli li hanno come fornitore abituale; il numero porta agli articoli. La scheda ha nome, partita IVA, telefono, email, note e la casella **I suoi codici cominciano con la sigla della marca** (attiva per EDIF: vedi [I codici produttore](#i-codici-produttore)). Due fornitori con lo stesso nome non si possono creare: maiuscole, punti e forma societaria non contano, quindi "Cambielli" e "CAMBIELLI S.p.A." sono lo stesso. I fornitori non si eliminano: si disattivano, e articoli e bolle restano collegati.

**Unire due fornitori.** Se lo stesso fornitore è stato creato due volte (per esempio "Pesaresi" e "PESARESI RENATO S.R.L."), in fondo alla scheda di uno dei due c'è **Unisci a un altro fornitore**: scegli l'altro, scegli quale nome tenere, premi **Unisci i fornitori** e conferma. Resta un solo fornitore, con il nome scelto: articoli, codici fornitore, bolle e righe in Da abbinare passano a lui; partita IVA, telefono, email e note si tengono se ci sono in uno dei due (le note di tutti e due). Se lo stesso codice fornitore porta a due articoli diversi, vale quello del fornitore di cui hai tenuto il nome. L'app non unisce due fornitori con partite IVA diverse, né due che hanno la stessa bolla (stesso numero e stessa data): sono quasi sempre fornitori diversi o una bolla caricata due volte. L'unione non si può annullare.

## Cosa arriva dopo

- Fase 3: Unione degli articoli doppi, confezioni sul codice del fornitore e codici produttore sono arrivati con la versione 0.19.0; restano i ritocchi dopo le prove.

# Magazzino

La schermata **Magazzino** ha tre parti, che si scelgono con i pulsanti sotto il titolo: **Articoli**, **Attrezzature** e **Fornitori**. Gli articoli sono materiali e lavorazioni che si fatturano; le attrezzature sono gli attrezzi che si prestano ai tecnici e tornano indietro, senza costo e mai in fattura; i fornitori sono quelli da cui si compra.

Uscite e rientri dal terminale Zebra TC22 e la lettura diretta della fattura elettronica arrivano nella fase 3. Già adesso si possono preparare articoli, prezzi, inventario, codici dei fornitori, attrezzature e fornitori, caricare bolle e fatture da un file Excel e stampare le etichette.

## Il codice

Ogni articolo e ogni attrezzatura ha un codice: quello stampato sull'etichetta interna e nel codice a barre che il TC22 leggerà. Per gli articoli che arrivano da Levante è il codice in grassetto dell'etichetta, per esempio 12591109.

- Il codice è unico: lo stesso codice non può stare su due articoli, e nemmeno su un articolo e un'attrezzatura, altrimenti il terminale non saprebbe cosa ha letto. Maiuscole e minuscole non contano.
- Un articolo nuovo senza codice prende il numero di 8 cifre che segue quelli di Levante, dal 12973698 in poi; i numeri già usati si saltano. Finché si creano articoli anche in Levante i due programmi possono dare lo stesso numero a cose diverse: l'app non accetta due codici uguali, ma conviene creare gli articoli in un posto solo.
- Negli import fa fede il codice: se in un file un articolo ha un nome diverso ma lo stesso codice, è lo stesso articolo e l'anteprima segnala il cambio di nome.

## Gli articoli

### L'elenco

- **Cerca**: per codice, descrizione, marca, fornitore, ubicazione, note e codici dei fornitori (con o senza spazi). Più parole restringono la ricerca.
- **Tipo**: solo i materiali o solo le lavorazioni.
- **Fornitore**: gli articoli di un fornitore abituale, oppure quelli senza fornitore.
- **Controlli**: gli articoli con qualcosa da guardare (vedi sotto).
- **Mostra non attivi**: fa vedere anche gli articoli disattivati.

Un clic sull'intestazione di una colonna ordina l'elenco, un secondo clic inverte l'ordine. Accanto alla descrizione compare **Lavorazione** in blu per le lavorazioni e **Da controllare** in arancione se un controllo segnala qualcosa: passando sopra con il mouse si legge cosa.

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
- I codici si aggiungono anche con l'import (colonne "Codici EDIF", "Codici AEF"…) e si imparano da soli caricando le bolle: vedi sotto.

### Giacenza e inventario

Per i materiali, sotto la scheda ci sono la giacenza, la scorta minima, il valore al costo e lo storico dei movimenti.

- La giacenza non si scrive a mano: si calcola da inventari, uscite e rientri del terminale e carichi da bolla.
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

## Bolle e fatture da file

**Carica bolle**, in alto nell'elenco degli articoli, carica un foglio con le righe delle bolle: aggiorna le giacenze (o carica il materiale sul cantiere), i costi d'acquisto e i codici dei fornitori, e crea gli articoli nuovi. Il foglio è **Carichi**, nel file che scarichi con **Esporta**; si compila a mano o con l'IA partendo dalla fattura elettronica.

| Colonna | Cosa scrivere |
| --- | --- |
| Fornitore | Obbligatorio, come nell'elenco dei fornitori |
| Documento | Facoltativo, per esempio "Fattura EDIF 956010 del 31/10/2026": finisce nelle note della bolla |
| Bolla n. e Data bolla | Obbligatori: numero e data del DDT |
| Cantiere | Facoltativo: il numero del lavoro (2026/007) o il nome del cantiere, se la merce è andata lì |
| Codice articolo | Il codice interno, quando si sa |
| Codice fornitore | Il codice del fornitore, per EDIF con la marca |
| Descrizione e Unità di misura | Servono per gli articoli nuovi |
| Quantità | Obbligatoria. Una quantità negativa è un reso: la riga si salta |
| Costo unitario | Obbligatorio: il prezzo netto della riga, IVA esclusa |

Regole:

- L'articolo si trova dal **Codice articolo**, altrimenti dal **Codice fornitore**. Se mancano tutti e due, o il codice fornitore è nuovo e il codice articolo è vuoto, si crea un articolo nuovo con il codice automatico; la pagina finale elenca i codici nuovi da etichettare.
- Un codice fornitore scritto accanto a un codice articolo si aggiunge ai codici di quell'articolo.
- Ogni bolla (fornitore, numero, data) si carica una volta sola. Se c'è già, per esempio perché è stata inserita a mano, dal file si prendono solo i costi.
- Nell'anteprima si sceglie la destinazione di ogni bolla: **Magazzino** o un lavoro. L'app la propone dalla colonna Cantiere; se non riconosce il cantiere chiede di sceglierla.
- Costi: per ogni articolo vale il documento più recente e, nello stesso documento, il prezzo più alto. Se in magazzino c'è un costo con una data più recente, non cambia. Le righe a costo zero (omaggi) caricano la quantità ma non toccano il costo.
- Finché ci sono righe con errori non si carica niente: si corregge il file e si ricarica, così nessuna bolla resta a metà.

### Con l'IA

Si dà all'IA il file esportato e il file XML della fattura elettronica (quello senza `_MT_` nel nome; il PDF non serve) e le si chiede di compilare il foglio Carichi. Le istruzioni da darle:

- una riga del foglio per ogni riga della fattura, senza sommare le righe dello stesso articolo;
- saltare spese di trasporto e d'incasso, RAEE e CONAI;
- Bolla n. e Data bolla dai DDT della fattura; Cantiere dal riferimento d'ordine, se nomina un cantiere;
- Costo unitario: il prezzo unitario della riga, che è già netto;
- Codice fornitore: per EDIF la marca (i primi 6 caratteri della descrizione) e il codice (i 16 caratteri dopo), per esempio HIS 1234567;
- Codice articolo solo se è sicuro, cercando il codice fornitore nelle colonne "Codici …" del foglio Articoli; se non è sicuro va lasciato vuoto, insieme alla descrizione della fattura.

Poi si carica il file con **Carica bolle** e si controlla l'anteprima.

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

L'elenco dice per ognuna se è **In magazzino** o **Fuori**, con chi l'ha presa, per quale lavoro e da quando. Il filtro **Dove si trova** mostra solo quelle fuori.

Nella scheda, **Uscite e rientri** ha lo storico. Finché il terminale non è in uso l'ufficio registra a mano l'uscita (chi la prende, per quale lavoro, una nota) e poi il rientro. Un'attrezzatura fuori non può uscire una seconda volta prima del rientro. Le attrezzature non si eliminano: si disattivano e lo storico resta.

## I fornitori

L'elenco mostra i fornitori con quanti articoli li hanno come fornitore abituale; il numero porta agli articoli. La scheda ha nome, partita IVA, telefono, email e note. Due fornitori con lo stesso nome non si possono creare: maiuscole, punti e forma societaria non contano, quindi "Cambielli" e "CAMBIELLI S.p.A." sono lo stesso. I fornitori non si eliminano: si disattivano, e articoli e bolle restano collegati.

## Cosa arriva dopo

- Fase 3: uscite e rientri di materiali e attrezzature dal terminale TC22; il file XML della fattura elettronica caricato direttamente nell'app, con l'anteprima delle righe abbinate, da abbinare ed escluse; scarichi con il solo nome che Martina assegna al lavoro.

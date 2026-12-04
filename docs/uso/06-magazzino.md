# Magazzino

La schermata **Magazzino** ha tre parti, che si scelgono con i pulsanti sotto il titolo: **Articoli**, **Attrezzature** e **Fornitori**. Gli articoli sono materiali e lavorazioni che si fatturano; le attrezzature sono gli attrezzi che si prestano ai tecnici e tornano indietro, senza costo e mai in fattura; i fornitori sono quelli da cui si compra.

Uscite e rientri dal terminale Zebra TC22, bolle e fatture dei fornitori arrivano nella fase 3. Già adesso si possono preparare articoli, prezzi, inventario, attrezzature e fornitori.

## Il codice

Ogni articolo e ogni attrezzatura ha un codice: quello stampato sull'etichetta interna e nel codice a barre che il TC22 leggerà. Per gli articoli che arrivano da Levante è il codice in grassetto dell'etichetta, per esempio 12591109.

- Il codice è unico: lo stesso codice non può stare su due articoli, e nemmeno su un articolo e un'attrezzatura, altrimenti il terminale non saprebbe cosa ha letto. Maiuscole e minuscole non contano.
- Negli import fa fede il codice: se in un file un articolo ha un nome diverso ma lo stesso codice, è lo stesso articolo e l'anteprima segnala il cambio di nome.

## Gli articoli

### L'elenco

- **Cerca**: per codice, descrizione, marca, fornitore, ubicazione e note. Più parole restringono la ricerca.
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
- **Disattiva**, oppure **Riattiva** quando si guardano i non attivi.

### La scheda

| Campo | Cosa scrivere |
| --- | --- |
| Codice | Obbligatorio: quello dell'etichetta |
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

**Esporta** scarica in Excel gli articoli che vedi nell'elenco, con i filtri applicati. Il file si modifica in Excel e si reimporta con **Importa**:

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
- Listini e sconti di altri programmi non si importano: conta il costo netto.

Nell'anteprima i **Cambiamenti importanti** sono quelli da guardare prima di confermare: descrizione, tipo, unità di misura o stato cambiati, costo o prezzo di vendita che variano più del 20%. Il filtro con lo stesso nome li mostra tutti insieme; ogni riga si può escludere togliendo la spunta.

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

- Fase 3: uscite e rientri di materiali e attrezzature dal terminale TC22; bolle e fatture dei fornitori che aggiornano costi e giacenze; scarichi con il solo nome che Martina assegna al lavoro.
- Stampa delle etichette con il codice a barre per articoli nuovi e attrezzature, quando sapremo con quale stampante si stampano oggi.

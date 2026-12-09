# Rapportini

La schermata **Rapportini** raccoglie i rapportini dei tecnici. Si inseriscono in due modi: dalle foto del foglio, che l'app fa leggere a Claude (l'IA) e poi l'ufficio controlla, oppure a mano, copiando il foglio. In tutti e due i casi la scheda ha gli stessi campi e lo stesso ordine del modulo nuovo approvato il 7 dicembre 2026, fronte e retro. Salvando, le ore vanno alle persone, materiali ed extra vanno sul lavoro e i conti del lavoro si aggiornano da soli.

## L'elenco

- **Cerca**: trova i rapportini per numero, lavoro, cliente (come è registrato e come è scritto sul foglio), via, comune, operai, lavoro svolto e note. Più parole restringono la ricerca.
- **Tipo**: solo quelli di cantieri e interventi, oppure solo quelli di magazzino.
- **Mese**: solo i rapportini di quel mese.
- **Controlli**: i rapportini da verificare (letti dalle foto e non ancora confermati) oppure quelli con materiali senza prezzo.

L'elenco parte dal più recente. Per ogni rapportino si vedono data e numero, lavoro e cliente (tra parentesi il nome scritto sul foglio, se è diverso), squadra, ore e importo: ore per la tariffa, materiali ed extra, IVA esclusa. In cima c'è il totale di ore e importi dei rapportini mostrati.

La casella a sinistra di ogni riga seleziona il rapportino; quella in testa alla tabella seleziona tutti quelli mostrati con i filtri attuali. Con almeno un rapportino selezionato compare la barra con **Elimina**: dopo una conferma cancella i rapportini scelti con le loro ore, i materiali e gli extra. I rapportini già fatturati non si eliminano e l'app dice quali sono rimasti.

## Inserire un rapportino dalle foto

**Nuovo da foto** nell'elenco apre la pagina per caricare le facciate di **un solo rapportino**: fronte, retro ed eventuale secondo foglio con gli altri materiali, fino a 8 foto.

- **Scatta una foto** apre la fotocamera del telefono o del tablet; si ripete per ogni facciata.
- **Scegli foto o PDF** prende foto già fatte o un PDF, per esempio una scansione fatta col telefono: ogni pagina del PDF diventa una foto.
- Le foto compaiono in ordine con **Prima**, **Dopo** e **Togli**: la prima deve essere il fronte. Prima del caricamento l'app le riduce a circa 250 KB l'una, abbastanza per leggere bene la scrittura.

**Carica e leggi** salva le foto, crea il rapportino **Da verificare** e lo fa leggere: di solito servono 20-40 secondi. Poi si apre la scheda, già compilata con quello che Claude ha letto. Se la lettura non riesce, le foto restano salvate: si riprova dalla scheda o si compila a mano guardandole.

### Controllare e confermare

Nella scheda le foto stanno a sinistra (sul telefono sopra), con **Ingrandisci** e **Riduci**; il link sotto ogni foto la apre a tutto schermo. Il modulo a destra si controlla campo per campo contro il foglio.

- Il riquadro arancione **Da controllare sulla foto** elenca, nell'ordine del modulo, i punti incerti: operai non riconosciuti, orari che non tornano, cifre ripassate, righe con un fornitore. I campi corrispondenti sono evidenziati in arancione e l'evidenza sparisce appena li correggi.
- **Operai**: l'app cerca il nome scritto tra i soprannomi e i nomi del personale e sceglie la persona solo se ne trova una. Sotto la scelta resta "Sul foglio: ..." con il nome scritto. Se scegli la persona a mano compare la casella **Ricorda "..." come soprannome**: spuntata, salvando il soprannome si aggiunge alla persona e la volta dopo il nome si riconosce da solo.
- **Materiali**: la descrizione resta quella scritta. Sotto compaiono, se ci sono, gli articoli del magazzino che le somigliano (**Forse:**): un clic e la riga prende articolo, unità e prezzo. Altrimenti si cerca l'articolo come nell'inserimento a mano.
- **Materiali con la freccia**: sul foglio una freccia con un nome di fornitore (per esempio "→ Adriatica Bagni") vuol dire materiale ordinato a quel fornitore, che arriva con una sua bolla. La riga mostra "Con la bolla di ...": se quella bolla è già caricata su questo lavoro, togli la riga dal rapportino, altrimenti il materiale si conta due volte.
- Data, lavoro e operai si controllano come nell'inserimento a mano. Un avviso segnala una data di più di due mesi fa (spesso una cifra letta male) e, nei lavori a preventivo, i materiali scritti: restano registrati ma non si fatturano, perché sono già nel preventivo.

**Conferma e salva** registra il rapportino come quelli inseriti a mano e toglie la scritta Da verificare. Le foto restano sul rapportino anche dopo, per riguardarle.

### Rileggere con un altro modello

Finché il rapportino è da verificare, il riquadro in alto dice chi l'ha letto, in quanto tempo e con che costo stimato. **Rileggi le foto** lo fa rileggere, anche con un altro modello scelto lì accanto: la nuova lettura sostituisce quella di prima e le modifiche non salvate si perdono. Il modello usato di solito si sceglie in **Impostazioni**, dove si vede anche lo spazio occupato dalle foto.

| Modello | Quando |
| --- | --- |
| Haiku 5.5 | Il più economico, meno di mezzo centesimo a rapportino. Da provare sui fogli scritti bene |
| Sonnet 5.5 | Quello di partenza, circa 3 centesimi a rapportino |
| Opus 5.5 | Il più preciso, circa 6 centesimi a rapportino, per i fogli difficili |

I costi sono stime e si pagano con i crediti dell'API di Claude caricati nella Console di Anthropic, a parte rispetto all'abbonamento.

## Inserire un rapportino a mano

Si apre con **Nuovo rapportino** dall'elenco, oppure dalla scheda di un lavoro, che lo apre con quel lavoro già scelto.

**Fronte**

| Sul foglio | Nella scheda |
| --- | --- |
| Data | La data, obbligatoria. Se è nel futuro compare un avviso |
| Cliente e Tipo | Il cliente come è scritto sul foglio, e il tipo: privato, azienda o magazzino |
| Via e comune | Come scritti sul foglio |
| Squadra | Una riga per operaio con entrata, inizio pausa, fine pausa e uscita. Le ore si calcolano da sole |
| Lavoro svolto | Il testo del foglio |
| Extra: solo la descrizione | Cosa è stato fatto in più, a parole, come sul fronte del foglio. Quantità, ore, operai e prezzi si scrivono nella tabella Extra del retro, che è quella che entra nei conti |
| Stato del lavoro dopo oggi | Sopralluogo, preventivo da fare, in corso, sospeso, chiuso |
| Note | Il testo del foglio |

**Retro**

| Sul foglio | Nella scheda |
| --- | --- |
| Materiali | Materiale, quantità, unità e prezzo unitario. Scrivendo il materiale compaiono gli articoli del magazzino che gli somigliano (per codice, descrizione o marca): scegliendone uno, la riga prende descrizione, unità e prezzo di vendita. Se non c'è, la riga resta una voce libera e il prezzo si scrive a mano |
| Extra | Materiale o lavoro, quantità, unità, prezzo, ore e numero di operai. L'importo è quantità per prezzo più ore per operai per tariffa: 4 ore per 2 operai sono 8 ore |

In fondo, **Conti del rapportino** mostra ore, materiali, extra e totale. Se il lavoro è a preventivo, il riquadro a destra mostra solo gli extra, perché il resto è già nel preventivo.

**Salva il rapportino** registra tutto in un colpo solo: se qualcosa non va non resta salvato niente a metà. **Salva e inserisci il prossimo** salva e riapre un rapportino vuoto con la stessa data, per chi inserisce una pila di fogli.

Dopo il salvataggio la pagina torna in cima e dice subito com'è andata: "Non manca niente" oppure, in un riquadro arancione, cosa resta da completare (materiali senza prezzo, lavoro svolto vuoto, data nel futuro, un altro rapportino dello stesso giorno per lo stesso lavoro). Gli stessi avvisi compaiono anche accanto ai pulsanti in fondo, così si vedono prima di salvare. Con **Salva e inserisci il prossimo** il riquadro elenca cosa manca nel rapportino appena salvato, con il link per riaprirlo. Se il salvataggio si ferma, accanto ai pulsanti compare l'elenco delle cose da sistemare.

### La squadra

L'operaio si sceglie dal personale: nell'elenco compare con i soprannomi che scrive sui rapportini, per esempio "Ste (Stefano Gobbi)". **Aggiungi operaio** aggiunge una riga con gli stessi orari di quella sopra, perché di solito la squadra entra ed esce insieme. La pausa è facoltativa. Una persona compare una sola volta: chi ha fatto due turni nella stessa giornata li scrive con la pausa.

Il salvataggio si ferma solo se mancano la data, il lavoro o almeno un operaio con i suoi orari, se l'uscita è prima dell'entrata o se la pausa non sta tra entrata e uscita. Un materiale senza prezzo non ferma niente: il rapportino si salva, la riga resta fuori dai conti e compare tra i controlli finché non si scrive il prezzo.

### Il cantiere o intervento

Ogni rapportino, salvo quelli di magazzino, appartiene a un cantiere o a un intervento. Il comune del rapportino è facoltativo, perché serve solo a riconoscere il lavoro; quando si crea un lavoro nuovo dalla scheda, invece, il comune dei lavori è obbligatorio. Scrivendo cliente e via del foglio, l'app propone i lavori che somigliano: cerca il cliente nel nome del cliente, nel titolo e nei nomi già usati sui rapportini, la via e il comune nel luogo dei lavori, e mette prima i lavori aperti. Se la proposta non è giusta, **Cerca un lavoro** trova per numero, titolo, cliente, via o comune.

Se il nome scritto sul foglio non è ancora tra quelli del lavoro, compare la casella **Ricorda tra i nomi di questo lavoro**: salvando, il nome si aggiunge ai nomi del lavoro scritti sui rapportini, così la volta dopo la proposta arriva da sola.

Se il lavoro non esiste, **Crea un lavoro nuovo** lo crea da qui con tipo, stato, cliente, titolo e luogo. Un cantiere nuovo parte in corso e un intervento chiuso, salvo lo stato scritto dal tecnico. Il lavoro si crea subito, anche se poi il rapportino non si salva.

Se per lo stesso lavoro e lo stesso giorno c'è già un rapportino, compare un avviso con il link: quando le 18 righe dei materiali non bastano, i tecnici usano un secondo foglio con la stessa data e lo stesso cliente, e le sue righe si aggiungono al primo rapportino invece di crearne un altro.

### Lo stato del lavoro

Lo stato scritto dal tecnico si propone come stato del lavoro: se è diverso, compare la casella **Salvando, porta il lavoro da ... a ...**, già spuntata. Togliendo la spunta il lavoro resta com'è. Un lavoro già fatturato o incassato non cambia stato da un rapportino. Accettato, fatturato e incassato li segna l'ufficio dalla scheda del lavoro.

### I rapportini di magazzino

Con il tipo **Magazzino** (il cliente scritto dai tecnici è "Magazzino") le ore vanno alle persone come attività interna: non si fatturano e non vanno su nessun lavoro. La scheda nasconde lavoro, extra, stato del lavoro e retro.

## Modificare o eliminare

Un rapportino salvato si riapre dall'elenco o dalla scheda del lavoro e si modifica come si è inserito: **Salva le modifiche** riscrive squadra, materiali ed extra. Le ore e i materiali già salvati tengono la tariffa e i prezzi di quando sono stati registrati; le righe nuove prendono quelli di oggi.

**Elimina** in alto cancella il rapportino con le sue ore, i materiali e gli extra, dopo una conferma. Più rapportini insieme si eliminano dall'elenco, selezionandoli.

## Dove finiscono i dati

| Dato | Dove si vede |
| --- | --- |
| Ore della squadra | Nella scheda **Ore** di Ore e personale, per persona e giorno; sul lavoro nel riepilogo economico, per la tariffa oraria |
| Materiali | Sul lavoro, al prezzo di vendita, finché nelle Impostazioni fanno fede i materiali del rapportino |
| Extra | Nella sezione Extra della scheda del lavoro, con la scritta "Dal rapportino": si modificano dal rapportino |
| Stato del lavoro | Sul lavoro, se si lascia la spunta |

Nella scheda del lavoro la sezione **Rapportini** elenca i suoi rapportini con squadra, ore, valore delle ore, materiali ed extra, e ha il pulsante **Nuovo rapportino**.

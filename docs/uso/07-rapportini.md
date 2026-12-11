# Rapportini

La schermata **Rapportini** raccoglie i rapportini dei tecnici. Si inseriscono in due modi: dalle foto del foglio, che l'app fa leggere a Claude (l'IA) e poi l'ufficio controlla, oppure a mano, copiando il foglio. In tutti e due i casi la scheda ha gli stessi campi e lo stesso ordine del modulo nuovo approvato il 7 dicembre 2026, fronte e retro. Salvando, le ore vanno alle persone, materiali ed extra vanno sul lavoro e i conti del lavoro si aggiornano da soli.

## L'elenco

- **Cerca**: trova i rapportini per numero, lavoro, cliente (come è registrato e come è scritto sul foglio), via, comune, operai, lavoro svolto e note. Più parole restringono la ricerca.
- **Tipo**: solo quelli di cantieri e interventi, oppure solo quelli di magazzino.
- **Mese**: solo i rapportini di quel mese.
- **Controlli**: i rapportini da verificare (letti dalle foto e non ancora confermati) oppure quelli con materiali senza prezzo.

In cima, quando ce ne sono, il riquadro **Da verificare** elenca i rapportini ancora da controllare, dal primo caricato. Per ognuno si vede quando è stato caricato, lo stato della lettura (**In lettura**, **Pronto da verificare**, **Lettura non riuscita**, **Lettura interrotta**), data e cliente come letti dal foglio e quanti punti la scheda chiederà di controllare. Mentre Claude legge il riquadro si aggiorna da solo; **Aggiorna** ricarica l'elenco, per esempio per vedere i rapportini appena caricati dal telefono. Un clic sulla riga apre la scheda.

L'elenco completo, sotto, parte dal più recente. Per ogni rapportino si vedono data e numero, lavoro e cliente (tra parentesi il nome scritto sul foglio, se è diverso), squadra, ore e importo: ore per la tariffa, materiali ed extra, IVA esclusa. In cima c'è il totale di ore e importi dei rapportini mostrati.

La casella a sinistra di ogni riga seleziona il rapportino; quella in testa alla tabella seleziona tutti quelli mostrati con i filtri attuali. Con almeno un rapportino selezionato compare la barra con **Elimina**: dopo una conferma cancella i rapportini scelti con le loro ore, i materiali e gli extra. I rapportini già fatturati non si eliminano e l'app dice quali sono rimasti.

## Inserire un rapportino dalle foto

**Nuovo da foto** nell'elenco apre la pagina per caricare le facciate di **un solo rapportino**: fronte, retro ed eventuale secondo foglio con gli altri materiali, fino a 8 foto.

- **Scatta una foto** apre la fotocamera del telefono o del tablet; si ripete per ogni facciata.
- **Scegli foto o PDF** prende foto già fatte o un PDF, per esempio una scansione fatta col telefono: ogni pagina del PDF diventa una foto.
- Le foto compaiono in ordine con **Prima**, **Dopo** e **Togli**: la prima deve essere il fronte. Prima del caricamento l'app le riduce, quanto basta per leggere bene la scrittura.

Il caricamento e il controllo sono due momenti separati, così si possono caricare tanti rapportini di fila dal telefono e controllarli dopo, con calma, dal computer.

1. **Dal telefono.** **Carica** salva le foto, crea il rapportino **Da verificare** e lo manda a Claude. Non serve aspettare: compare la conferma e si può caricare subito il prossimo (**Carica il prossimo**) oppure chiudere l'app. La lettura continua da sola e di solito finisce entro un minuto.
2. **Dal computer.** In **Rapportini** il riquadro **Da verificare** mostra i rapportini caricati e lo stato della lettura. Quando è **Pronto da verificare**, la scheda si apre già compilata con quello che Claude ha letto.

Se la lettura non riesce (per esempio crediti dell'API finiti) o si interrompe, le foto restano salvate: dalla scheda si riprova con **Riprova la lettura** o si compila a mano guardandole.

### Controllare e confermare

Nella scheda le foto stanno in una colonna stretta a sinistra (sul telefono sopra), con **Ingrandisci** e **Riduci**; **Apri in una nuova scheda** (o il link sotto ogni foto, quando sono più di una) apre la foto in un'altra scheda del browser, comoda da affiancare o da ingrandire a tutto schermo. Il modulo a destra si controlla campo per campo contro il foglio.

- Il riquadro arancione **Da controllare sulla foto** elenca, nell'ordine del modulo, i punti incerti: operai non riconosciuti, orari che non tornano, cifre ripassate, righe con un fornitore. I campi corrispondenti sono evidenziati in arancione e l'evidenza sparisce appena li correggi. I campi senza evidenza Claude li ha letti con sicurezza: basta un'occhiata veloce alla foto.
- Se apri un rapportino mentre Claude lo sta ancora leggendo, il riquadro in alto lo dice e la scheda si compila da sola appena la lettura finisce. Se nel frattempo hai già corretto qualcosa, la scheda non lo sovrascrive: compare **Mostra i dati letti**, da usare solo se vuoi ripartire dalla lettura.
- **Operai**: l'app cerca il nome scritto tra i soprannomi e i nomi del personale e sceglie la persona solo se ne trova una. Sotto la scelta resta "Sul foglio: ..." con il nome scritto. Se scegli la persona a mano compare la casella **Ricorda "..." come soprannome**: spuntata, salvando il soprannome si aggiunge alla persona e la volta dopo il nome si riconosce da solo.
- **Materiali**: la descrizione resta quella scritta. Sotto compaiono, se ci sono, gli articoli del magazzino che le somigliano (**Forse:**): un clic e la riga prende articolo, unità e prezzo. Altrimenti si cerca l'articolo come nell'inserimento a mano.
- **Materiali da una bolla**: quando sul foglio c'è "vedi bolla 5092" (anche "v. bolla n. 5092" o "vedi DDT 5092"), l'app toglie il riferimento dalla descrizione, ricorda il numero scritto e, se corrisponde a una sola bolla caricata, la collega da sola alla riga. Se la bolla non si riconosce, la riga mostra "Bolla ... da collegare" con le bolle che somigliano. Una riga con solo "vedi bolla" si completa con **Prendi le righe della bolla** (vedi [Materiale arrivato con una bolla](#materiale-arrivato-con-una-bolla)).
- **Materiali con la freccia**: sul foglio una freccia con un nome di fornitore (per esempio "→ Adriatica Bagni") vuol dire materiale ordinato a quel fornitore, che arriva in cantiere con una sua bolla. La riga mostra "Con una bolla di ...: collegala" e propone le bolle di quel fornitore consegnate nel cantiere: collegala come sotto, così il materiale esce dal magazzino.
- Data, lavoro e operai si controllano come nell'inserimento a mano. Un avviso segnala una data di più di due mesi fa (spesso una cifra letta male) e, nei lavori a preventivo, i materiali scritti: restano registrati ma non si fatturano, perché sono già nel preventivo.

**Conferma e salva** registra il rapportino come quelli inseriti a mano e toglie la scritta Da verificare. Le foto restano sul rapportino anche dopo, per riguardarle.

### Rileggere con un altro modello

Finché il rapportino è da verificare, il riquadro in alto dice chi l'ha letto, in quanto tempo e con che costo stimato. **Rileggi le foto** lo fa rileggere, anche con un altro modello scelto lì accanto: la nuova lettura sostituisce quella di prima e le modifiche non salvate si perdono. Mentre rilegge, la scheda aspetta e si aggiorna da sola. Il modello usato di solito si sceglie in **Impostazioni**, dove si vede anche lo spazio occupato dalle foto.

| Modello | Quando |
| --- | --- |
| Haiku 5.5 | Il più economico, meno di mezzo centesimo a rapportino. Per rileggere un foglio scritto bene |
| Sonnet 5.5 | Quello che si usa di solito, circa 3 centesimi a rapportino |
| Opus 5.5 | Il più preciso, circa 6 centesimi a rapportino: per rileggere un foglio difficile o una lettura venuta male |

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
| Stato del lavoro dopo oggi | Sopralluogo, preventivo da fare, in corso, chiuso. Sospeso non c'è più dal 10/12/2026: sui moduli vecchi la lettura lo prende come in corso |
| Note | Il testo del foglio |

**Retro**

| Sul foglio | Nella scheda |
| --- | --- |
| Materiali | Materiale, quantità, unità e prezzo unitario. Scrivendo il materiale compaiono gli articoli del magazzino che gli somigliano (per codice, descrizione o marca): scegliendone uno, la riga prende descrizione, unità e prezzo di vendita. Se non c'è, la riga resta una voce libera e il prezzo si scrive a mano. Per cambiare l'articolo scelto basta riscrivere il materiale: articolo e prezzo si tolgono e la ricerca riparte; **togli** invece stacca l'articolo e lascia descrizione e prezzo |
| Extra | Materiale o lavoro, quantità, unità, prezzo, ore e numero di operai. L'importo è quantità per prezzo più ore per operai per tariffa: 4 ore per 2 operai sono 8 ore |

In fondo, **Conti del rapportino** mostra ore, materiali, extra e totale. Se il lavoro è a preventivo, il riquadro a destra mostra solo gli extra, perché il resto è già nel preventivo.

**Salva il rapportino** registra tutto in un colpo solo: se qualcosa non va non resta salvato niente a metà. **Salva e inserisci il prossimo** salva e riapre un rapportino vuoto con la stessa data, per chi inserisce una pila di fogli.

Dopo il salvataggio la pagina torna in cima e dice subito com'è andata: "Non manca niente" oppure, in un riquadro arancione, cosa resta da completare (materiali senza prezzo, righe da una bolla non ancora collegata o senza articolo, lavoro svolto vuoto, data nel futuro, un altro rapportino dello stesso giorno per lo stesso lavoro). Gli stessi avvisi compaiono anche accanto ai pulsanti in fondo, così si vedono prima di salvare. Con **Salva e inserisci il prossimo** il riquadro elenca cosa manca nel rapportino appena salvato, con il link per riaprirlo. Se il salvataggio si ferma, accanto ai pulsanti compare l'elenco delle cose da sistemare.

### La squadra

L'operaio si sceglie dal personale: nell'elenco compare con i soprannomi che scrive sui rapportini, per esempio "Ste (Stefano Gobbi)". **Aggiungi operaio** aggiunge una riga con gli stessi orari di quella sopra, perché di solito la squadra entra ed esce insieme. La pausa è facoltativa. Una persona compare una sola volta: chi ha fatto due turni nella stessa giornata li scrive con la pausa.

Il salvataggio si ferma solo se mancano la data, il lavoro o almeno un operaio con i suoi orari, se l'uscita è prima dell'entrata o se la pausa non sta tra entrata e uscita. Un materiale senza prezzo non ferma niente: il campo del prezzo è evidenziato in arancione, il rapportino si salva, il costo della riga non entra nei conti del lavoro e il rapportino compare tra i controlli finché non si scrive il prezzo.

### Il cantiere o intervento

Ogni rapportino, salvo quelli di magazzino, appartiene a un cantiere o a un intervento. Il comune del rapportino è facoltativo, perché serve solo a riconoscere il lavoro; quando si crea un lavoro nuovo dalla scheda, invece, il comune dei lavori è obbligatorio. Scrivendo cliente e via del foglio, l'app propone i lavori che somigliano: cerca il cliente nel nome del cliente, nel titolo e nei nomi già usati sui rapportini, la via e il comune nel luogo dei lavori, e mette prima i lavori aperti. Se la proposta non è giusta, **Cerca un lavoro** trova per numero, titolo, cliente, via o comune.

Se il nome scritto sul foglio non è ancora tra quelli del lavoro, compare la casella **Ricorda tra i nomi di questo lavoro**: salvando, il nome si aggiunge ai nomi del lavoro scritti sui rapportini, così la volta dopo la proposta arriva da sola.

Se il lavoro non esiste, **Crea un lavoro nuovo** lo crea da qui con tipo, stato, cliente, titolo e luogo. Un cantiere nuovo parte in corso e un intervento chiuso, salvo lo stato scritto dal tecnico. Il lavoro si crea subito, anche se poi il rapportino non si salva.

Se per lo stesso lavoro e lo stesso giorno c'è già un rapportino, compare un avviso con il link: quando le 18 righe dei materiali non bastano, i tecnici usano un secondo foglio con la stessa data e lo stesso cliente, e le sue righe si aggiungono al primo rapportino invece di crearne un altro.

### Lo stato del lavoro

Lo stato scritto dal tecnico si propone come stato del lavoro: se è diverso, compare la casella **Salvando, porta il lavoro da ... a ...**, già spuntata. Togliendo la spunta il lavoro resta com'è. Un lavoro già fatturato o incassato non cambia stato da un rapportino. Accettato, fatturato e incassato li segna l'ufficio dalla scheda del lavoro, oppure registrando fatture e incassi in **Da fatturare**.

Un rapportino diventa **fatturato** quando una fattura registrata lo blocca (vedi [Da fatturare, fatture e certificazioni](08-fatture-e-certificazioni.md)): le sue ore e i suoi materiali sono già in fattura, quindi non si modifica né si elimina, e la scheda lo dice in cima con il link alla fattura. Per correggerlo apri la fattura, togli la spunta **Blocca i rapportini già fatturati** (o anticipa il giorno) e salva; dopo la correzione rimetti la spunta. Questo è lo stato del rapportino, diverso dallo stato del lavoro che il tecnico spunta sul foglio.

### Materiale arrivato con una bolla

Il materiale consegnato direttamente in cantiere arriva con una bolla del fornitore, che l'ufficio carica come tutte le altre da **Magazzino**, **Carica bolle e fatture**: la bolla carica il magazzino. Il tecnico scrive sul rapportino il materiale usato con la quantità e "vedi bolla" con il numero. Nella scheda del rapportino ogni riga dei materiali ha il pulsante **Bolla**, che apre la scelta: le bolle con il numero scritto e quelle consegnate nel cantiere vengono prima, e si cerca per numero o fornitore tra le bolle dell'ultimo anno. Lì si corregge anche il numero scritto sul foglio. **Togli la bolla** stacca la riga dalla bolla.

Per collegare la stessa bolla a più righe insieme, spunta le righe nella prima colonna dei materiali (la casella nell'intestazione le spunta tutte) e premi **Collega le righe scelte a una bolla**: la scelta è la stessa di prima e la bolla va su tutte le righe spuntate. **Togli la scelta** toglie le spunte.

Sotto la riga collegata compare "Dalla bolla ... del ...", con alcuni controlli: l'articolo va scelto (senza articolo la quantità non esce dal magazzino), deve essere tra le righe della bolla, e la quantità usata, sommata a quella degli altri rapportini che citano la stessa bolla, non deve superare quella arrivata. Sono avvisi: il rapportino si salva lo stesso.

Se sul foglio c'è solo "vedi bolla", dopo aver collegato la bolla **Prendi le righe della bolla** mette al posto di quella riga gli articoli della bolla con la quantità non ancora usata su altri rapportini, saltando quelli già presenti. Le righe nuove restano evidenziate: correggi le quantità con quelle usate scritte sul foglio e togli quello che non è stato usato.

Quando salvi, ogni riga collegata a una bolla e con un articolo del magazzino fa uscire quella quantità dal magazzino verso il lavoro. Nel conto del lavoro la riga conta una volta sola, come materiale del rapportino. Modificando il rapportino l'uscita si rifà con le quantità nuove; eliminandolo, l'uscita sparisce e la giacenza torna com'era. Se la bolla non è ancora caricata, il rapportino si salva lo stesso con il numero scritto: la riga resta "da collegare" e la scheda del lavoro e **Da fatturare** lo ricordano.

### I rapportini di magazzino

Con il tipo **Magazzino** (il cliente scritto dai tecnici è "Magazzino") le ore vanno alle persone come attività interna: non si fatturano e non vanno su nessun lavoro. La scheda nasconde lavoro, extra, stato del lavoro e retro.

## Modificare o eliminare

Un rapportino salvato si riapre dall'elenco o dalla scheda del lavoro e si modifica come si è inserito: **Salva le modifiche** riscrive squadra, materiali ed extra. Le ore e i materiali già salvati tengono la tariffa e i prezzi di quando sono stati registrati; le righe nuove prendono quelli di oggi.

**Elimina** in alto cancella il rapportino con le sue ore, i materiali e gli extra, dopo una conferma. Più rapportini insieme si eliminano dall'elenco, selezionandoli.

## Dove finiscono i dati

| Dato | Dove si vede |
| --- | --- |
| Ore della squadra | Nella scheda **Ore** di Ore e personale, per persona e giorno; sul lavoro nel riepilogo economico, per la tariffa oraria |
| Materiali | Sul lavoro, al prezzo di vendita, insieme al materiale preso con il terminale. Le righe collegate a una bolla escono anche dal magazzino |
| Extra | Nella sezione Extra della scheda del lavoro, con la scritta "Dal rapportino": si modificano dal rapportino |
| Stato del lavoro | Sul lavoro, se si lascia la spunta |

Nella scheda del lavoro la sezione **Rapportini** elenca i suoi rapportini con squadra, ore, valore delle ore, materiali ed extra, e ha il pulsante **Nuovo rapportino**.

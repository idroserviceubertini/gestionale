# Cantieri e interventi

La schermata **Cantieri e interventi** raccoglie tutti i lavori di Idroservice. Un cantiere dura nel tempo, un intervento di solito si chiude in un giorno. Entrambi hanno un numero, un cliente, il luogo dei lavori e uno stato, e sono il punto a cui si collegano rapportini, ore, materiali, extra, certificazioni, pratiche e fatture.

## Il numero del lavoro

Ogni lavoro riceve un numero quando si salva la prima volta, per esempio **2026/014**. Cantieri e interventi usano un solo contatore, che riparte da 001 ogni anno. Dopo 999 lavori nello stesso anno il numero cresce di cifre (2026/1000). L'anno è quello della data di inizio, se c'è già quando si crea il lavoro, altrimenti l'anno in corso.

Il numero non si cambia e non si riusa: se un lavoro viene eliminato, il suo numero resta un buco nella sequenza.

## L'elenco

- **Cerca**: trova i lavori per numero, titolo, cliente, via, comune, nomi scritti sui rapportini e descrizione. Il numero si cerca come lo si scrive: "2026/14" trova 2026/014. Più parole restringono la ricerca.
- **Tipo**: solo cantieri o solo interventi.
- **Stato**: uno stato preciso, oppure "Aperti" per tutti i lavori da sopralluogo a in corso.
- **Controlli**: i lavori con qualcosa da sistemare (vedi sotto).
- **Ordinare**: un clic sul titolo di una colonna ordina per quella colonna, un secondo clic inverte l'ordine. Di partenza l'elenco va dal numero più recente.

Sotto il titolo di ogni lavoro compaiono in arancione i controlli che non tornano; sotto lo stato, quante certificazioni e pratiche sono ancora aperte e a quante mancano dati. Ricerca, filtri e ordine restano nell'indirizzo della pagina, come nell'elenco dei clienti.

Dalla scheda di un cliente, **Apri nell'elenco dei lavori** mostra solo i lavori di quel cliente. **Mostra tutti i clienti** toglie il filtro.

## Nuovo lavoro

Si crea con **Nuovo cantiere** o **Nuovo intervento** dall'elenco, oppure con **Nuovo lavoro** dalla scheda di un cliente, che porta il cliente già scelto. Il tipo si cambia anche dopo.

Quando scegli il cliente, se ha già lavori aperti l'app li elenca in alto: spesso il lavoro c'è già e conviene aprirlo invece di crearne un doppione.

Lo stato di partenza dipende da come nasce il lavoro:

| Come nasce | Cantiere | Intervento |
| --- | --- | --- |
| Creato a mano dall'ufficio | Sopralluogo | In corso |
| Creato da un rapportino | In corso | Chiuso |

## La scheda del lavoro

Per un lavoro già salvato, in cima c'è il **Riepilogo economico** e sotto la scheda ci sono **Extra**, **Fatture**, **Certificazioni e pratiche** e **Link e cartelle Drive**.

| Parte | Cosa contiene |
| --- | --- |
| Dati principali | Tipo, stato, titolo e cliente |
| Luogo dei lavori | Via e numero civico, comune, provincia. **Uguale al cliente** copia l'indirizzo del cliente |
| Come si fattura | A consuntivo o a preventivo, con l'importo del preventivo |
| Date | Inizio e fine |
| Descrizione e note | Testo libero |
| Come scrivono questo lavoro gli operai | I nomi con cui il lavoro compare sui rapportini |
| Campi personalizzati | I campi aggiunti dall'ufficio in Impostazioni, se ce ne sono |

### Il cliente

Il cliente è chi paga il lavoro: un privato, un'azienda o un ente. È obbligatorio e si sceglie dall'anagrafica clienti, cercando per nome, comune, partita IVA o codice Levante. Se il cliente non c'è, crealo da **Clienti** (il link si apre in un'altra scheda del browser, così non perdi il lavoro che stai scrivendo) e poi torna qui: l'elenco dei clienti si aggiorna da solo e il cliente nuovo si trova subito, senza ricaricare la pagina.

### Come si fattura

| Modalità | Cosa si fattura |
| --- | --- |
| A consuntivo | Ore e materiali voce per voce, più gli eventuali extra |
| A preventivo | L'importo del preventivo, IVA esclusa, più gli extra fuori preventivo. Ore e materiali dei rapportini servono per presenze e magazzino |

Se l'importo del preventivo non è ancora noto, il lavoro si salva lo stesso e resta tra i controlli finché non lo inserisci.

### L'indirizzo dei lavori

L'indirizzo dei lavori si scrive sempre, anche quando è uguale a quello del cliente. Il comune è obbligatorio per ogni cantiere e intervento: senza, il lavoro non si salva (anche quando si crea dalla scheda di un rapportino). La via è segnata obbligatoria: se manca, su un lavoro nuovo il primo **Salva** la chiede sotto il campo; premendo di nuovo **Salva** il lavoro si salva comunque e resta tra i controlli finché non la completi. I lavori creati prima di questa regola e ancora senza comune compaiono nel controllo "Senza comune dei lavori" e lo chiedono alla prossima modifica.

### Come scrivono questo lavoro gli operai

Sui rapportini gli operai non sempre scrivono il cliente come è registrato nell'app: sullo stesso cantiere si sono trovati "Serena Tesori", "Serena (Edil 2)" e "Serena / Edildue". Qui si scrivono questi nomi, uno per riga: quando si inserisce un rapportino con uno di questi nomi, l'app propone questo lavoro. Il rapportino stesso può aggiungere qui il nome scritto sul foglio (vedi [Rapportini](07-rapportini.md)). L'obiettivo resta che gli operai compilino il rapportino al meglio; questo campo serve per i casi in cui non succede.

## Riepilogo economico

In cima alla scheda di un lavoro salvato c'è quanto vale il lavoro, IVA esclusa:

| Voce | Cosa conta |
| --- | --- |
| Preventivo | Solo per i lavori a preventivo: l'importo, o "Da inserire" |
| Ore | Ore dei rapportini per la tariffa oraria di ogni riga, con il numero di ore |
| Materiali | Materiali al prezzo di vendita: usciti dal magazzino con il terminale meno quelli rientrati, più quelli scritti sui rapportini. Sotto, quanto viene dal terminale e quanto dai rapportini |
| Extra | Somma degli extra |
| Totale da fatturare | A consuntivo: ore, materiali ed extra. A preventivo: preventivo più extra |
| Fatturato, incassato | Dal registro delle fatture |
| Resta da fatturare, da incassare | Le differenze |

Per i lavori a preventivo, quando ci sono ore e materiali, sotto compare quanto valgono davvero e di quanto sono sopra o sotto il preventivo. Le ore arrivano dai rapportini, i materiali dal terminale e dai rapportini (vedi [Quali materiali contano](#quali-materiali-contano)), le fatture dal registro in **Da fatturare**; finché il lavoro è in sopralluogo o preventivo gli importi sono indicativi. Se qualche riga di materiale è senza prezzo, un avviso dice quante sono: restano fuori dal conto finché non si scrive il prezzo nel rapportino o nell'operazione del terminale.

La parte **Fatture**, sotto gli extra, elenca le fatture registrate per il lavoro con la parte che lo riguarda e l'incasso; **Registra fattura** apre una fattura nuova con il lavoro già scelto (solo per i lavori accettati). Come si registra una fattura è in [Da fatturare, fatture e certificazioni](08-fatture-e-certificazioni.md).

Anche la scheda del cliente ha il suo **Riepilogo economico**: la somma dei suoi lavori accettati (totale, fatturato, incassato, resta da fatturare, da incassare) e, nell'elenco dei suoi lavori, quanto resta da fatturare per ognuno.

## Rapportini

Sotto la scheda, la sezione **Rapportini** elenca i rapportini del lavoro dal più recente, con data e numero, squadra, ore, valore delle ore, materiali ed extra, e il totale. Un clic apre il rapportino. **Nuovo rapportino** ne apre uno nuovo con questo lavoro già scelto. Se un rapportino ha materiali senza prezzo, compare un avviso sotto la squadra. Come si inseriscono è spiegato in [Rapportini](07-rapportini.md).

## Materiali dal magazzino

Sotto i rapportini, la parte **Materiali dal magazzino** mostra il materiale uscito con il terminale per questo lavoro, articolo per articolo: quanto è uscito, quanto è rientrato, quanto è rimasto al lavoro e il valore al prezzo di vendita copiato all'uscita, con il totale in alto. Le righe senza prezzo (articolo che all'uscita non aveva un costo) restano fuori dal valore e sono segnalate. Sotto, **operazioni dal terminale** elenca le singole uscite e i rientri: un clic apre l'operazione per correggerla (vedi [Magazzino](06-magazzino.md#uscite-e-rientri-in-ufficio)).

Se un articolo uscito con il terminale compare anche sui rapportini del lavoro, un avviso lo segnala con la data del rapportino: se è lo stesso materiale conterebbe due volte, quindi va tolto dal rapportino o dall'operazione. Se invece sono pezzi diversi (per esempio una parte presa dal furgone di scorta) l'avviso si può ignorare.

### Quali materiali contano

Nel riepilogo economico, in **Da fatturare** e nella scheda del cliente i materiali del lavoro sono la somma di due parti:

- **Terminale**: il materiale preso in magazzino con il terminale TC22 per questo lavoro, uscite meno rientri. È quello che fa fede.
- **Rapportini**: il materiale scritto sui rapportini registrati, che serve solo per quello che non passa dal terminale, come il materiale del furgone di scorta o gli extra.

Lo stesso materiale non va mai sia sul terminale sia sul rapportino, così non si conta due volte. Le operazioni del terminale ancora da assegnare non contano finché l'ufficio non le assegna a un lavoro (in **Magazzino**, **Uscite e rientri**); **Da fatturare** avvisa quando ce ne sono.

Il materiale consegnato direttamente in cantiere con una bolla conta con i rapportini: il tecnico scrive il materiale usato e "vedi bolla" con il numero, e l'ufficio collega la riga alla bolla caricata (vedi [Rapportini](07-rapportini.md#materiale-arrivato-con-una-bolla)). Quella quantità esce dal magazzino verso il lavoro, ma nel conto conta una volta sola, come riga del rapportino. La bolla da sola non entra nel conto.

## Bolle consegnate in cantiere

Sotto i materiali dal magazzino, se ce ne sono, compaiono le bolle consegnate nel cantiere del lavoro. Per ogni bolla si apre l'elenco delle righe con quanto è arrivato e quanto ne dicono di aver usato i rapportini, con i link ai rapportini che la citano; "Più di quanto arrivato" segnala una quantità usata più alta di quella della bolla. In cima due avvisi: i rapportini che citano una bolla non ancora collegata (con il link per aprirli e collegarla) e le bolle consegnate qui che nessun rapportino cita ancora, il cui materiale resta in magazzino e non va nel conto. **Da fatturare** ricorda le stesse cose con "bolle in cantiere da collegare ai rapportini".

## Extra

Gli extra sono importi in più rispetto a ore, materiali o preventivo: per esempio "Radiatori al primo piano, 5 pezzi, 400,00". Ogni extra ha data, descrizione e importo IVA esclusa. In fondo c'è il totale. Gli extra scritti sui rapportini compaiono con la scritta "Dal rapportino" (un link al rapportino) e, se ci sono, ore e operai o quantità: quelli si modificano o si eliminano dal rapportino, non da qui.

### Riepilogo degli extra per il cliente

Quando il cliente chiede dove sono finiti i soldi in più, **Riepilogo per il cliente** (accanto al titolo Extra) prepara un riepilogo da mandargli.

1. Nella tabella compare una casella su ogni extra, tutte spuntate. Togli la spunta a quelli da non mandare, oppure usa **Dal**, **Al** e **Provenienza** (tutti, solo dai rapportini, solo inseriti a mano): cambiandoli si spuntano in un colpo gli extra che corrispondono, poi puoi correggere a mano.
2. In **Cosa mostrare** scegli cosa compare oltre a descrizione e importo, che ci sono sempre: data, quantità con ore e operai, prezzi unitari e tariffe orarie, rapportino di riferimento. La casella del preventivo aggiunge in cima l'importo del preventivo e il totale con gli extra; si può usare solo se il lavoro ha un importo di preventivo.
3. **Anteprima del testo della mail** mostra il testo come lo riceverà il cliente. Gli importi sono IVA esclusa e il riepilogo lo scrive sempre.
4. **Scrivi la mail in Gmail** apre Gmail in una nuova scheda, con l'account Google già aperto nel browser, e una mail nuova con destinatario, oggetto e testo già scritti. La mail non parte da sola: la controlli e premi Invia. Il destinatario è la mail della scheda del cliente; se manca, l'app lo dice e il destinatario lo scrivi in Gmail. Se gli extra sono tanti e il testo è troppo lungo per passarlo a Gmail, l'app lo copia e tu lo incolli nella mail con Ctrl+V.
5. **Stampa o salva in PDF** apre la stampa con un foglio A4: intestazione con lavoro, luogo, cliente e data, totali e tabella degli extra con le colonne scelte. Per avere il PDF scegli "Salva come PDF" come stampante; per un foglio pulito togli "Intestazioni e piè di pagina" nelle altre impostazioni di stampa. Gmail non può ricevere allegati dal link, quindi il PDF va allegato a mano.
6. **Copia il testo** copia il riepilogo per incollarlo dove serve, per esempio in WhatsApp o in un altro programma di posta.

## Certificazioni e pratiche

È lo specchietto di cosa serve per rilasciare certificazioni e pratiche del lavoro: cosa c'è già e cosa manca. Per ogni voce si spunta solo se l'informazione c'è (per esempio "Matricola"), non il suo valore, che resta nei documenti.

| Voce | Cosa si sceglie | Cosa deve esserci per rilasciarla |
| --- | --- | --- |
| Dichiarazione di conformità | Impianto: idrico, elettrico, termico, condizionamento o gas. Sullo stesso lavoro se ne aggiungono quante servono | Verificato se il proprietario è diverso dal cliente; informazioni sullo stabile; piantine o disegno dello stabile |
| Libretto di impianto | | Niente in particolare. Se il cliente non lo ha più va rifatto, a pagamento: aggiungilo agli extra |
| Iscrizione al CURMIT | Generatore: caldaia o pompa di calore | Matricola; modello; PDR per la caldaia, POD per la pompa di calore |
| F-gas | | Foto dell'etichetta con matricola e quantità di gas, mandata dal tecnico |
| Estensione della garanzia | Prodotto: caldaia o condizionatore | Si segna quando la pratica è caricata sul portale dell'estensione |

Ogni voce mostra la sua situazione:

| Situazione | Quando |
| --- | --- |
| Mancano dati | Manca la scelta (impianto, generatore o prodotto) o almeno una spunta: sotto c'è l'elenco di cosa manca |
| Pronta da rilasciare | C'è tutto, ma non è ancora rilasciata. Per la garanzia: "Da caricare sul portale" |
| Rilasciata, Consegnata | Lo stato scelto a mano. Per la garanzia: "Caricata sul portale" |

Ogni voce ha anche il campo **Link al file**, dove incollare il link del documento su Drive (per esempio la dichiarazione firmata): si salva uscendo dal campo e compare **Apri il file**.

La schermata **Certificazioni** del menu mostra quelle di tutti i lavori, con cosa manca e i pulsanti per segnarle rilasciate o consegnate insieme: vedi [Da fatturare, fatture e certificazioni](08-fatture-e-certificazioni.md). Nell'elenco dei lavori i controlli "Certificazioni e pratiche aperte" e "Pratiche con dati mancanti" le trovano lavoro per lavoro.

## Link e cartelle Drive

Tutti i link del lavoro su Google Drive, ognuno con il suo titolo: la cartella del cantiere, le foto, il preventivo firmato, gli schemi. Si aggiungono con titolo, link e tipo. Il file resta su Drive: togliendo il link dall'app non si cancella niente.

## I controlli

I controlli segnalano i dati mancanti o che non tornano senza bloccare il lavoro dell'ufficio. Compaiono in arancione in cima alla scheda e si filtrano dall'elenco.

| Controllo | Quando compare |
| --- | --- |
| Senza indirizzo dei lavori | Manca la via |
| Senza comune dei lavori | Manca il comune |
| A preventivo senza importo | Lavoro a preventivo, già accettato o oltre, senza l'importo del preventivo |
| Date da controllare | La fine è prima dell'inizio, oppure il lavoro è chiuso, fatturato o incassato senza data di fine |
| Cliente archiviato | Il cliente è stato archiviato in Clienti |
| Certificazioni e pratiche aperte | Almeno una certificazione o pratica non è ancora rilasciata, consegnata o caricata |
| Pratiche con dati mancanti | Almeno una certificazione o pratica aperta ha dati mancanti |

## Eliminare un lavoro

**Elimina** in alto nella scheda cancella il lavoro con le sue certificazioni, pratiche e link, dopo una conferma. Serve per i doppioni e gli errori: un lavoro con rapportini, ore, extra, materiali o fatture collegati non si elimina. Se non serve più, cambia lo stato.

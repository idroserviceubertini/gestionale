# Cantieri e interventi

La schermata **Cantieri e interventi** raccoglie tutti i lavori di Idroservice. Un cantiere dura nel tempo, un intervento di solito si chiude in un giorno. Entrambi hanno un numero, un committente, il luogo dei lavori e uno stato, e sono il punto a cui si collegano rapportini, ore, materiali, extra, certificazioni e fatture.

## Il numero del lavoro

Ogni lavoro riceve un numero quando si salva la prima volta, per esempio **2026/014**. Cantieri e interventi usano un solo contatore, che riparte da 001 ogni anno. Dopo 999 lavori nello stesso anno il numero cresce di cifre (2026/1000). L'anno è quello della data di inizio, se c'è già quando si crea il lavoro, altrimenti l'anno in corso.

Il numero non si cambia e non si riusa: se un lavoro viene eliminato, il suo numero resta un buco nella sequenza.

## L'elenco

- **Cerca**: trova i lavori per numero, titolo, committente, cliente finale, via, comune, nomi scritti sui rapportini e descrizione. Il numero si cerca come lo si scrive: "2026/14" trova 2026/014. Più parole restringono la ricerca.
- **Tipo**: solo cantieri o solo interventi.
- **Stato**: uno stato preciso, oppure "Aperti" per tutti i lavori da sopralluogo a sospeso.
- **Controlli**: i lavori con qualcosa da sistemare (vedi sotto).
- **Ordinare**: un clic sul titolo di una colonna ordina per quella colonna, un secondo clic inverte l'ordine. Di partenza l'elenco va dal numero più recente.

Sotto il titolo di ogni lavoro compaiono in arancione i controlli che non tornano; sotto lo stato, quante certificazioni sono ancora da fare. Ricerca, filtri e ordine restano nell'indirizzo della pagina, come nell'elenco dei clienti.

Dalla scheda di un cliente, **Apri nell'elenco dei lavori** mostra solo i lavori di quel cliente, come committente o come cliente finale. **Mostra tutti i clienti** toglie il filtro.

## Nuovo lavoro

Si crea con **Nuovo cantiere** o **Nuovo intervento** dall'elenco, oppure con **Nuovo lavoro** dalla scheda di un cliente, che porta il committente già scelto. Il tipo si cambia anche dopo.

Quando scegli il committente, se ha già lavori aperti l'app li elenca in alto: spesso il lavoro c'è già e conviene aprirlo invece di crearne un doppione.

Lo stato di partenza dipende da come nasce il lavoro:

| Come nasce | Cantiere | Intervento |
| --- | --- | --- |
| Creato a mano dall'ufficio | Sopralluogo | In corso |
| Dal caricamento di un rapportino (fase 2) | In corso | Chiuso |

## La scheda del lavoro

| Parte | Cosa contiene |
| --- | --- |
| Dati principali | Tipo, stato, titolo, committente e cliente finale |
| Luogo dei lavori | Via e numero civico, comune, provincia. **Uguale a** copia l'indirizzo del cliente finale, se c'è, altrimenti del committente |
| Come si fattura | A consuntivo o a preventivo, con l'importo del preventivo |
| Date | Inizio e fine |
| Descrizione e note | Testo libero e link alla cartella Drive del lavoro |
| Riconoscimento sui rapportini | Come gli operai scrivono questo lavoro sui rapportini |
| Campi personalizzati | I campi aggiunti dall'ufficio in Impostazioni, se ce ne sono |

Sotto la scheda, per i lavori già salvati, ci sono **Extra**, **Certificazioni** e **Documenti**.

### Committente e cliente finale

Il **committente** è chi paga il lavoro ed è obbligatorio. Il **cliente finale** si compila solo quando il committente è un'altra azienda, per esempio un'impresa edile che passa il lavoro a Idroservice: lì si indica il privato presso cui si lavora. Il lavoro compare nella scheda di entrambi.

Entrambi si scelgono dall'anagrafica clienti, cercando per nome, comune, partita IVA o codice Levante. Se il cliente non c'è, crealo da **Clienti** (il link si apre in un'altra scheda del browser, così non perdi il lavoro che stai scrivendo) e poi cercalo di nuovo.

### Come si fattura

| Modalità | Cosa si fattura |
| --- | --- |
| A consuntivo | Ore e materiali voce per voce, più gli eventuali extra |
| A preventivo | L'importo del preventivo, IVA esclusa, più gli extra fuori preventivo. Ore e materiali dei rapportini servono per presenze e magazzino |

Se l'importo del preventivo non è ancora noto, il lavoro si salva lo stesso e resta tra i controlli finché non lo inserisci.

### L'indirizzo dei lavori

L'indirizzo dei lavori si scrive sempre, anche quando è uguale a quello del committente. Su un lavoro nuovo, se manca, il primo **Salva** lo chiede; premendo di nuovo **Salva** il lavoro si salva comunque e resta tra i controlli finché non lo completi.

### Riconoscimento sui rapportini

Gli operai non scrivono sempre il cliente come è in anagrafica: sullo stesso cantiere si trovano "Serena Tesori", "Serena (Edil 2)", "Serena / Edildue". In questo campo scrivi un nome per riga, così la lettura dei rapportini (fase 2) riconosce il lavoro anche quando il nome scritto è diverso.

## Extra

Gli extra sono importi in più rispetto a ore, materiali o preventivo: per esempio "Radiatori al primo piano, 5 pezzi, 400,00". Ogni extra ha data, descrizione e importo IVA esclusa. In fondo c'è il totale. Dalla fase 2 gli extra arriveranno anche dai rapportini e si riconosceranno dalla scritta "Dal rapportino": quelli non si eliminano da qui.

## Certificazioni

Si segnano le certificazioni che il lavoro richiede: dichiarazione di conformità, libretto di impianto, iscrizione al CURMIT, F-gas. Ognuna nasce "Da fare" e passa a "Fatta" e "Consegnata", con la data. Per una sostituzione di caldaia di solito servono dichiarazione di conformità, libretto di impianto e iscrizione al CURMIT. Se il cliente non ha più il libretto e va rifatto, il lavoro è a pagamento: aggiungilo agli extra.

La schermata **Certificazioni** con tutte quelle ancora da fare arriva nella fase 2; intanto il controllo "Certificazioni da fare" nell'elenco dei lavori le trova.

## Documenti

Link ai file del lavoro su Google Drive: preventivi, foto, schemi, libretti, documenti di sicurezza. Il file resta su Drive: togliendo il link dall'app non si cancella niente.

## I controlli

I controlli segnalano i dati mancanti o che non tornano senza bloccare il lavoro dell'ufficio. Compaiono in arancione in cima alla scheda e si filtrano dall'elenco.

| Controllo | Quando compare |
| --- | --- |
| Senza indirizzo dei lavori | Manca la via |
| Senza comune dei lavori | Manca il comune |
| A preventivo senza importo | Lavoro a preventivo, già accettato o oltre, senza l'importo del preventivo |
| Date da controllare | La fine è prima dell'inizio, oppure il lavoro è chiuso, fatturato o incassato senza data di fine |
| Committente archiviato | Il committente è stato archiviato in Clienti |
| Certificazioni da fare | Almeno una certificazione è ancora "Da fare" |

## Eliminare un lavoro

**Elimina** in alto nella scheda cancella il lavoro con le sue certificazioni e i suoi documenti, dopo una conferma. Serve per i doppioni e gli errori: un lavoro con rapportini, ore, extra, materiali o fatture collegati non si elimina. Se non serve più, cambia lo stato.

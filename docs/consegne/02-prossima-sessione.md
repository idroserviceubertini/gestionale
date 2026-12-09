# Prossima sessione: la fase 2

Questa pagina dice da dove si riparte. Si aggiorna alla fine di ogni sessione di sviluppo.

Dal 4 dicembre 2026 si lavora con l'account Claude di Idroservice. Il magazzino (versione 0.5.0, pull request #8 e #9) è online dal 5 dicembre; il progetto di bolle e fatture è in [progetto/bolle-e-fatture.md](../../progetto/bolle-e-fatture.md). Il 7 dicembre è stato fatto il primo blocco della fase 2 (versione 0.6.0, pull request #12, provata da Manu e unita in `main` lo stesso giorno, quindi online): rapportino inserito a mano, ore alle persone con quelle d'ufficio, conti del lavoro. Il 9 dicembre il secondo blocco (versione 0.7.0, pull request nel ramo `claude/project-thread-nj1ea0`): rapportino letto dalle foto con Claude e verificato accanto alla foto.

## Fatto il 9 dicembre 2026: fase 2, secondo blocco

- **Nuovo da foto** ([Rapportini](../uso/07-rapportini.md)): foto o PDF delle facciate di un rapportino, ridotte nel browser (1600 px, circa 250 KB, pagine dei PDF con pdfjs-dist), caricate nel bucket `rapportini` e lette dalla Edge Function `leggi-rapportino` con Claude (structured outputs, campi del modulo approvato). Il rapportino nasce Da verificare; la scheda si compila dalla lettura con le foto accanto (zoom), l'elenco "Da controllare sulla foto" nell'ordine del modulo e i campi evidenziati finché non si correggono. Operai riconosciuti dai soprannomi, con "Ricorda come soprannome" quando l'ufficio sceglie a mano; articoli proposti per somiglianza ("Forse:"); righe con la freccia verso un fornitore segnalate ("Con la bolla di ...", rischio di contare due volte la bolla); avvisi per date di oltre due mesi fa e per materiali sui lavori a preventivo. "Rileggi le foto" con un modello a scelta; filtro Da verificare nell'elenco.
- **Impostazioni**: modello di lettura (Haiku 5.5, Sonnet 5.5 di partenza, Opus 5.5) e spazio occupato dalle foto rispetto a 1 GB del piano gratuito.
- **Database**: migrazione `rapportini_foto_lettura` (più foto per rapportino, modello, limiti del bucket, `spazio_foto_rapportini`), applicata dal connettore. Edge Function `leggi-rapportino` pubblicata su Supabase (versione 2, `verify_jwt` attivo): vale già anche per l'app online, che però non la chiama finché la pull request non è unita.
- **Console Anthropic**: organizzazione Idroservice con crediti, area di lavoro "Gestionale" (regione Stati Uniti, l'unica proposta), chiave senza scadenza salvata da Manu nel segreto `ANTHROPIC_API_KEY` di Supabase il 9 dicembre. Consigliato un limite di spesa mensile sull'area di lavoro.
- Interfaccia provata in un browser con dati simulati e i PDF di prova veri (elenco, Nuovo da foto, scheda con lettura finta, telefono, Impostazioni): la lettura vera con Claude non si è potuta provare da qui (la sessione non raggiunge Supabase), va provata nell'anteprima.
- **Da fare subito**: Manu prova la lettura nell'anteprima sui 3 rapportini di prova (`rapportini/prove/` nei file del progetto) e confronta i modelli con "Rileggi le foto"; poi si decide il modello di base. Se la funzione risponde "Invalid JWT", va ripubblicata con `verify_jwt` spento (il controllo resta nelle regole del database).
- **Lasciato fuori**: foto delle bolle verso Da abbinare (prossima pull request, stessa funzione); colonna `rapportini.foto_path` da togliere; controllo dei doppi scarichi tra rapportino e terminale Zebra nei lavori a preventivo (fase 3).

## Fatto il 9 dicembre 2026: riepilogo degli extra per il cliente

- **Scheda del lavoro, sezione Extra**: pulsante **Riepilogo per il cliente** (richiesta di Manu: il cliente chiede dove sono finiti i soldi fuori preventivo). Caselle su ogni extra, periodo e provenienza (rapportini o a mano) che spuntano in un colpo, scelta di cosa mostrare (data, quantità con ore e operai, prezzi e tariffe, rapportino di riferimento, preventivo con totale), anteprima del testo. Tre uscite: Gmail con destinatario (mail della scheda cliente), oggetto e testo già scritti; stampa A4 da salvare in PDF; copia del testo. Importi sempre IVA esclusa, scritto nel riepilogo. Pull request separata da quella della lettura con l'IA. Guida in [Cantieri e interventi](../uso/04-lavori.md).
- Codice: `src/lib/esportaExtra.ts` (testo, dettaglio, link Gmail) e `src/componenti/EsportaExtra.tsx` (pannello e foglio da stampare). Nessuna migrazione.
- Limiti: il link di Gmail non porta allegati, quindi il PDF si allega a mano; oltre circa 7.000 caratteri il testo si copia e si incolla. Gmail si apre con l'account Google predefinito del browser.
- Provato in un browser con dati simulati (pannello, testo, link di Gmail, foglio stampato): mai con dati veri.

## Fatto il 7 dicembre 2026: fase 2, primo blocco

- **Rapportini** (nuova schermata, [Rapportini](../uso/07-rapportini.md)): elenco con ricerca, tipo, mese e controllo dei materiali senza prezzo; scheda con i campi del modulo approvato, fronte e retro. Squadra con entrata, pausa e uscita e ore calcolate; lavoro proposto dal cliente e dalla via scritti (anche dai nomi già usati sui rapportini) o cercato, oppure creato dalla scheda; nome scritto sul foglio da ricordare tra i nomi del lavoro; stato scritto dal tecnico proposto come stato del lavoro; materiali cercati tra gli articoli con il prezzo di vendita, o voci libere; extra con quantità, prezzo, ore e operai; conti del rapportino; avviso se c'è già un rapportino dello stesso giorno per lo stesso lavoro (secondo foglio); "Salva e inserisci il prossimo". Tipo magazzino: ore interne senza lavoro, materiali ed extra.
- **Ore** (nuova scheda in Ore e personale, [Personale](../uso/05-personale.md)): ore d'ufficio per persona e giorno come quantità, con modifica ed eliminazione (richiesta di Manu: sapere a fine anno quante ore costa l'ufficio); riepilogo del periodo per persona (lavori, magazzino, ufficio); ufficio mese per mese; giorno per giorno di una persona con i link ai rapportini. Pulsante Ore nella scheda della persona.
- **Scheda del lavoro**: sezione Rapportini con squadra, ore, valore delle ore, materiali ed extra e Nuovo rapportino; gli extra dei rapportini hanno il link al rapportino.
- **Database**: migrazione `rapportini_ore` (vedi [Database](../tecnica/02-database.md)), applicata da Manu nello SQL Editor perché il connettore Supabase chiedeva una conferma che non arrivava. Funzione `salva_rapportino` provata sul database con una transazione annullata: ore con pausa e tariffa, materiale senza prezzo, extra a ore e a quantità, nome e stato del lavoro, modifica che rimpiazza le righe, magazzino senza lavoro, ore d'ufficio, vincolo orari o quantità, eliminazione.
- Interfaccia provata in un browser con dati simulati (elenco, scheda esistente e nuova, ricerca articoli, proposte del lavoro, ore, scheda del lavoro, telefono): mai con dati veri.
- **Correzioni dopo la prima prova di Manu** (stesso giorno, stessa pull request): dopo il salvataggio del rapportino la pagina torna in cima con l'esito e cosa manca, avvisi ripetuti accanto ai pulsanti ed errori in elenco; comune obbligatorio per i lavori (non sul rapportino); pulsante flottante per tornare in cima in tutte le pagine; selezione ed eliminazione di uno o più rapportini dall'elenco; "Inserisci ore d'ufficio" e "Ore d'ufficio inserite" al posto del titolo unico; campo degli extra sul fronte chiarito (solo descrizione).
- **Da provare con Simone e Martina** nell'app: inserire qualche rapportino vero, anche di magazzino, e qualche ora d'ufficio, e controllare i conti nella scheda del lavoro.
- **Lasciato fuori**: costo in euro dell'ufficio (servirebbe un costo orario per persona, da decidere); stampa del modulo dall'app; export mensile delle ore (blocco 3); lettura con l'IA (blocco 2).

## Preparato dal 5 al 7 dicembre 2026 (senza codice)

- **Piano della fase 2** in quattro blocchi: 1) rapportino inserito a mano con squadra e orari, ore alle persone e conti del lavoro, che funziona anche senza IA; 2) foto e lettura con l'IA, poi con lo stesso sistema le foto delle bolle verso Da abbinare; 3) attività interne ed export mensile delle ore; 4) da fatturare, registro di fatture emesse e incassi, certificazioni. Le tabelle `rapportini`, `ore`, `rapportini_materiali`, `voci_extra` e `fatture` ci sono già dallo schema iniziale.
- **Modulo cartaceo nuovo** approvato da Manu e Simone il 7 dicembre (manca il parere di Francesco): campi in [progetto/rapportini.md](../../progetto/rapportini.md), sorgente in [progetto/modulo-rapportino.html](../../progetto/modulo-rapportino.html). La schermata di inserimento e la lettura con l'IA devono seguire esattamente questi campi. Il modulo andrà anche reso stampabile dall'app.
- **Ore di magazzino**: i tecnici scrivono un rapportino con cliente "Magazzino" (casella Tipo); l'app le registra come attività interna, non fatturabile. Le ore d'ufficio si decidono nel blocco 3.
- **Excel delle ore di Martina** descritto in [progetto/ore.md](../../progetto/ore.md), con le domande per lei: l'export mensile deve rifare la stessa griglia con straordinari e buoni pasto calcolati.
- **API di Claude**: si paga a parte rispetto all'abbonamento. Manu sta creando la Console come organizzazione Idroservice s.r.l.; si comprano pochi crediti prepagati. La chiave andrà nei segreti delle Edge Functions di Supabase.
- **Database ripulito il 7 dicembre** per rifare le prove: cancellati bolle, righe, Da abbinare, movimenti, codici fornitore e i 31 articoli creati nelle prove (copia nello schema `backup_prove`, eliminabile a prove finite). I nuovi articoli partono da 12973731. I costi di 3 articoli di Levante cambiati dalla fattura di prova sono rimasti. Le query che cancellano dati, lanciate dal connettore Supabase, chiedono una conferma che non arriva: si danno a Manu da incollare nello SQL Editor.
- **Richieste per dopo** in fondo a [progetto/requisiti.md](../../progetto/requisiti.md): etichette stampate, cruscotto dei fornitori, fatture in ingresso con pagamenti e previsione di spesa.

## Fatto il 5 dicembre 2026

- **Bolla e fattura separate.** Carica bolle e fatture chiede prima cosa contiene il file. Bolle: carica solo le quantità, in magazzino o sul cantiere; il costo, di solito assente, resta sulla riga. Fattura: aggiorna solo i costi (documento più recente, prezzo più alto), non crea bolle e non tocca le quantità.
- **Niente articoli creati da soli.** Le righe non riconosciute vanno nella coda **Da abbinare** (quarta scheda del Magazzino, con il numero): articoli proposti (stesso codice presso un altro fornitore, stessa descrizione, codice nella descrizione, descrizione simile), ricerca, "Crea articolo nuovo" con codice automatico, "Scarta". Abbinando si impara il codice fornitore, si abbinano anche le righe uguali e le righe di bolla entrano in giacenza o sul lavoro.
- **Dopo la prima prova di Manu** (stesso giorno): nell'anteprima del carico il filtro "Solo righe da controllare" comprende anche le righe da abbinare (prima le nascondeva e l'elenco restava vuoto); in Da abbinare la proposta forte si vede già nell'elenco, e creazione o scarto si fanno in blocco con conferma (la casella dell'intestazione sceglie solo le righe senza proposta forte, punteggio 70 o più, per non creare doppioni), con le etichette da stampare alla fine. Migrazione `crea_articoli_da_righe`, provata con una transazione annullata e la sequenza dei codici riportata dov'era.
- **Guida**: casella di ricerca che mostra solo le sezioni con le parole cercate, con un estratto, e link diretti a ogni titolo (ancore come su GitHub). Logica in `src/lib/ricercaGuida.ts`.
- **Per tutta l'app**: colonna # negli elenchi; controlli degli elenchi fissi in cima in versione ridotta quando si scorre (componente `ControlliElenco`, solo sul computer); menu laterale riducibile alle icone con transizione, scelta salvata nel browser.
- **Database**: migrazione `carico_bolle_coda` con `righe_da_abbinare`, `bolle_righe.costo_unitario` facoltativo e le funzioni `registra_carichi` (tutto in una transazione: prima le scritture erano separate e un errore a metà lasciava dati parziali), `abbina_riga`, `crea_articolo_da_riga`. Provata sul database con una transazione annullata: carico, coda, abbinamento con costo dalla fattura, creazione, bolla doppia bloccata. Un numero della sequenza dei codici articolo è stato consumato dalla prova (le sequenze non tornano indietro): nessun effetto pratico.
- Interfaccia provata in un browser con dati simulati (bolle, fattura, coda, creazione in blocco, elenco di 60 articoli, menu ridotto, telefono): mai con dati veri.
- Guida (pagina Magazzino) aggiornata, con le istruzioni per l'IA per bolle (foto) e fatture (XML).

## Dove siamo (4 dicembre 2026)

Fase 1 chiusa con la quinta sessione: versione 0.5.0. Oltre ad accesso, Home, Clienti, Cantieri e interventi, Ore e personale, Impostazioni e Guida funziona il **Magazzino**, descritto in [Magazzino](../uso/06-magazzino.md):

- **Articoli**: materiali e lavorazioni con il codice dell'etichetta; costo netto, ricarico e prezzo di vendita collegati (si salvano costo e ricarico a 4 decimali, il prezzo si calcola in `v_articoli`); marca, fornitore abituale, ubicazione e scorta minima; controlli; modifiche in blocco di ricarico, fornitore e stato; giacenza calcolata, inventario dalla scheda e storico dei movimenti.
- **Export e import in Excel**: fa fede il codice; anteprima con i cambiamenti importanti (descrizione, tipo, unità, stato, costo o prezzo oltre il 20%); colonna "Giacenza contata" per l'inventario; riconosce l'esportazione di Levante salvata come .xlsx.
- **Attrezzature**: singole o gruppi di attrezzi con un solo codice e l'elenco del contenuto, codice automatico ATT0001, uscite e rientri registrati a mano dall'ufficio con persona e lavoro.
- **Fornitori**: elenco e scheda, disattivazione, nome unico.
- **Codici fornitore**: ogni articolo ha il suo codice interno e uno o più codici per fornitore (per EDIF con la marca); si gestiscono dalla scheda, dall'import e si imparano caricando le bolle. Gli articoli nuovi senza codice prendono il numero di 8 cifre che segue quelli di Levante (dal 12973698).
- **Carica bolle**: il foglio "Carichi" dell'export, compilato a mano o con l'IA dalla fattura elettronica, carica bolle in magazzino o sui lavori, crea gli articoli nuovi, aggiorna costi e codici fornitore. Ogni bolla si carica una volta sola.
- **Etichette**: stampa con codice a barre Code 128 per Dymo LabelWriter 550, rotolo 99012 (89 x 36 mm), dalla scheda di articoli e attrezzature e dall'elenco degli articoli.
- **Database**: migrazioni `articoli_magazzino` e `codici_fornitore` (vedi [Database](../tecnica/02-database.md)).
- Corretto un blocco della CSP: l'export di oltre mille articoli restava fermo senza errori perché la libreria Excel usa un worker per i file sopra i 160 kB.

Dati di prova dall'esportazione di Levante del 4 dicembre 2026. Già nel database: 9 fornitori (EDIF, con partita IVA e telefono dalla fattura 956010; AEF, Cardinale, Unicom, Imeter, Arbo, Cambielli, Pesaresi, CM Clima) e 2 attrezzature (pressatrice Pressgun e Powerclear, che in Levante erano articoli a costo zero). Gli articoli di Levante sono stati importati da Manu con l'import dell'app: 1.064 (non "RL", senza descrizione), con 2 lavorazioni (i carotaggi) e 27 senza unità di misura messi a pz con una nota; il ricarico predefinito è al 35% ed è stato applicato a quasi tutti. Il fornitore abituale è assegnato dal prefisso del codice solo dove è certo: AEF, EDI (EDIF), CAR (Cardinale), PES (Pesaresi), ARB (Arbo), CMC (CM Clima). La giacenza di Levante non si importa: 217 articoli erano in negativo, si parte dall'inventario fisico. I costi sono quelli di Levante, alcuni fermi al 2020-2023: si aggiornano alla configurazione finale.

## Decisioni della sessione del 4 dicembre

- Idroservice parte dal costo netto pagato al fornitore e applica un ricarico; lo sconto sul listino non si usa. Fa fede il costo netto dell'articolo, l'ultimo pagato, non la media tra i fornitori prevista nel documento mastro.
- Costo, ricarico e prezzo di vendita si aggiornano a vicenda: cambiando il prezzo si ricalcola il ricarico, cambiando il ricarico il prezzo, cambiando il costo il prezzo segue con lo stesso ricarico. Il ricarico si decide per singolo articolo.
- Export e reimport del magazzino in Excel, con il codice come chiave anche se cambia il nome, e segnalazione dei cambiamenti importanti.
- Le lavorazioni (per esempio i carotaggi) sono articoli che si fatturano ma non hanno giacenza.
- Le attrezzature speciali stanno in magazzino a costo zero, non vanno in fattura e servono a sapere chi le prende, quando e per quale lavoro. Un gruppo di attrezzi che esce insieme ha un solo codice.
- Un codice indica una sola cosa tra articoli e attrezzature.
- Un articolo ha un solo codice interno e uno o più codici fornitore: lo stesso materiale comprato da più fornitori resta un articolo.
- Gli articoli nuovi che arrivano da una fattura prendono il codice dall'app, con il numero di 8 cifre che segue quelli di Levante.
- Quantità: le carica la fattura, una volta sola per ogni DDT. Sostituita il 5 dicembre: la bolla è l'unica fonte delle quantità, la fattura dei costi.
- Costo d'acquisto: se nello stesso documento lo stesso articolo ha prezzi diversi, vale il più alto.
- Etichette: Dymo LabelWriter 550, rotolo 36 x 89 mm. Numero piccolo sulle etichette e fornitore dei codici di 8 cifre non interessano; niente regole fisse di ricarico per ora.
- La lettura diretta del file XML nell'app resta alla fase 3; intanto si usa il foglio Carichi, anche con l'IA.
- Fase 3: i costi si aggiornano caricando il file XML della fattura elettronica del fornitore (non il file dei metadati `_MT_` e non il PDF). Provato su una fattura EDIF di ottobre 2026 (186 righe): prezzi netti già scontati; niente campo CodiceArticolo, il codice sta nella descrizione a colonne fisse (6 caratteri di marca, 16 di codice, poi la descrizione); righe di trasporto, spese d'incasso e RAEE da saltare; resi con prezzo negativo; lo stesso articolo a prezzi diversi nello stesso mese (vale il più alto); 39 bolle, quasi tutte con un riferimento d'ordine che spesso è il cantiere ("CANTIERE MATELICA", "VIA ZARA"); il fornitore si riconosce dalla partita IVA. Solo 2 codici su 145 coincidono con quelli delle etichette: serve una tabella dei codici dei fornitori per articolo, che l'ufficio abbina una volta e l'app ricorda.

## Anagrafica articoli: cosa resta

Decisioni prese da Manu il 4 dicembre 2026 in una chat parallela ("Abbinamento fattura XML e articoli"), dopo aver provato l'abbinamento di 4 fatture EDIF con i 1.065 articoli di Levante: pochissimi articoli riconosciuti, perché ogni fornitore chiama lo stesso materiale con codici e descrizioni diversi. Il punto 3 è fatto dal 5 dicembre; gli altri restano da fare dopo l'unione della pull request #8.

1. **Un articolo interno, tanti codici fornitore.** Fatto con `articoli_codici_fornitore`. Mancano, previsti nella proposta: descrizione del fornitore, unità di misura del fornitore e fattore di conversione, ultimo prezzo e data dell'ultimo acquisto.
2. **Il codice produttore fa da ponte tra fornitori.** Per ogni articolo una o più coppie marca + codice produttore (per esempio Gewiss 20503), uguali da qualsiasi distributore: servono a riconoscere l'articolo anche nella prima fattura di un fornitore nuovo. Da fare: tabella `codici_produttore`.
3. **L'import non crea mai articoli da solo.** Le righe non riconosciute vanno in una coda "da abbinare": l'app propone i candidati e chi carica sceglie "è questo articolo" oppure "crea nuovo" (con il codice automatico). La scelta si salva nei codici fornitore e la volta dopo l'abbinamento è automatico. **Fatto il 5 dicembre** (tabella `righe_da_abbinare`, schermata Da abbinare).
4. **Funzione "unisci articoli".** Un doppione si unisce all'articolo giusto: movimenti, bolle, codici fornitore e codici produttore passano sull'articolo che resta.
5. **Articoli generici** ("Interruttore bipolare 16A", "Cavo FS17 1,5 blu"), così marche diverse dello stesso materiale stanno sullo stesso articolo. Un materiale con nome proprio (un modello di caldaia o di climatizzatore) si valuta caso per caso, ma resta un articolo generico con il modello nel nome. Marca e codice produttore stanno nelle tabelle dei codici, non sull'articolo (oggi `articoli.marca` esiste: da rivedere).

Ordine di abbinamento proposto: fornitore + codice fornitore già noto (automatico); marca + codice produttore noto (automatico, da segnalare per un controllo); codice produttore trovato nella descrizione di un articolo di Levante (solo proposta: nei test dava falsi positivi, per esempio il plenum "X DAIKIN FBA50A9" scambiato per l'unità FBA50A9); descrizione identica dopo aver normalizzato spazi e il prefisso "TH/" (proposta); descrizioni simili solo per ordinare i candidati, mai automatico. Prima dell'avvio conviene far passare qualche mese di fatture dei fornitori principali dalla coda di revisione, per avere un'anagrafica mappata e senza doppioni.

## Come si riparte

1. Collegare alla sessione il repository GitHub `idroserviceubertini/gestionale` e leggere `CLAUDE.md`, questa guida e `progetto/README.md`.
2. Prima le correzioni dalle prove di Manu, Simone e Martina, se ce ne sono (segnalazioni nel Notion), e l'esito del confronto dei modelli. Poi un ramo nuovo da `main` per le foto delle bolle verso Da abbinare, riusando la lettura con Claude (`supabase/functions/leggi-rapportino` come modello), poi il blocco 3 (attività interne ed export mensile delle ore).
3. Il database si raggiunge con il connettore Supabase (progetto `sdclptqtaxwvmwtcmutn`), la pubblicazione è automatica dopo il merge. Se il connettore chiede una conferma che non arriva (succede con le migrazioni che tolgono vincoli e con le cancellazioni), si prepara uno script con begin, la migrazione, l'inserimento in `supabase_migrations.schema_migrations` e commit, da incollare nello SQL Editor.
4. La lettura con l'IA usa i crediti della Console Anthropic (organizzazione Idroservice, area di lavoro Gestionale): se finiscono, la scheda lo dice e si ricaricano dalla Console. Le Edge Functions si pubblicano a parte, vedi [Sviluppo](../tecnica/04-sviluppo.md).

## Obiettivo della fase 2

Rapportini fotografati e letti con l'IA, verifica dell'ufficio con foto e dati affiancati, ore per persona e giornata, materiali ed extra sul lavoro, consuntivo e da fatturare. Il piano di dettaglio della fase è in `progetto/fasi.md` e `progetto/requisiti.md`.

## Da ricordare per i rapportini

Emerso dagli 8 rapportini del cantiere Tesori e dall'intervento Sestilli:

- Il cliente si scrive in molti modi ("Serena Tesori", "Serena (Edil 2)", "Serena / Edildue", "Edil No Problem", "Tosori" a matita): la lettura propone il lavoro aperto del cliente e usa `lavori.nomi_rapportini`. Quando l'ufficio conferma un abbinamento con un nome nuovo, il nome si aggiunge al lavoro.
- La via spesso manca o contiene il comune ("via Sirolo"): se il cliente ha un solo lavoro aperto in quel comune, l'app lo propone anche senza via.
- Date incomplete ("23/11/20") o con cifre ripassate: anno dal contesto, avviso se la data cade fuori dal periodo del lavoro o nel futuro.
- Orari e totali corretti a penna: l'app ricalcola ore e importi e segnala se non coincidono con quelli scritti.
- Extra scritti in tre modi (nelle note, cerchiati a margine, evidenziati sotto il riquadro) e a volte parziali, per esempio "4 ore per 2 operai" su 8,5 ore a testa.
- Nella verifica del rapportino serve poter indicare o correggere se il lavoro è a preventivo o a consuntivo. A preventivo il rapportino arriva spesso senza materiali (sparati con la pistola) e ogni riga di ore o materiali si può segnare come extra; a consuntivo ore e materiali si fatturano voce per voce.
- Dal rapportino nasce il lavoro se non esiste: cantiere "in corso", intervento "chiuso".
- I materiali possono essere molti (22 righe sull'intervento Sestilli): il modulo nuovo ne ha 18 sul retro; se non bastano si usa un secondo modulo con stessa data e stesso cliente (deciso il 07/12). Nell'app i due fogli sono un solo rapportino: l'inserimento a mano deve permettere di aggiungere righe a un rapportino già salvato e la lettura con l'IA deve accettare più foto per lo stesso rapportino.
- Le ore vanno a una persona del personale: la lettura cerca il nome scritto tra i soprannomi (`personale_alias`), poi tra nomi e cognomi. Se non trova nessuno o trova più persone, propone e chiede conferma; quando l'ufficio abbina un nome nuovo, l'app propone di aggiungerlo ai soprannomi di quella persona.
- Le ore di Martina, quando si registreranno, sono di ufficio e non vanno sui cantieri.
- Materiali dei rapportini: la lettura cerca l'articolo per codice, poi per descrizione e marca ("5 valvole RBM 3/8"); se non lo trova propone una voce libera con prezzo a mano, che l'ufficio può trasformare in articolo. Il prezzo di vendita si copia sulla riga al momento della conferma.

## Lasciato aperto

- Bolle e fatture (vedi [progetto/bolle-e-fatture.md](../../progetto/bolle-e-fatture.md)): da chiedere a Simone se i fornitori principali mandano il DDT in PDF, dopo quanto rientrano le bolle dal cantiere e da quale programma di contabilità si scaricano gli XML. Da fare: fattore di conversione per le confezioni, scarico dei resi al fornitore, elenco "DDT in fattura che non trovo tra le bolle" se servirà.
- Etichette: va fatta una stampa di prova sulla Dymo (impostazioni nella [Guida](../uso/06-magazzino.md)) e controllato che il TC22 la legga.
- File Excel prodotto da Manu con lo script `abbina2.py` (articoli di Levante abbinati alle fatture EDIF in un'altra chat): se serve importarlo, va guardato il file e adattato al foglio Carichi.
- Fase 3 (confermato da Manu il 5 dicembre: non si anticipa): lettura diretta del file XML della fattura nell'app, con le regole già viste nello script di Manu: marca di 6 caratteri e codice tra 13 e 17, caratteri ½ ¼ ° scritti male (codifica CP437), prefisso numerico come "186 HIS", righe da escludere (spese, RAEE, CONAI), resi e omaggi (Natura N1).
- Fase 3: `movimenti_magazzino` oggi chiede un lavoro su ogni uscita; va ammesso lo scarico con il solo nome, da assegnare. Le uscite dal terminale copiano il prezzo di vendita da `v_articoli`: per questo il ruolo magazzino ora legge le impostazioni.
- Dati di prova da verificare, segnati nelle note: opzione scelta nell'offerta 189/2026 del cantiere Tesori (importo del preventivo vuoto), comune di via Appennini 3 (Sestilli), categorie di EDILDUE snc ed EDIL NO PROBLEM, soprannome di Cristiano Lillini, articoli senza unità di misura.
- Idea da valutare: poter segnare a mano un dato come incerto o da verificare (clienti, lavori, personale, articoli), con un controllo che li elenca.
- Advisor di sicurezza di Supabase "Leaked Password Protection Disabled": si attiva con il piano Pro (vedi [Database](../tecnica/02-database.md)).
- Colonna `lavori.numero`: il codice pubblicato non la legge più, ma la usano le viste `v_lavori_consuntivo` e `v_certificazioni_da_fare`. Per toglierla serve una migrazione che ricrei le due viste senza `numero`.
- Il pacchetto principale dell'app supera i 600 kB e la build lo segnala: quando servirà, le schermate meno usate si possono caricare solo quando si aprono, come già la Guida e gli import.

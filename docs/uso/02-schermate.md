# Le schermate e le fasi

Il menu a sinistra (su telefono si apre con il pulsante **Menu** in alto) ha le stesse voci del prototipo approvato da Francesco e Simone. Ogni schermata ha in alto a destra il pulsante **?**, che porta alla pagina di questa guida che la spiega.

Le schermate arrivano a fasi. Quelle non ancora pronte si aprono lo stesso e mostrano cosa faranno e in quale fase arrivano.

## Pronte

| Schermata | Cosa fa |
| --- | --- |
| Home | Saluto con la data, stato del collegamento al database con la tariffa oraria in uso, prossima sessione di sviluppo e avanzamento delle fasi |
| Clienti | Elenco con ricerca, filtri, controlli dei dati e ordinamento; scheda modificabile; nuovo cliente; archiviazione; import da Excel e CSV con anteprima; export in Excel. Tutto in [Clienti](03-clienti.md) |
| Impostazioni | Valori usati nei calcoli, modificabili: tariffa oraria, ricarico predefinito sugli articoli, anticipo degli avvisi di scadenza, da dove si prendono i materiali da fatturare. Da qui si cambia anche la password |
| Guida | Questa guida |

## Le Impostazioni

| Valore | Cosa fa |
| --- | --- |
| Tariffa oraria | Euro più IVA per ora di ogni operaio. Si copia su ogni riga di ore quando la si registra: se la cambi, le ore già registrate restano con la tariffa di allora |
| Ricarico predefinito | Percentuale applicata al costo degli articoli che non hanno un ricarico proprio. Lascialo vuoto finché non è deciso: nell'app risulta "Da decidere" |
| Anticipo degli avvisi | Quanti giorni prima di una scadenza arriva l'avviso, se la scadenza non ne ha uno suo |
| Materiali da fatturare | "Materiali del rapportino" finché il terminale TC22 non è in uso; "Magazzino" dalla fase 3, quando fanno fede uscite, rientri e bolle |

I numeri si scrivono con la virgola, per esempio 40,00. **Salva le impostazioni** si attiva quando cambi un valore.

## In arrivo

| Schermata | Cosa farà | Fase |
| --- | --- | --- |
| Cantieri e interventi | Stato del lavoro, committente e indirizzo dei lavori separati, lavori a ore e materiali o a corpo con il preventivo, campi personalizzati, certificazioni richieste e cartella Drive | 1, prossima sessione |
| Ore e personale | Anagrafica del personale con i soprannomi scritti sui rapportini. Poi le ore per operaio e giornata, con l'export mensile per il consulente paghe | Personale nella 1, ore nella 2 |
| Magazzino | Articoli con il codice delle etichette, costo medio tra i fornitori, ricarico e prezzo di vendita. Poi uscite e rientri dal terminale TC22, bolle dei fornitori e attrezzature | Articoli nella 1, movimenti nella 3 |
| Rapportini | Foto del rapportino, lettura con l'IA e verifica con foto e dati affiancati. Alla conferma le ore vanno al registro presenze e materiali ed extra al cantiere | 2 |
| Da fatturare | Per ogni cantiere e intervento: ore per la tariffa oraria, materiali, extra, già fatturato e residuo. Per i lavori a corpo, il confronto con il preventivo | 2 |
| Certificazioni | Dichiarazioni di conformità, F-gas e CURMIT ancora da fare o da consegnare, anche sui cantieri già incassati | 2 |
| Scadenze | Manutenzioni dei clienti, controlli F-gas, contratti di manutenzione, furgoni, tarature, garanzie e scadenze del personale, con avvisi via email e calendario Google | 4 |

## Le fasi

| Fase | Cosa contiene | Stato |
| --- | --- | --- |
| 0: preparazione | Account, hosting, struttura del database | Completata |
| 1: fondamenta | Accesso, clienti, cantieri e interventi, personale, articoli | In corso |
| 2: rapportini e ore | Lettura con IA, ore, consuntivo, da fatturare, fatture | Da iniziare |
| 3: magazzino | Terminale TC22, bolle dei fornitori, attrezzature | Da iniziare |
| 4: scadenze e personale | Avvisi, calendario Google, database del personale | Da iniziare |
| 5: integrazione e avvio | Import dei dati reali, inventario, prova con la carta | Da iniziare |

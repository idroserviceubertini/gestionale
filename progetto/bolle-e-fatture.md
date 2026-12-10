# Bolle e fatture

Parte del documento mastro (vedi [README](README.md)). Progetto del carico di bolle e fatture deciso con Manu il 5 dicembre 2026. Le decisioni sono in [decisioni.md](decisioni.md); come si usa oggi l'app è nella Guida, pagina Magazzino.

## Il processo di oggi

Il fornitore consegna in magazzino merce e bolla; la bolla finisce in una pila e in Levante non si aggiorna niente. Circa il 35% del materiale arriva direttamente in cantiere. Le bolle sono 2-10 a settimana, di solito senza prezzi; le fatture arrivano pochi giorni dopo e l'XML si scarica dal programma di contabilità.

## Il principio

La bolla è la prima cosa che arriva: si fotografa e la legge l'IA. La fattura arriva dopo e serve solo ad aggiornare i costi. La bolla carica le quantità, la fattura i costi, e non si toccano mai. A mano resta solo il controllo delle righe che l'app non riconosce.

## Il flusso

1. **Foto della bolla.** Chi riceve la merce la fotografa col telefono, oppure l'amministrazione scansiona la pila. Vanno bene tutte e due.
2. **Lettura con l'IA.** Fornitore, numero e data del DDT, riferimento d'ordine o cantiere, e per ogni riga codice fornitore, descrizione, unità e quantità. Dal 9 dicembre 2026 la fa l'app (Magazzino, Bolle da foto, Edge Function `leggi-bolla`); il foglio Carichi compilato da una chat resta per le fatture e come alternativa.
3. **Abbinamento automatico.** Codice fornitore già noto: riconosciuta. Altrimenti la riga va in **Da abbinare**, con gli articoli proposti.
4. **Verifica.** Si guardano solo le righe da abbinare: "è questo articolo", "crea nuovo" (codice automatico, poi etichetta) o "scarta". La scelta si salva nei codici fornitore.
5. **Fattura.** Aggiorna il costo degli articoli: documento più recente e, nello stesso documento, prezzo più alto. Le righe sconosciute vanno nella stessa coda. Dal 10 dicembre 2026 si carica il file XML della fattura elettronica direttamente nell'app, che controlla anche se le bolle citate sono state caricate.

Le prime settimane quasi tutte le righe saranno da abbinare. Per accelerare, prima dell'avvio si caricano come fattura gli ultimi mesi dei fornitori principali e se ne abbinano le righe: imparano i codici senza toccare le quantità.

## Casistiche

| Caso | Cosa fa l'app |
| --- | --- |
| Reintegro in magazzino | Le quantità entrano in giacenza |
| Merce consegnata in cantiere | Va sul lavoro, con il prezzo dall'ultimo costo noto |
| Merce per un cantiere consegnata in magazzino | Si carica in magazzino ed esce col TC22 |
| Bolla senza prezzi (il caso normale) | Solo quantità; il costo arriva dalla fattura |
| Confezioni (scatola da 10, rotolo da 100 m) contate in pezzi o metri | Da fare: fattore di conversione sul codice fornitore |
| Trasporto, imballo, RAEE, CONAI, spese | L'IA le salta; se arrivano, si scartano dalla coda |
| Consegna parziale o merce in arretrato | Si carica solo il consegnato |
| Quantità corretta a penna (merce mancante o rotta) | L'IA la segnala, l'ufficio conferma la quantità vera |
| Omaggi e sconto merce | Quantità sì, costo no |
| Resi al fornitore e note di credito | Righe negative saltate; lo scarico del reso è da fare |
| Bolla caricata due volte | Bloccata (fornitore, numero, data) |
| Fornitore nuovo | Va aggiunto all'elenco; in futuro riconosciuto dalla partita IVA |
| Articolo mai visto | Coda: "crea nuovo" con codice automatico ed etichetta |
| Stesso materiale da un altro fornitore | Proposto se ha lo stesso codice o descrizione simile; in futuro codice produttore |
| Foto illeggibile | Si rifà la foto o si completa a mano |
| Stesso articolo a prezzi diversi nello stesso documento | Vale il più alto |

## Ordine di lavoro

1. Fatto il 5 dicembre 2026, nella pull request #8: coda da abbinare, niente articoli creati da soli, scelta bolle o fattura, righe di bolla senza costo, registrazione in una sola transazione.
2. Fattore di conversione e unità del fornitore sui codici fornitore, codici produttore, unisci articoli.
3. Foto o PDF della bolla letti dall'IA nell'app, insieme alla lettura dei rapportini della fase 2. Fatto il 9 dicembre 2026 (versione 0.8.0): Magazzino, Bolle da foto.
4. XML della fattura letto direttamente nell'app (fase 3). Fatto il 10 dicembre 2026 (versione 0.11.0): Magazzino, Carica bolle e fatture, File XML della fattura elettronica; regole in [decisioni.md](decisioni.md).

## Da chiedere a Simone

Non bloccano: se i fornitori principali mandano il DDT anche in PDF (più affidabile della foto); dopo quanto le bolle consegnate in cantiere tornano in ufficio; il nome del programma di contabilità da cui si scaricano gli XML.

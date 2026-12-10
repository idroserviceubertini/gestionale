# Procedura: foglio Carichi compilato dall'IA

Parte del documento mastro (vedi [README](README.md)). Regole operative per la chat di Claude che compila il foglio **Carichi** a partire da una bolla o da una fattura (ordine di lavoro in [bolle-e-fatture.md](bolle-e-fatture.md)). Dal 9 dicembre 2026 le bolle si leggono anche nell'app, da Magazzino, Bolle da foto, con le stesse regole (istruzioni in `supabase/functions/leggi-bolla/prompt.ts`): dal 10 dicembre 2026 le fatture si caricano dal file XML nell'app (Fattura elettronica), con regole simili scritte nel codice (`src/lib/fatturaElettronica.ts`). Questa procedura resta per le fatture di cui c'è solo il PDF e per chi preferisce il foglio. Seguono il codice di `src/lib/importCarichi.ts` e la Guida, pagina Magazzino, sezione "Con l'IA": se cambiano, si aggiorna anche questo file.

## Cosa si riceve ogni volta

- Il file `.xlsx` scaricato con **Esporta** dall'elenco degli articoli, possibilmente appena scaricato (tutti gli articoli, senza filtri), così i codici fornitore sono aggiornati.
- La bolla (foto o PDF) oppure la fattura (file XML della fattura elettronica, quello senza `_MT_` nel nome; il PDF solo se l'XML non c'è).
- Se la merce è stata consegnata in cantiere e la bolla non lo dice, il numero del lavoro (per esempio 2026/007) o il nome del cantiere.

## Cosa si restituisce

- Lo stesso file con il foglio **Carichi** compilato, intestazioni invariate (Fornitore, Documento, Bolla n., Data bolla, Cantiere, Codice articolo, Codice fornitore, Descrizione, Unità di misura, Quantità, Costo unitario). Il foglio Articoli non si tocca. Se il foglio Carichi ha già righe, le nuove si aggiungono sotto.
- Nome del file: `carichi-<fornitore>-<numero bolla o fattura>.xlsx`.
- In chat, poche righe: se è da caricare come **Bolle** o come **Fattura**, quante righe sono state scritte e quante hanno il codice articolo, le righe saltate e perché, i dubbi da controllare (quantità corrette a penna, parti illeggibili, cantiere incerto, fornitore non presente nell'elenco).

## Regole per tutte e due

- Una riga del foglio per ogni riga del documento, senza sommare righe uguali.
- **Fornitore**: scritto come nell'elenco dei fornitori dell'app. I nomi si leggono dalle intestazioni "Codici …" del foglio Articoli (per esempio "Codici EDIF" vuol dire EDIF). Se il fornitore non c'è, si scrive il nome della bolla e si avvisa: va aggiunto all'elenco dei fornitori prima di caricare, altrimenti l'app dà errore. La partita IVA 02891490423 è di Idroservice (destinatario): non è mai quella del fornitore e non serve a riconoscerlo.
- **Data bolla**: nel formato 31/10/2026.
- **Codice fornitore** e **Descrizione**: come scritti sul documento. Per EDIF il codice fornitore è la marca seguita dal codice, per esempio `HIS 1234567`.
- **Unità di misura**: pz, m, conf, coppia, kg, l. NR, N e PZ diventano pz; MT e ML diventano m; CF diventa conf.
- **Codice articolo**: solo se è certo. È certo quando il codice fornitore della riga compare nella colonna "Codici <fornitore>" di un solo articolo del foglio Articoli (confronto senza spazi e senza badare alle maiuscole; più codici nella stessa cella sono separati da " / "). Altrimenti la cella resta vuota e la riga andrà in Da abbinare. Mai inventare un codice né usare una descrizione solo simile: se un articolo sembra lo stesso, lo si scrive in chat come proposta, non nel foglio. Un codice articolo che non esiste blocca il caricamento; uno sbagliato carica la merce sull'articolo sbagliato e insegna all'app un codice fornitore sbagliato.
- Si saltano trasporto, imballo, spese d'incasso, RAEE, CONAI e simili.
- Numeri con la virgola all'italiana (3,5) o con il punto (3.5): l'app li legge tutti e due; meglio scriverli come numeri veri nella cella.

## Bolla (DDT)

- **Bolla n.** e **Data bolla** dall'intestazione del DDT. **Documento** vuoto, o il riferimento d'ordine se utile (finisce nelle note).
- **Cantiere**: il numero del lavoro o il nome del cantiere, se il riferimento d'ordine o l'indirizzo di consegna nominano un cantiere, o se lo dice chi manda la bolla. Vuoto se la merce è arrivata in magazzino, anche se è destinata a un cantiere: in quel caso esce poi con il TC22.
- **Quantità**: quella consegnata. Consegne parziali: solo il consegnato; righe "da consegnare" o in arretrato: si saltano. Quantità corretta a penna: si scrive quella corretta e la si segnala in chat. Righe di reso (quantità negativa): si saltano e si segnalano.
- **Costo unitario**: vuoto, anche se la bolla ha i prezzi. I costi li aggiorna solo la fattura.
- Omaggi e sconto merce: si scrivono con la loro quantità.

## Fattura

- **Documento**: il numero della fattura con il fornitore, per esempio `EDIF 956010`. **Bolla n.** e **Cantiere** vuoti.
- **Data bolla**: la data del DDT a cui si riferisce la riga o, se manca, la data della fattura.
- **Costo unitario**: il prezzo unitario netto della riga, IVA esclusa (nell'XML è già netto di sconti). Per EDIF nell'XML la marca sono i primi 6 caratteri della descrizione e il codice i 16 caratteri dopo.
- **Quantità**: si scrive, ma è solo informativa.
- Righe a costo zero (omaggi) e righe negative (resi, note di credito): si saltano e si segnalano.

## Promemoria per chi carica

Il file si carica da Magazzino, **Carica bolle e fatture**, scegliendo Bolle o Fattura come detto in chat, e si controlla l'anteprima. Ogni bolla si carica una volta sola: se capita di ricaricarla, l'app la salta. Le righe senza codice articolo che l'app non riconosce vanno in **Da abbinare**: abbinate una volta, la volta dopo si riconoscono da sole.

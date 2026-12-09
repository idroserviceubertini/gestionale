# Da fatturare, fatture e certificazioni

Tre schermate servono ad arrivare a fatturare prima e a non dimenticare niente: **Da fatturare** mostra i lavori con qualcosa ancora da fatturare, **Fatture e incassi** è il registro delle fatture emesse con gli incassi, **Certificazioni** raccoglie le certificazioni e le pratiche ancora da fare di tutti i lavori. Le prime due sono le schede della voce **Da fatturare** del menu.

Le fatture non si emettono dall'app: si fanno con il programma di fatturazione, come oggi. Nell'app si registrano numero, data, importo e lavori coperti, così i conti di ogni lavoro e di ogni cliente dicono cosa è già fatturato, cosa è incassato e cosa resta. Tutti gli importi sono IVA esclusa, salvo il totale con IVA della fattura.

## Da fatturare

Ci sono i lavori accettati (non quelli ancora in sopralluogo o preventivo) con qualcosa ancora da fatturare, e quelli con rapportini da verificare. Per ogni lavoro:

| Colonna | Cosa dice |
| --- | --- |
| Totale | A consuntivo: ore per la tariffa, materiali ed extra dei rapportini registrati. A preventivo: preventivo più extra. Sotto, di cosa è fatto |
| Fatturato | La somma delle fatture registrate per il lavoro |
| Resta da fatturare | Totale meno fatturato |
| Rapportini da fatturare | Quanti rapportini registrati non sono ancora segnati fatturati, dal più vecchio, e da quanti giorni aspetta |

In arancione, sotto il titolo, i rapportini ancora **da verificare**: i loro importi entrano nei conti solo dopo la verifica, quindi conviene verificarli prima di fatturare.

L'ordine di partenza mette prima i lavori **chiusi**, per cui si può fare il saldo, e poi quelli con il rapportino da fatturare più vecchio. Si può ordinare anche dal più alto da fatturare o per cliente, e filtrare per stato (chiusi, ancora aperti, già fatturati con qualcosa in più, per esempio un extra arrivato dopo il saldo) e per modalità. In cima c'è quanto resta da fatturare in tutto; in fondo alla tabella i totali dei lavori elencati.

**Registra fattura**, in fondo a ogni riga, apre la fattura nuova con il cliente e il lavoro già scelti. Per una fattura che copre più lavori dello stesso cliente si spuntano le righe e si preme **Registra una fattura per i scelti**: se i lavori sono di clienti diversi il pulsante si spegne e l'app lo dice.

## Registrare una fattura

Si arriva da Da fatturare, dal pulsante **Registra fattura** in alto, dalla scheda del lavoro (parte **Fatture**) o dalla scheda del cliente (parte **Fatture e incassi**).

1. **Cliente**: già scelto se si parte da un lavoro. Una fattura copre solo lavori dello stesso cliente.
2. **Tipo**: acconto o saldo. Se tutti i lavori scelti sono chiusi l'app propone il saldo.
3. **Numero** e **data**, come sulla fattura. Lo stesso numero non si può registrare due volte nello stesso anno.
4. **Lavori coperti dalla fattura**: l'elenco dei lavori del cliente con quanto resta da fatturare. Si spuntano quelli della fattura e per ognuno si scrive la sua parte di imponibile; spuntando un lavoro l'app propone quello che resta da fatturare. L'imponibile della fattura è la somma, in fondo. Se una parte supera quello che resta da fatturare l'app avvisa, ma si può salvare. I lavori senza niente da fatturare si vedono con **Mostra anche gli altri lavori del cliente**.
5. **Totale con IVA** (facoltativo) e **Note**.

Sotto, **Dopo il salvataggio**:

- **Segna come fatturati i rapportini di questi lavori fino al giorno**: i rapportini registrati dei lavori scelti, fino al giorno indicato compreso, diventano **fatturati** e non si possono più modificare né eliminare. L'app dice quanti sono. Il giorno parte dalla data della fattura.
- **Porta i lavori a Fatturato**: già spuntata per il saldo. I lavori già fatturati o incassati non cambiano.
- **Già incassata**, con la data dell'incasso, se la fattura è stata pagata subito.

Dopo il salvataggio la fattura ha la sua pagina, dove si può correggere. Modificando la fattura, i rapportini che aveva segnato tornano da fatturare e si risegnano con il giorno nuovo: così, se un rapportino fatturato va corretto, basta cambiare quel giorno. **Elimina dal registro** cancella la fattura dopo una conferma: i suoi rapportini tornano da fatturare, lo stato dei lavori invece resta com'è e si corregge a mano se serve.

## Fatture e incassi

Il registro delle fatture dell'anno, dalla più recente: numero, tipo e data, cliente, lavori coperti (con la parte di ognuno se sono più di uno), imponibile, totale con IVA e incasso. Le fatture da incassare dicono da quanti giorni sono state emesse. Si cerca per numero, cliente o lavoro e si filtra per anno (anche tutti gli anni), incasso e tipo; in cima ci sono imponibile, incassato e da incassare delle fatture elencate.

Per segnare un incasso si spuntano le fatture, si sceglie la **Data dell'incasso** e si preme **Segna incassate le scelte**. Con la casella **Porta a Incassato i lavori a Fatturato che risultano pagati del tutto**, già spuntata, i lavori a Fatturato che hanno tutte le fatture incassate e niente più da fatturare passano a Incassato. Un incasso segnato per errore si toglie dalla pagina della fattura, levando la spunta **Già incassata**.

## Certificazioni

Tutte le certificazioni e pratiche dei lavori (dichiarazioni di conformità, libretti di impianto, iscrizioni al CURMIT, F-gas, estensioni della garanzia), anche sui lavori già incassati. Si aggiungono e si spuntano nella scheda del lavoro, nella parte **Certificazioni e pratiche** (vedi [Cantieri e interventi](04-lavori.md)); qui si vedono tutte insieme.

In cima quante sono da fare, quante sono **pronte** (hanno tutti i dati), a quante **mancano dati** e quante sono rilasciate ma ancora da consegnare. La **Situazione** sceglie cosa mostrare:

| Situazione | Cosa mostra |
| --- | --- |
| Da fare | Quelle da rilasciare o, per le garanzie, da caricare sul portale |
| Rilasciate, da consegnare | Rilasciate ma non ancora consegnate al cliente |
| Chiuse | Consegnate, o garanzie già caricate |
| Tutte | Tutte |

Ogni riga dice cosa manca per rilasciarla, il lavoro con cliente e comune, lo stato del lavoro e la data. Lo stato si cambia dal menu a tendina in fondo alla riga; per più pratiche insieme si spuntano e si preme **Segna rilasciate** o **Segna consegnate**, con la data scelta accanto. Se la pratica ha il link al file su Drive (si incolla nella scheda del lavoro, campo **Link al file**) compare **Apri il file**.

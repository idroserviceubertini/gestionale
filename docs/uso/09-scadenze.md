# Scadenze

La schermata **Scadenze** del menu raccoglie tutto quello che ha una data da non dimenticare, diviso per **di chi** è la scadenza:

| Di chi | Esempi |
| --- | --- |
| Azienda | Assicurazione della ditta e per elettricisti, certificazione F-gas e CEPAS, DURC, visura camerale, anagrafe antimafia, tarature degli strumenti F-gas e del cercafughe, cassette di pronto soccorso, permesso di sosta, antivirus |
| Mezzi | Assicurazione, bollo, revisione, tagliando, gomme; per il camion anche revisione della gru e del cronotachigrafo, revisioni decennale e ventennale, scarico della tessera conducente e della memoria del cronotachigrafo |
| Personale | Corsi sulla sicurezza, patentini, ICIM, FER e visite mediche: si inseriscono da Ore e personale (vedi [Personale](05-personale.md)) e qui compaiono con le altre |
| Clienti | Manutenzioni, contratti di manutenzione, controlli F-gas, garanzie |
| Attrezzature | Tarature degli strumenti |

In cima ci sono tre parti: **Scadenze**, **Mezzi** e **Tipi**.

## L'elenco

Ogni scadenza è in una di queste situazioni:

| Situazione | Quando |
| --- | --- |
| Scaduta | La data è passata e non è stata segnata fatta |
| In arrivo | Mancano meno giorni del suo preavviso |
| Più avanti | Manca ancora più del preavviso |
| Fatta | È stata segnata fatta, con la data |

Le viste **Da guardare** (scadute e in arrivo, quella di partenza quando ce ne sono), **Tutte le aperte** e **Fatte** scelgono cosa vedere; **Cerca** trova per cosa scade, persona, cliente, lavoro, targa, ente o note; **Di chi** tiene solo azienda, mezzi, personale, clienti o attrezzature, e **Tipo** un tipo solo. L'elenco va dalla scadenza più vicina; le fatte dalla più recente. Un clic su una riga apre la scheda: per corsi e visite si apre la scheda del documento in Ore e personale.

Dei corsi e delle visite l'elenco mostra solo l'ultimo di ogni persona e tipo, quello che vale: i rinnovati restano nello storico della persona.

La Home mostra il riquadro **Scadenze da guardare** con le prime cinque scadute o in arrivo, anche del personale.

## Una scadenza nuova

**Nuova scadenza** apre la scheda vuota. Si può partire anche dalla scheda di un mezzo, di un cliente, di un lavoro o di un'attrezzatura con **Aggiungi una scadenza**: il collegamento è già scelto. Corsi, patentini e visite invece si aggiungono dalla scheda della persona o da **Corsi e visite** in Ore e personale.

| Campo | Cosa scrivere |
| --- | --- |
| Tipo | Che genere di scadenza è, diviso per Azienda, Mezzi, Clienti, Attrezzature. Scegliendolo, l'app propone il titolo e, se il tipo li ha, la ripetizione e il preavviso. Per i tipi dei mezzi l'app chiede di scegliere il mezzo |
| Cosa scade | Un titolo breve che si capisca da solo, per esempio "Assicurazione Doblò" o "Manutenzione caldaia Rossi" (obbligatorio). L'app lo propone dal tipo e dal mezzo; si cambia liberamente |
| Data di scadenza | Il giorno entro cui va fatta (obbligatoria) |
| Giorni di preavviso | Da quanti giorni prima diventa "in arrivo". Vuoto vale il numero delle Impostazioni (Anticipo degli avvisi, 30 giorni di partenza) |
| Si ripete | Una volta, oppure ogni tot settimane (da 1 a 26), ogni tot mesi (da 1 a 11, o 18) o ogni tot anni (da 1 a 20) |
| Collegata a | Mezzo, attrezzatura o strumento, cliente, lavoro: facoltativi, anche più di uno. Scegliendo un lavoro senza cliente, il cliente si prende dal lavoro. Le scadenze dell'azienda non hanno bisogno di collegamenti |
| Ente | Chi rilascia, certifica o assicura: la compagnia assicurativa, l'ente certificatore (per esempio CEPAS), l'officina. Propone quelli già scritti |
| Note | Quello che serve per farla: impianto, chi chiamare, numero di polizza |

Un contratto di manutenzione si segna così: tipo **Contratto di manutenzione**, collegato al cliente, con la ripetizione e nelle note impianti e accordi (deciso l'11 dicembre 2026).

## Segnare fatta una scadenza

Nella scheda, il riquadro **Segna fatta** chiede quando è stata fatta (di partenza oggi). Se la scadenza si ripete, **Prepara la prossima** è già spuntata e la data proposta è la data di scadenza più la ripetizione: per un'assicurazione annuale che scadeva l'8 dicembre 2026 la prossima è l'8 dicembre 2027. La data si può cambiare prima di confermare, per esempio per un tagliando fatto in ritardo. Per lo scarico della tessera conducente, che va fatto ogni 28 giorni, conviene la ripetizione **Ogni 4 settimane**. Anche una scadenza che non si ripete può avere una prossima: spunta Prepara la prossima e scegli la data.

Con **Segna fatta** la scadenza passa tra le fatte e, se richiesto, l'app apre la scheda della prossima, uguale alla precedente (ente compreso) ma con la data nuova. Le due schede hanno il collegamento l'una all'altra (**Scadenza precedente** e **Prossima**), così resta lo storico.

Prima di segnare fatta, salva le modifiche alla scheda: con modifiche non salvate il pulsante è spento. Una scadenza segnata fatta per sbaglio si **Riapre**; se aveva già preparato la prossima, quella resta e, se non serve, si elimina dalla sua scheda. **Elimina la scadenza**, con conferma, è per quelle inserite per sbaglio.

Per corsi e visite del personale non c'è Segna fatta: quando una persona rifà il corso si usa **Registra il rinnovo** nella scheda del documento (vedi [Personale](05-personale.md)).

## Mezzi

La parte **Mezzi** elenca i mezzi dell'azienda (furgoni e camion) con la prossima scadenza di ciascuno. **Nuovo mezzo** chiede la targa (obbligatoria, l'app la scrive in maiuscolo e senza spazi e controlla che non ci sia già) e una descrizione, per esempio "Fiat Doblò Maxi". Nella scheda del mezzo ci sono le sue scadenze, aperte e ultime fatte, e **Aggiungi una scadenza**. Un mezzo venduto si **Disattiva**: sparisce dalle scelte delle scadenze nuove e le sue scadenze restano.

## Tipi

La parte **Tipi** elenca i tipi di scadenza divisi per Azienda, Mezzi, Personale, Clienti e Attrezzature. Un clic su un tipo apre il riquadro per cambiarlo; **Nuovo tipo** ne aggiunge uno.

| Campo | Cosa vuol dire |
| --- | --- |
| Nome | Come si legge nelle tendine e negli elenchi |
| Di chi | Azienda, Mezzi, Personale, Clienti o Attrezzature. Si sceglie solo creando il tipo |
| Si ripete | La ripetizione proposta nelle scadenze nuove di questo tipo, in settimane, mesi o anni. Per il **Personale** è la **validità** (solo in mesi o anni): dalla data del corso l'app calcola la scadenza (per esempio Preposto 2 anni, Primo soccorso 3 anni, RLS 1 anno, gli altri corsi 5 anni, Formazione generale non scade) |
| Giorni di preavviso | Il preavviso proposto; vuoto vale quello delle Impostazioni |
| Note | Si leggono nella scheda quando si sceglie il tipo, per esempio "ogni 28 giorni" |
| Attivo | Senza spunta il tipo non si propone più nelle scadenze nuove; quelle già fatte restano |

Un tipo già usato da qualche scadenza o documento non si elimina: si disattiva. Cambiare la ripetizione o la validità di un tipo vale per le scadenze nuove, non cambia quelle già scritte.

## Nelle altre schede

Le schede di cliente, lavoro, mezzo e attrezzatura hanno in fondo il riquadro delle loro scadenze (per le attrezzature **Scadenze e tarature**), con le aperte, le ultime tre fatte e **Aggiungi una scadenza**. La scheda della persona ha il riquadro **Corsi, patentini e visite**.

## Avvisi via email

Il gestionale manda da solo una mail con le scadenze da guardare: quelle scadute e quelle entrate nel preavviso, di azienda, mezzi, personale (l'ultimo corso o visita di ogni tipo), clienti e attrezzature. Ogni riga ha la data, quanto manca o da quanto è scaduta, il titolo, di chi è, il tipo e l'ente, e in fondo c'è il collegamento alle scadenze nel gestionale.

| Cosa | Come funziona |
| --- | --- |
| Quando parte | Solo se in **Impostazioni**, riquadro **Avvisi delle scadenze via email**, è spuntata **Avvisi automatici attivi**; lì si scelgono anche ogni quanti giorni e da che ora. Di partenza ogni giorno dalle 7:00. Il controllo si fa ogni ora, quindi la mail arriva entro l'ora dopo |
| Se non c'è niente | Non parte: si riprova all'ora dopo |
| A chi | Agli indirizzi scritti nelle Impostazioni, separati da virgola. Di partenza idroservicesrlubertini@gmail.com |
| Da chi | Dall'indirizzo di prova di Resend (onboarding@resend.dev), finché il dominio dell'azienda non è verificato in Resend: fino ad allora la mail arriva solo all'indirizzo con cui è aperto l'account Resend. Se finisce nello spam, segnala che non è spam |
| Come si toglie una scadenza dalla mail | Segnandola fatta, o registrando il rinnovo del corso o della visita |
| Prova | **Manda una prova adesso** la manda subito, anche se c'è niente o gli avvisi sono spenti, e non sposta la mail programmata |

Sotto i pulsanti l'app dice se gli avvisi sono attivi, quando è partita l'ultima mail programmata e l'esito dell'ultimo invio, compresi gli errori (per esempio la chiave di Resend mancante).

## Calendario Google

Le scadenze aperte compaiono anche nel calendario Google **Scadenze Idroservice** dell'account dell'azienda: un evento di tutto il giorno per ogni scadenza, alla data di scadenza, con il titolo della scadenza; nella descrizione ci sono di chi è, il tipo, l'ente e il collegamento alla scheda nel gestionale. Per i corsi e le visite c'è solo l'ultimo di ogni persona e tipo.

Il gestionale aggiorna il calendario da solo ogni 15 minuti: una scadenza nuova o cambiata si aggiorna, una scadenza fatta o rinnovata sparisce (resta la prossima, se si ripete). Non serve toccare il calendario: le modifiche fatte a mano su questi eventi si perdono al giro dopo, mentre gli eventi aggiunti a mano non vengono toccati.

Il calendario si può condividere con chi lo deve vedere (per esempio Francesco e Simone) dalle impostazioni del calendario in Google Calendar, con il permesso di vedere tutti i dettagli. In **Impostazioni**, riquadro **Scadenze nel calendario Google**, si spegne o si riaccende l'aggiornamento, si cambia l'ID del calendario e con **Sincronizza adesso** lo si aggiorna subito; sotto c'è l'esito dell'ultimo aggiornamento.

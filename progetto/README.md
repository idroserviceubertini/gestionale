# Documento mastro del gestionale Idroservice

Il riferimento unico del progetto: decisioni, requisiti, fasi, idee scartate, domande aperte. Fino al 4 dicembre 2026 era un documento Claude nell'account di Manu; da quel giorno sta nel repository, diviso in file brevi, così resta a Idroservice e leggerlo costa poco. Non fa parte della Guida dell'app.

## Come si usa

- All'inizio di una sessione bastano questo file e `docs/consegne/02-prossima-sessione.md` (stato verificato, cose in sospeso con chi le fa, domande aperte, prossimi passi, lezioni pratiche). Il dettaglio dei blocchi già fatti è in `docs/consegne/03-storico-sessioni.md`. Gli altri file si aprono solo quando servono.
- Le decisioni nuove vanno in cima a [decisioni.md](decisioni.md) con la data e non si cancellano: se una decisione cambia, se ne scrive una nuova che dice quale sostituisce.
- Le idee scartate restano in [idee-scartate.md](idee-scartate.md) con il motivo, così non si ridiscutono.
- Le domande aperte si chiudono spuntandole in [domande-aperte.md](domande-aperte.md) e scrivendo la risposta in [decisioni.md](decisioni.md).
- A fine sessione: si aggiorna **Stato** qui sotto e si aggiunge una riga in cima a [registro-modifiche.md](registro-modifiche.md).

## Stato (11 dicembre 2026)

Requisiti raccolti, stack e struttura del database decisi, account creati, fasi 0, 1 e 2 completate (la 2 provata da Manu, confermato il 10 dicembre), fase 3 in corso. Sono online clienti (0.2.0), cantieri e interventi (0.3.0), personale (0.4.0) e il magazzino (0.5.0, dal 5 dicembre: articoli, prezzi, inventario, export e import, codici fornitore, carico di bolle e fatture con la coda Da abbinare, etichette Dymo, attrezzature, fornitori; progetto in [bolle-e-fatture.md](bolle-e-fatture.md)). Il 7 dicembre il magazzino è stato ripulito dai dati delle prove e Simone ha rifatto la prova con una bolla vera.

La fase 2 è iniziata il 7 dicembre con il primo blocco, versione 0.6.0 online dal 7 dicembre (pull request #12, unita dopo la prova di Manu): rapportino inserito a mano con i campi del modulo approvato ([rapportini.md](rapportini.md)), ore alle persone con le ore d'ufficio a quantità e il riepilogo dell'anno, rapportini e conti nella scheda del lavoro. Il 9 dicembre il secondo blocco, versione 0.7.0 online dal 9 dicembre (pull request #13, unita dopo la prova di Manu): rapportino letto dalle foto con Claude (Edge Function `leggi-rapportino`, modello scelto nelle Impostazioni, Sonnet 5.5 di partenza) e verificato accanto alla foto, in due fasi: dal telefono si caricano le foto senza aspettare la lettura, dal computer si controllano i rapportini nel riquadro Da verificare; Console Anthropic pronta con la chiave nei segreti di Supabase. Provata da Manu il 9 dicembre sui rapportini veri: funzioni confermate, Sonnet 5.5 resta il modello di base, con rilettura da Opus o Haiku quando una lettura non convince. Sempre il 9 dicembre la seconda parte del blocco, versione 0.8.0 online dal 9 dicembre (pull request #16, unita dopo la prova di Manu con 7 bolle vere): bolle dei fornitori lette dalle foto con Claude (Magazzino, Bolle da foto, Edge Function `leggi-bolla`), verificate accanto alla foto e caricate con le regole del foglio Carichi, con le righe non riconosciute in Da abbinare; scritte sul cantiere con i lavori proposti, avviso Unità diversa, pagina Carica bolle e fatture con l'indicazione di cosa usa l'IA. Il 9 dicembre si è aggiunto anche il riepilogo degli extra da mandare al cliente dalla scheda del lavoro (Gmail, PDF o testo, pull request #14, unita). Sempre il 9 dicembre il terzo blocco, versione 0.9.0 online dal 9 dicembre (pull request #18, unita senza prova su scelta di Manu, da provare): assenze (ferie, permessi, malattia, corsi e fiere) e mese delle ore per le buste paga con la griglia dell'Excel di Martina, straordinari e buoni pasto calcolati con regole ricavate dal suo Excel (da confermare con lei) e file Excel da scaricare. In serata il quarto blocco, versione 0.10.0 (pull request #19, online dal 10 dicembre): schermata Da fatturare con i lavori dal più urgente, registro delle fatture emesse con i lavori coperti e gli incassi (la fattura segna fatturati i rapportini), schermata Certificazioni con tutte le pratiche da fare. Il 10 dicembre Manu ha provato il blocco 4; nella stessa pull request le correzioni (messaggio della fattura in cima, testi più chiari sui rapportini fatturati), il buono pasto solo con 8 ore, lo stato Sospeso tolto da app e modulo e la mail Gmail con il riepilogo delle ore per il commercialista. La pull request #19 è stata unita il 10 dicembre: versione 0.10.0 online, poi una migrazione ha tolto Sospeso anche dal database. Con questo la fase 2 è costruita: restano le prove con l'ufficio. L'Excel delle ore di Martina è descritto in [ore.md](ore.md). Le richieste per dopo (etichette stampate, cruscotto dei fornitori, fatture in ingresso) sono in fondo a [requisiti.md](requisiti.md). Il 10 dicembre è iniziata la fase 3 ([fasi.md](fasi.md)) con il blocco scelto da Manu, la fattura elettronica: versione 0.11.0 (pull request #21), provata da Manu con 6 fatture vere e unita il 10 dicembre, quindi online. Il file del fornitore (anche firmato .p7m o in un archivio .zip) si carica da Magazzino, Carica bolle e fatture, e aggiorna i costi con le regole del foglio Carichi; l'app riconosce il fornitore dalla partita IVA e segnala le bolle della fattura non ancora caricate. Lo stesso giorno Manu ha scelto come secondo blocco il terminale TC22, diviso in parti: la parte 1a, versione 0.12.0 (pull request #22, provata da Manu sul TC22 e unita il 10 dicembre, quindi online), porta la schermata del terminale, dove il tecnico sceglie il suo nome, uscita o rientro, il lavoro o il nome del cantiere da assegnare, legge le etichette e registra. Sempre il 10 dicembre la parte 1b, versione 0.13.0 (pull request #23, provata da Manu con le correzioni e unita il 10 dicembre, quindi online): in ufficio Magazzino, Uscite e rientri con le operazioni da assegnare a un lavoro, la correzione e l'eliminazione delle operazioni sbagliate, e i materiali del magazzino nella scheda del lavoro. Sempre il 10 dicembre il blocco 3, materiali del lavoro, parte 1, versione 0.14.0 (pull request #24, unita da Manu il 10 dicembre: online, da provare): nei conti del lavoro, in Da fatturare e nella scheda del cliente i materiali sono le uscite del terminale meno i rientri più i materiali scritti sui rapportini, come deciso da Manu; la scelta Materiali da fatturare è tolta dalle Impostazioni. Sulla stessa pull request la parte 2, versione 0.15.0 (online, da provare; migrazione lanciata da Manu nello SQL Editor): tutte le bolle caricano il magazzino, il cantiere di consegna è un'indicazione; sul rapportino ogni riga dei materiali si collega alla bolla ("vedi bolla", riconosciuto anche nella lettura delle foto) e salvando quelle quantità escono dal magazzino verso il lavoro, contate una volta come materiale del rapportino; la scheda del lavoro mostra le bolle consegnate in cantiere e Da fatturare quelle da collegare. In serata la parte 2 del terminale, versione 0.16.0 (pull request #26, unita da Manu l'11 dicembre, online, da provare; migrazione applicata dal connettore): le attrezzature si prestano e rientrano dal TC22 nella stessa operazione del materiale, anche senza lavoro, con chi le riporta e il controllo del contenuto dei gruppi; in ufficio lo storico dice chi ha riportato e cosa mancava, con Rientrata incompleta e Ritrovato tutto. L'11 dicembre, su "vai avanti" di Manu, il blocco 4, anagrafica, in tre parti sulla pull request #27 (versione 0.19.0, unita l'11 dicembre, online, da provare): unione degli articoli doppi con le etichette vecchie ancora valide, confezioni sul codice del fornitore (1 sf = 10 pz, conversione automatica di quantità e costi) con descrizione, ultimo acquisto e ultimo costo, codici produttore (marca + codice) che riconoscono un articolo anche con un fornitore nuovo. Sempre l'11 dicembre è iniziata la fase 4 con il blocco 1, scadenze in ufficio, versione 0.20.0 (pull request #28, unita l'11 dicembre, online, da provare): elenco delle scadenze con le scadute e quelle in arrivo, scheda con preavviso e ripetizione, Segna fatta che prepara la prossima, furgoni, scadenze nelle schede di cliente, lavoro e attrezzatura e in Home. Sempre l'11 dicembre, con le risposte di Manu, il blocco 2, scadenze per tutto, versione 0.21.0 (pull request #31, unita l'11 dicembre, online, da provare): tipi di scadenza modificabili per azienda, mezzi, personale, clienti e attrezzature, ente su ogni scadenza, furgoni diventati mezzi, corsi, patentini e visite del personale con lo specchietto per persona e i documenti da assegnare; caricati i dati veri del foglio Automezzi e dell'Excel dei corsi. Sempre l'11 dicembre il blocco 3, avvisi via email, versione 0.22.0 (pull request #33, unita, online): ogni giorno dalle 7 una mail a idroservicesrlubertini@gmail.com con le scadenze scadute e in arrivo, solo se ce ne sono, con frequenza, ora e destinatari nelle Impostazioni (Resend, Edge Function `avvisi-scadenze` chiamata ogni ora da pg_cron). Sempre l'11 dicembre il blocco 4, calendario Google, versione 0.23.0 (pull request #34, unita, online): le scadenze aperte sono eventi del calendario "Scadenze Idroservice" dell'account Google di Idroservice, aggiornati ogni 15 minuti da un account di servizio del progetto Google Cloud "Gestionale Idroservice" (senza fatturazione). Con questo la fase 4 è costruita: restano le prove. Sempre l'11 dicembre le prime correzioni dalle prove di Manu, versione 0.24.0 (pull request #35, unita, online): ripetizione delle scadenze in settimane, mesi e anni fino a 20, prezzo mancante evidenziato e bolla collegata a più righe nel rapportino, nuovo cantiere In corso, storico delle bolle caricate, date e collegamenti in Giacenza e movimenti, testi più chiari.

A fine giornata, l'11 dicembre: `main` alla versione 0.24.0 pubblicata, nessuna pull request aperta, le 39 migrazioni del repository tutte applicate, tipi allineati, nessuno script SQL da lanciare, nessuna segnalazione aperta.

Dal 4 all'11 dicembre 2026 lo sviluppo si è fatto in un progetto claude.ai dell'account Idroservice; dall'11 dicembre si continua da un thread del progetto claude.ai "Idroservice s.r.l." di Manu, con Claude Code nel cloud collegato a GitHub, Supabase e Notion, ripartendo solo dal repository. Le attività da fare e il registro del lavoro stanno nel Notion di Idroservice (collegamenti in fondo); Asana non si usa più per il gestionale.

## Prossimo passo

Manu prova le versioni online da 0.15.0 a 0.24.0 (le ultime: avvisi via email, calendario Google e le correzioni dalle prime prove); poi la fase 5 con l'avvio. Elenco completo, con chi fa cosa, in [docs/consegne/02-prossima-sessione.md](../docs/consegne/02-prossima-sessione.md).

## I file

| File | Cosa contiene |
| --- | --- |
| [decisioni.md](decisioni.md) | Tutte le decisioni con data e area, le più recenti in cima |
| [requisiti.md](requisiti.md) | Cosa deve fare l'app, modulo per modulo |
| [bolle-e-fatture.md](bolle-e-fatture.md) | Il flusso di bolle e fatture, le casistiche e l'ordine di lavoro |
| [procedura-carichi-ia.md](procedura-carichi-ia.md) | Le regole per far compilare all'IA il foglio Carichi da una bolla o da una fattura |
| [rapportini.md](rapportini.md) | Il modulo cartaceo nuovo e l'analisi dei 5 rapportini reali |
| [modulo-rapportino.html](modulo-rapportino.html) | Il modulo del rapportino approvato, da aprire nel browser e stampare in A4 fronte e retro |
| [ore.md](ore.md) | L'Excel delle ore di Martina e cosa ne viene per l'export mensile |
| [stack-e-database.md](stack-e-database.md) | Stack, account, costi e disegno iniziale del database |
| [fasi.md](fasi.md) | Le 7 fasi di sviluppo e il loro stato |
| [idee-scartate.md](idee-scartate.md) | Idee valutate e scartate, con il motivo |
| [domande-aperte.md](domande-aperte.md) | Le domande ancora da chiudere |
| [glossario.md](glossario.md) | Parole del lavoro e soprannomi del personale |
| [registro-modifiche.md](registro-modifiche.md) | Storia delle modifiche a questi file |
| [nuovo-account-claude.md](nuovo-account-claude.md) | Come è stato configurato l'account Claude di Idroservice, con il messaggio di fine sessione del 4 dicembre 2026 |

## Scopo e obiettivo

La web app sostituisce Levante come gestionale di Idroservice e serve ad arrivare a fatturare al cliente il prima possibile. Oggi l'amministrazione usa poco il gestionale e fatica a contabilizzare i cantieri: i dati da collegare sono tanti e configurati male, e il magazzino non ha prezzi e quantità aggiornati. Dal rapportino alla fattura passa molto tempo.

**Dentro il perimetro**

- Clienti (CRM), cantieri e interventi con i loro stati.
- Rapportini cartacei fotografati e letti dall'IA, con verifica dell'amministrazione.
- Ore degli operai e attività interne, con export mensile per le buste paga.
- Magazzino con il terminale Zebra TC22, bolle dei fornitori, attrezzature.
- Personale, scadenze con avvisi e Google Calendar, certificazioni.
- Registro delle fatture emesse e degli incassi per cantiere.
- Documenti su Google Drive, import ed export Excel e Google Sheets, collegamenti con IA, Make e Zapier.

**Fuori dal perimetro**

- Emissione delle fatture (si fanno altrove; l'app tiene solo il registro).
- Margine per cantiere: basta il valore da fatturare.
- Uso dell'app da parte dei tecnici, salvo la schermata del magazzino sul TC22.
- Digitalizzazione dei rapportini passati e consensi marketing.

**Proprietà e costi.** Codice, dati e account sono di Idroservice, che paga tutti i costi (budget di almeno 100 € al mese). Sviluppo di Manu, con il supporto di Simone che conosce il flusso di lavoro.

## Collegamenti

| Cosa | Dove |
| --- | --- |
| App | https://gestionale.idroservicesrlubertini.workers.dev |
| Repository | https://github.com/idroserviceubertini/gestionale |
| Database | Supabase, progetto `sdclptqtaxwvmwtcmutn` |
| Account, indirizzi, passaggio di consegne | [docs/consegne/01-passaggio-di-consegne.md](../docs/consegne/01-passaggio-di-consegne.md) |
| Notion: pagina principale | https://app.notion.com/p/42c0337444848156a29cef9125fa24b8 |
| Notion: Azienda | https://app.notion.com/p/42c03374448481de890ff5d704b65150 |
| Notion: Gestionale | https://app.notion.com/p/42c0337444848102bc02d9b5d346d93c |
| Notion: Attività (database) | https://app.notion.com/p/42c03374448481d59284f068e3f1fec4 (collection://42c03374-4484-8161-b7de-000b2e4b7055) |
| Notion: Registro (database) | https://app.notion.com/p/42c03374448481ceafe1d97e145a8825 (collection://42c03374-4484-81e5-a658-000be88b1f13) |
| Notion: Segnalazioni gestionale (database) | https://app.notion.com/p/42c03374448481408b90f4172e7a8dff (collection://42c03374-4484-8160-892c-000b82c580d0) |

Il prototipo visivo delle schermate del 2 dicembre 2026 è rimasto nell'account Claude di Manu: è superato dall'app.

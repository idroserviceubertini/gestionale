# Documento mastro del gestionale Idroservice

Il riferimento unico del progetto: decisioni, requisiti, fasi, idee scartate, domande aperte. Fino al 4 dicembre 2026 era un documento Claude nell'account di Manu; da quel giorno sta nel repository, diviso in file brevi, così resta a Idroservice e leggerlo costa poco. Non fa parte della Guida dell'app.

## Come si usa

- All'inizio di una sessione bastano questo file e `docs/consegne/02-prossima-sessione.md`. Gli altri file si aprono solo quando servono.
- Le decisioni nuove vanno in cima a [decisioni.md](decisioni.md) con la data e non si cancellano: se una decisione cambia, se ne scrive una nuova che dice quale sostituisce.
- Le idee scartate restano in [idee-scartate.md](idee-scartate.md) con il motivo, così non si ridiscutono.
- Le domande aperte si chiudono spuntandole in [domande-aperte.md](domande-aperte.md) e scrivendo la risposta in [decisioni.md](decisioni.md).
- A fine sessione: si aggiorna **Stato** qui sotto e si aggiunge una riga in cima a [registro-modifiche.md](registro-modifiche.md).

## Stato (5 dicembre 2026)

Requisiti raccolti, stack e struttura del database decisi, account creati, fase 0 completata. La fase 1 è finita nel codice: clienti (0.2.0), cantieri e interventi (0.3.0), personale (0.4.0) sono online; il magazzino (0.5.0: articoli, prezzi, inventario, export e import, codici fornitore, carico bolle da file, codice automatico, etichette Dymo, attrezzature, fornitori) è nella pull request #8, aperta. Il 5 dicembre è stato corretto il carico di bolle e fatture: la bolla carica le quantità, la fattura i costi, e le righe non riconosciute vanno nella coda Da abbinare invece di creare articoli (progetto in [bolle-e-fatture.md](bolle-e-fatture.md)); dopo la prima prova di Manu, creazione in blocco in Da abbinare, colonna # negli elenchi, controlli degli elenchi fissi in cima, menu laterale riducibile e ricerca nella Guida. Resta da provare l'anteprima e unire la pull request #8.

Dal 4 dicembre 2026 lo sviluppo si fa con l'account Claude di Idroservice. Le attività da fare e il registro del lavoro stanno nel Notion di Idroservice (collegamenti in fondo); Asana non si usa più per il gestionale.

## Prossimo passo

Provare l'anteprima della pull request #8 (carico di bolle e fatture e coda Da abbinare) e unirla. Poi la fase 2: rapportini letti con l'IA e ore, insieme alla lettura delle bolle da foto; prima o dopo, i pezzi che mancano all'anagrafica articoli (fattore di conversione, codici produttore, unisci articoli).

## I file

| File | Cosa contiene |
| --- | --- |
| [decisioni.md](decisioni.md) | Tutte le decisioni con data e area, le più recenti in cima |
| [requisiti.md](requisiti.md) | Cosa deve fare l'app, modulo per modulo |
| [bolle-e-fatture.md](bolle-e-fatture.md) | Il flusso di bolle e fatture, le casistiche e l'ordine di lavoro |
| [procedura-carichi-ia.md](procedura-carichi-ia.md) | Le regole per far compilare all'IA il foglio Carichi da una bolla o da una fattura |
| [rapportini.md](rapportini.md) | Il modello cartaceo nuovo e l'analisi dei 5 rapportini reali |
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

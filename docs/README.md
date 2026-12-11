# Guida del gestionale Idroservice

Questa guida spiega come si usa e come è fatto il gestionale di Idroservice s.r.l. È scritta per chi lo usa in ufficio, per chi lo sviluppa oggi e per chi dovrà svilupparlo domani, anche senza aver seguito il progetto dall'inizio.

La stessa guida si legge in due posti: nell'app, dalla voce **Guida** del menu o dal pulsante **?** in alto a destra di ogni schermata, e nel repository GitHub, nella cartella `docs/`. Nell'app la casella **Cerca nella guida**, in alto, trova le sezioni che parlano di quello che scrivi. Il testo è uno solo: chi modifica l'app aggiorna la guida nella stessa sessione di lavoro, così le due versioni non si separano mai.

## Come è organizzata

| Parte | Per chi | Cosa contiene |
| --- | --- | --- |
| Come si usa | Chi lavora con l'app | Accesso, password, schermate e cosa fa ciascuna |
| Come è fatta | Chi sviluppa | Architettura, database, sicurezza, sviluppo, pubblicazione |
| Passaggio di consegne | Idroservice e chi prende in mano il progetto | Account, proprietà, stato dei lavori, decisioni aperte |

## Da dove iniziare

- Per usare l'app: [Accesso e password](uso/01-accesso.md), [Le schermate e le fasi](uso/02-schermate.md), [Clienti](uso/03-clienti.md), [Cantieri e interventi](uso/04-lavori.md), [Personale e ore](uso/05-personale.md), [Magazzino](uso/06-magazzino.md), [Rapportini](uso/07-rapportini.md), [Da fatturare, fatture e certificazioni](uso/08-fatture-e-certificazioni.md), [Scadenze](uso/09-scadenze.md).
- Per lavorare sul codice: [Architettura](tecnica/01-architettura.md), poi [Sviluppo](tecnica/04-sviluppo.md).
- Per prendere in mano il progetto: [Passaggio di consegne](consegne/01-passaggio-di-consegne.md).
- Per riprendere lo sviluppo: [Prossima sessione](consegne/02-prossima-sessione.md); il racconto dei blocchi già fatti è nello [Storico delle sessioni](consegne/03-storico-sessioni.md).

## Stato attuale

Versione 0.24.0, fase 2 completata, fasi 3 e 4 in corso (dicembre 2026). Funzionano accesso, recupero e cambio della password, menu, Home, Clienti (elenco, scheda, import ed export), Cantieri e interventi (elenco, scheda, riepilogo economico, rapportini, extra, certificazioni, documenti), Rapportini (elenco, inserimento a mano con squadra, materiali ed extra, lettura dalle foto con Claude e verifica accanto alla foto), Ore e personale (elenco, scheda, soprannomi dei rapportini, ore per persona con quelle d'ufficio e il riepilogo dell'anno, assenze, mese per le paghe con straordinari, buoni pasto, file Excel e mail al commercialista), Da fatturare (lavori con qualcosa da fatturare, registro di fatture e incassi), Certificazioni (tutte quelle da fare, con cosa manca), Magazzino (articoli con prezzi e inventario, import ed export, bolle lette dalle foto con Claude, storico delle bolle caricate, fatture dal file XML della fattura elettronica, bolle e fatture da file Excel, attrezzature, fornitori, uscite e rientri del terminale con quelle da assegnare a un lavoro e la correzione, unione degli articoli doppi, confezioni e codici produttore), Terminale di magazzino per il TC22 (uscite e rientri di materiale per lavoro o con un nome da assegnare, prestiti e rientri delle attrezzature con il controllo dei gruppi), materiali dal magazzino nella scheda del lavoro, Scadenze (di azienda, mezzi, personale, clienti e attrezzature, con l'ente, Segna fatta e la prossima preparata, tipi modificabili), corsi, patentini e visite del personale con lo specchietto per persona, mail automatica delle scadenze e calendario Google, campi personalizzati, Impostazioni modificabili e questa Guida. Cosa arriva dopo è in [Le schermate e le fasi](uso/02-schermate.md).

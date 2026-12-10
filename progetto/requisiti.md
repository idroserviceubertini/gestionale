# Requisiti per modulo

Parte del documento mastro (vedi [README](README.md)). Cosa deve fare la web app, modulo per modulo, come raccolto a dicembre 2026.

La web app ha 13 moduli. Al centro c'è il cantiere: clienti, rapportini, ore, materiali, fatture, certificazioni e documenti si appoggiano tutti a lui.

### 1. Accesso

- Un unico accesso condiviso per amministrazione e titolare, con gli stessi permessi.
- I tecnici non hanno un account: usano solo la schermata del magazzino sul TC22.

### 2. Clienti (CRM)

- Elenco filtrabile e ordinabile per colonne, scheda di ogni cliente.
- Categorie: privati, aziende collaboratrici, aziende finali, amministratori di condominio.
- La scheda cliente mostra tutti i suoi cantieri e interventi con lo stato, le fatture emesse e gli incassi.
- Il committente è separato dal luogo dei lavori: un cliente può avere più cantieri a indirizzi diversi.
- Import, export e aggiornamento in massa da Excel e Google Sheets.

### 3. Cantieri e interventi

- Cantiere: lavoro che dura nel tempo. Intervento: di solito un giorno, ma può restare aperto. Entrambi hanno committente, indirizzo dei lavori e storico dei rapportini.
- Stati: sopralluogo, preventivo, accettato, in corso, chiuso, fatturato, incassato (sospeso tolto il 10/12/2026).
- Modalità: a ore e materiali (prevalente) oppure a preventivo a corpo, con importo del preventivo caricato.
- Voci extra fuori preventivo, aggiunte durante il lavoro.
- Consuntivo automatico: ore per 40 € per operaio, più materiali al prezzo di vendita, più extra. Per i lavori a corpo, confronto con il preventivo (oggi si fa a mano, come sul cantiere Mucci).
- Vista "da fatturare": interventi e cantieri con ore e materiali non ancora fatturati. I conti finali li fa l'amministrazione quando crea la fattura.
- Campi personalizzati creati dall'amministrazione dentro l'app.
- Segnalazione delle certificazioni necessarie e collegamento alla cartella Drive del cantiere.

### 4. Rapportini

- Caricamento della foto, lettura con IA, schermata di verifica con foto e dati affiancati (flusso nella sezione sul rapportino cartaceo).
- Un rapportino per squadra e per intervento, con uno o più operai.
- Dati (modulo approvato il 7 dicembre 2026, vedi [rapportini.md](rapportini.md)): data, cliente e tipo (privato, azienda, magazzino), indirizzo, squadra con orari, lavoro svolto, materiali con quantità e unità, extra a parole e in tabella (materiale, quantità, unità, ore, numero di operai), stato del lavoro, note.
- Stato del rapportino: da verificare, registrato, fatturato. Nessun rapportino può restare senza cantiere o intervento.
- Lo stato del lavoro scritto dal tecnico (sopralluogo, preventivo da fare, in corso, chiuso) aggiorna il lavoro dopo la conferma dell'ufficio.

### 5. Ore e attività interne

- Per ogni operaio e giornata: entrata, pausa, uscita, dove ha lavorato e cosa ha fatto.
- Ore di cantiere (fatturabili) e attività interne come magazzino e ufficio (non fatturabili), registrate così come sono scritte.
- Export mensile delle ore per operaio per il consulente paghe, nel formato dell'Excel che usa oggi Martina.
- Niente GPS; i tecnici esterni non registrano ore.

### 6. Personale

- Anagrafica con alias (i soprannomi scritti sui rapportini), qualifiche, patentini, corsi sulla sicurezza, visite mediche, DPI consegnati.
- Le scadenze di patentini, corsi e visite alimentano il calendario delle scadenze.

### 7. Magazzino e articoli

- Circa 1.065 articoli, materiali e lavorazioni, con il codice delle etichette interne, descrizione, fornitore abituale, costo netto d'acquisto, percentuale di ricarico e prezzo di vendita; export e reimport in Excel con il codice come chiave.
- Una sola sede e un solo magazzino.
- Schermata sul TC22: il tecnico sceglie il suo nome e il cantiere, legge le etichette, indica le quantità e conferma uscite e rientri.
- Bolle dei fornitori inserite a mano dall'amministrazione: se la merce va direttamente in cantiere (circa il 35%) si carica sul cantiere, se è un reintegro si carica in magazzino.
- Inventario fisico prima dell'avvio.
- In futuro: scorte minime, avvisi di riordino, inventari periodici, matricole delle macchine installate.

### 8. Attrezzature

- Elenco delle attrezzature particolari, a costo zero e fuori dalle fatture, singole o a gruppi con un solo codice, e registro di chi le ha prese e chi le ha riportate, quando e per quale cantiere, dalla stessa schermata del TC22.

### 9. Fatture e incassi

- Per ogni cantiere: fatture emesse con tipo (acconto o saldo), numero, data, importo, incassata sì o no.
- Le fatture non si emettono dall'app.

### 10. Certificazioni

- Tipi: dichiarazione di conformità, F-gas, CURMIT.
- Per ogni cantiere o intervento: quali servono, stato (da fare, fatta, consegnata), data, file.
- Vista dedicata con tutto ciò che è ancora da fare, anche su cantieri già incassati.

### 11. Scadenze e calendario

- Tipi: manutenzioni dei clienti, controlli F-gas, contratti di manutenzione con le aziende, patentini, furgoni (tagliandi, gomme, assicurazione), taratura degli strumenti, garanzie.
- Anticipo dell'avviso impostabile per ogni scadenza.
- Avvisi all'amministrazione via email; scadenze visibili in Google Calendar tramite un calendario collegato in sola lettura.

### 12. Documenti

- I file restano su Google Drive: dichiarazioni di conformità, foto, schemi, libretti d'impianto, documenti sulla sicurezza, preventivi fatti in Google Docs.
- Ogni cantiere ha il collegamento alla sua cartella.
- Le foto usabili per i social si segnano caso per caso.

### 13. Import, export e integrazioni

- Import ed export Excel e Google Sheets per clienti, articoli, personale e cantieri.
- Lettura dei rapportini con l'API di Claude a consumo.
- Collegamenti con Make e Zapier e, più avanti, con Claude per fare domande sui dati.

## Richieste per le fasi successive

Raccolte il 7 dicembre 2026 da Manu e Simone; sono anche nel Notion di Idroservice come attività "Idea per dopo". Non hanno ancora una fase.

- **Etichette stampate.** Un controllo che dice quali articoli hanno già l'etichetta e quali ne hanno bisogno, poi un modo rapido per verificare in magazzino quelle già attaccate.
- **Cruscotto dei fornitori.** Solo i fornitori di materiale e attrezzature (non energia, marketing e simili): dalle fatture in ingresso, costi di trasporto, aumenti di prezzo, ricarico che si stringe, tutto ciò che accende un campanello su un fornitore.
- **Fatture in ingresso, pagamenti e previsione di spesa.** Ricevere nell'app tutte le fatture elettroniche passive, segnare i pagamenti e vedere la spesa prevista mese per mese. Da capire quale programma di fatturazione usa Idroservice e se ha delle API: per un'altra azienda di Simone il programma è Sportello Cloud di Sistemi, con API REST a token ([documentazione](https://supporto.sistemi.com/?man=7823&sch=917179&codlinea=SPORTELLOC)).

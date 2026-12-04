# Rapportini

Parte del documento mastro (vedi [README](README.md)). Il modello cartaceo nuovo e l'analisi dei 5 rapportini reali usati per disegnare il database.

## Il rapportino cartaceo

Il rapportino resta di carta, stampato vuoto e compilato a penna dai tecnici; lo si migliora aggiungendo i campi che mancano, così l'IA trova tutto in un posto fisso. Il modello nuovo si prepara nella fase 2.

| Campo | Modello attuale | Modello nuovo |
| --- | --- | --- |
| Ordine di lavoro N° | Presente, quasi sempre vuoto | Proposta: togliere dal modello |
| Data | Presente | Uguale |
| Operaio/i | Una riga, soprannomi | Una riga per operaio (fino a 3) con entrata, inizio pausa, fine pausa, uscita |
| Cliente | Solo cognome | Uguale |
| Via | Solo via | Proposta: via, civico e comune |
| P.IVA/CF e telefono | Presenti, sempre vuoti | Proposta: togliere dal modello, li ha il CRM |
| Tipo di intervento | Testo libero | Uguale |
| Alle ore | Un solo intervallo, scritto in modi diversi | Sostituito dagli orari per operaio |
| Materiali impiegati e importo | Presenti | Uguale, con colonna quantità separata |
| Extra fuori preventivo | Scritti a margine | Riquadro dedicato |
| Esito | Assente | Caselle: concluso, da ripassare |
| Materiale da ordinare | Assente | Riquadro dedicato |
| Matricola dell'impianto | Assente | Campo dedicato |
| Altre ore della giornata (magazzino, ufficio) | Scritte a margine o nelle note | Riquadro dedicato con orari |
| Consuntivo ore e totale € | Presenti, calcolati a mano | Da togliere: li calcola l'app |
| Note operaio | Presenti | Uguali |

**Flusso di caricamento**

1. Il tecnico compila il modulo vuoto e lo consegna in amministrazione.
2. Martina lo fotografa o lo scansiona e lo carica nell'app.
3. L'IA legge data, operai (riconosciuti dagli alias), orari, descrizione, materiali, importi, extra, esito, materiale da ordinare, matricola e note, e propone cliente e cantiere in base a cognome e via.
4. Nella schermata di verifica Martina vede la foto accanto ai dati, con i campi incerti evidenziati e i materiali abbinati agli articoli del magazzino; corregge e conferma cantiere o intervento.
5. Alla conferma le ore entrano nel registro presenze, materiali ed extra vanno sul cantiere, il consuntivo si aggiorna e l'intervento compare tra quelli da fatturare. Con esito "da ripassare" parte un promemoria.
6. La foto originale resta allegata al rapportino.

Se l'IA non è disponibile, lo stesso modulo si compila a mano nella stessa schermata.

## Analisi dei 5 rapportini reali

I 5 rapportini esaminati il 2 dicembre 2026 confermano che il problema non è scrivere i dati ma collegarli: 4 rapportini di 4 squadre diverse sullo stesso cantiere Caporalini, ore e importi calcolati a mano, ore interne scritte a margine.

| Data | Cliente e via | Squadra | Orari | Ore | Importo scritto | Da notare |
| --- | --- | --- | --- | --- | --- | --- |
| 19/11/2026 | Mucci, via Abbadia | Manu, Ste | 8:00-13:00 | 5 + 5 | 400 € | Nota: la doccia richiede un listello a terra. In alto i conti a mano del cantiere: preventivo idrico 10.180 € più elettrico 4.600 €, acconto 9.000 €, saldo 5.780 €, 77 ore elettrico e 114 ore idraulico a 40 € |
| 13/11/2026 | Caporalini, via Abbadia | Manu, Marco | 10:30-14:30 | 4 + 4 | 160 + 160 €, materiali 350 € "extra" | Data corretta a penna da 12 a 13. Nelle note: 15:30-16 magazzino |
| 12/11/2026 | Caporalini, via Abadia | Nico, Ste | 8:00-12:30 e 13:30-18:00 | 9 + 9 | 720 € | Pausa ricavabile solo dagli orari. Spunta a margine |
| 02/11/2026 | Caporalini, via Abbadia | Fra, Simo | 10-12 | 2 + 2 | 160 € | Unico con numero d'ordine (1). A piè di pagina: 8-10 e 14-18 ufficio. Spunta a margine |
| 21/10/2026 | Caporalini, via Abbadia | Lillini | 14-18 | 4 | 160 € | Materiali con codice (GW 24211 e simili). Spunta a margine |

**Cosa ne deriva per l'app**

- Il cliente è scritto solo per cognome e la via in più modi (Abbadia, Abadia), senza civico: l'IA propone il cantiere, ma la conferma resta all'amministrazione.
- Gli operai sono scritti con soprannomi: servono gli alias nell'anagrafica del personale.
- Gli orari cambiano forma ogni volta e la pausa non è scritta: il modello nuovo ha caselle fisse per operaio.
- Le ore di magazzino e ufficio finiscono a margine: nel modello nuovo hanno un riquadro, nell'app diventano attività interne.
- Gli importi sono ore per 40 € per operaio, calcolati a mano: li calcola l'app.
- Gli extra fuori preventivo sono scritti a penna: nel modello nuovo hanno un riquadro, nell'app sono voci del cantiere.
- Le note contengono lavori ancora da fare: servono l'esito "da ripassare" e un promemoria.
- Sul cantiere Mucci il consuntivo si confronta a mano con il preventivo: l'app lo mostra da sola.
- I materiali sono scritti a parole ("5 valvole RBM 3/8") o con codice: l'abbinamento funziona solo con un'anagrafica articoli pulita.
- Le spunte a margine sembrano indicare i rapportini già contabilizzati: nell'app diventano lo stato del rapportino.

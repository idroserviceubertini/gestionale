# Rapportini

Parte del documento mastro (vedi [README](README.md)). Il modello cartaceo nuovo e l'analisi dei 5 rapportini reali usati per disegnare il database.

## Il rapportino cartaceo

Il rapportino resta di carta, stampato vuoto e compilato a penna dai tecnici; lo si migliora aggiungendo i campi che mancano, così l'IA trova tutto in un posto fisso. Il modulo nuovo è stato approvato da Manu e Simone il 7 dicembre 2026 (bozza 4, manca il parere di Francesco): il sorgente stampabile in A4, fronte e retro, è [modulo-rapportino.html](modulo-rapportino.html). Non ha firma.

| Campo | Modulo attuale | Modulo nuovo |
| --- | --- | --- |
| Ordine di lavoro N° | Presente, quasi sempre vuoto | Tolto |
| Data | Presente | Con il "20" dell'anno già stampato, per non avere date incomplete |
| Operaio/i | Una riga, soprannomi | Squadra: 6 righe (fino a tre squadre da due) con entrata, inizio pausa, fine pausa, uscita |
| Cliente | Solo cognome | Cliente più Tipo: privato, azienda o magazzino |
| Via | Solo via | Via e numero civico, comune |
| P.IVA/CF e telefono | Presenti, sempre vuoti | Tolti, li ha il CRM |
| Tipo di intervento | Testo libero | Lavoro svolto, 6 righe |
| Alle ore | Un solo intervallo, scritto in modi diversi | Sostituito dagli orari per operaio |
| Materiali impiegati e importo | Presenti | Solo sul retro: descrizione, quantità, unità, 18 righe (se non bastano, secondo modulo con stessa data e cliente); niente codice né importo |
| Extra fuori preventivo | Scritti a margine | Davanti descritti a parole; sul retro tabella con materiale, quantità, unità, ore e numero di operai, 10 righe |
| Esito | Assente | Stato del lavoro: sopralluogo, preventivo da fare, in corso, chiuso (sospeso tolto il 10/12/2026, bozza 5) |
| Materiale da ordinare | Assente | Non previsto |
| Matricola dell'impianto | Assente | Non prevista |
| Altre ore della giornata (magazzino, ufficio) | Scritte a margine o nelle note | Non previste: il magazzino è un rapportino con Tipo magazzino, l'ufficio si gestisce nelle ore |
| Consuntivo ore e totale € | Presenti, calcolati a mano | Tolti: li calcola l'app |
| Note operaio | Presenti | Note, 5 righe |

**Flusso di caricamento**

1. Il tecnico compila il modulo vuoto e lo consegna in amministrazione.
2. Martina lo fotografa o lo scansiona e lo carica nell'app.
3. L'IA legge data, operai (riconosciuti dagli alias), orari, cliente e tipo, via e comune, lavoro svolto, materiali, extra, stato del lavoro e note, e propone cliente e cantiere in base a cognome e via. Con tipo magazzino le ore diventano attività interna.
4. Nella schermata di verifica Martina vede la foto accanto ai dati, con i campi incerti evidenziati e i materiali abbinati agli articoli del magazzino; corregge e conferma cantiere o intervento.
5. Alla conferma le ore entrano nel registro presenze, materiali ed extra vanno sul cantiere, il consuntivo si aggiorna e l'intervento compare tra quelli da fatturare. Lo stato scritto dal tecnico si propone come nuovo stato del lavoro, con la conferma dell'ufficio.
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

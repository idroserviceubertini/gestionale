# Ore: l'Excel di Martina

Parte del documento mastro (vedi [README](README.md)). Com'è fatto il file "ORARIO LAVORO GIORNALIERO" con cui l'ufficio tiene oggi le ore, ricevuto il 7 dicembre 2026. Il file non è nel repository perché contiene le ore delle persone: una copia è nei file del progetto Claude di Idroservice. Serve per l'export mensile della fase 2, che deve dare a Martina la stessa griglia con i conti già fatti.

## Com'è fatto

- Un foglio per anno (dal 2023) e, dentro, un blocco per mese, uno sotto l'altro.
- Ogni blocco ha una riga per ogni giorno del mese, sabati e domeniche compresi, e una colonna per persona. Francesco, Marco e Simone hanno anche una colonna Ufficio accanto a quella dei lavori.
- Nella cella ci sono le ore del giorno in decimali, a mezz'ore (8; 9,5), oppure una parola: FERIE, MALATTIA, MATERNITA', NO, CORSO, FIERA o il nome di una fiera.
- Sotto ogni mese ci sono la riga **ex**, gli straordinari, cioè la somma delle ore oltre le 8 di ogni giorno scritta a mano come formula (=1+0,5+...), e la riga **Buoni pasto**, cioè i giorni lavorati. In qualche mese c'è anche il totale delle ore.
- I permessi stanno nei commenti delle celle ("preso 0,5 il 08/01/2026"); nella prima colonna ci sono note sull'invio per le buste paga.
- L'ultima colonna è un diario del giorno scritto da Martina: squadre, orari, cliente e lavoro ("MANU+MARCO: 8-12.30 / 14-17.30 cliente, via, lavoro"). È la copia a mano dei rapportini: con i rapportini nell'app non serve più.

## Cosa ne viene per l'app

- Ore per persona e giorno dai rapportini (cantieri, interventi e magazzino) e dalle attività interne; ferie, malattia, maternità, permessi, corsi e fiere come assenze o attività con il loro nome.
- Export mensile con la stessa griglia: giorni per righe, persone per colonne, ufficio separato dove serve, e sotto straordinari e buoni pasto calcolati.
- Squadre fino a sei persone sullo stesso lavoro: per questo il modulo del rapportino ha sei righe.

## Ore d'ufficio (7 dicembre 2026)

Le ore d'ufficio non passano dal rapportino: si scrivono nella scheda Ore di Ore e personale, per persona e giorno, come quantità (3,5), con una descrizione facoltativa, e si modificano o eliminano da lì. A fine anno la stessa scheda dice quante ore è costato l'ufficio, persona per persona e mese per mese. Le ore di magazzino arrivano dai rapportini con tipo Magazzino. Il costo in euro dell'ufficio richiederebbe un costo orario per persona, che oggi l'app non ha: se servirà, va deciso.

## Da chiedere a Martina

- Gli straordinari sono sempre le ore oltre le 8 di ogni giorno, anche il sabato? In alcuni mesi una persona non ha la riga ex pur avendo giornate da 10 ore.
- Il buono pasto spetta per ogni giorno lavorato, anche mezza giornata e sabato?
- Cosa vuol dire "NO" in una cella?
- A chi va il file per le buste paga e in che formato lo vuole?

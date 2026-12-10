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

## Nell'app (9 dicembre 2026)

Le assenze si segnano in Ore e personale, scheda Assenze; la griglia del mese è nella scheda Mese per le paghe, con il file Excel da scaricare (versione 0.9.0). In attesa delle risposte di Martina, le regole sono state ricavate dal suo Excel dal 2024 al 2026, confrontando per ogni persona e mese la riga ex e i buoni pasto con le ore dei giorni:

- **Straordinari (ex)**: dal lunedì al venerdì le ore oltre 8 al giorno, il sabato tutte le ore. Torna in 161 mesi-persona su 190; con le sole ore oltre le 8, anche il sabato, in 137. Le differenze sono quasi sempre di mezz'ora o un'ora. I titolari non hanno la riga ex; un tecnico in alcuni mesi neppure.
- **Buoni pasto**: i giorni dal lunedì al venerdì con almeno 6 ore circa. Il sabato non dà il buono, e nemmeno i giorni corti (1,5, 4, 5 ore); per chi lavora mezza giornata fissa il buono spetta. Le soglie da 5,5 a 7 ore tornano in circa 3 mesi su 4. Il 10/12/2026 Manu ha deciso: il buono spetta solo con la giornata intera, 8 ore.
- **Festivi**: il 4 maggio, San Ciriaco, è festivo (rosso e vuoto nel 2026).
- **"NO"**: compare quasi solo nelle colonne dei titolari (oltre 120 volte): forse un giorno non lavorato o non pagato. Nell'app si segna come Altro con la parola NO.
- Altre parole trovate: PATERNITA', FESTA (l'8 dicembre 2023), CORSO MILANO, FIERA, "8?" e "4?" (ore incerte).

## Da chiedere a Martina

- Gli straordinari sono sempre le ore oltre le 8 di ogni giorno, anche il sabato? In alcuni mesi una persona non ha la riga ex pur avendo giornate da 10 ore.
- Il buono pasto spetta per ogni giorno lavorato, anche mezza giornata e sabato?
- Cosa vuol dire "NO" in una cella?
- A chi va il file per le buste paga e in che formato lo vuole?

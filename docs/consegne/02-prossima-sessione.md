# Prossima sessione: personale

Questa pagina dice da dove si riparte. Si aggiorna alla fine di ogni sessione di sviluppo.

## Dove siamo (3 dicembre 2026)

Fase 1, terza sessione chiusa: versione 0.3.0. Oltre ad accesso, Home, Clienti, Impostazioni e Guida funzionano:

- **Cantieri e interventi**: elenco con ricerca per numero, titolo, cliente, via, comune e nomi dei rapportini; filtri per tipo, stato (anche "aperti") e cliente; controlli; ordinamento. Scheda con riepilogo economico in cima, tipo, stato, titolo, cliente scelto dall'anagrafica, luogo dei lavori con "Uguale al cliente", modalità a consuntivo o a preventivo con l'importo, date, descrizione, note, nomi scritti dagli operai sui rapportini e campi personalizzati. Sotto la scheda: extra; certificazioni e pratiche come specchietto di cosa manca per rilasciarle (dichiarazione di conformità per tipo di impianto, libretto di impianto, CURMIT, F-gas, estensione della garanzia); link a Drive con titolo. Avviso se il cliente ha già lavori aperti. Uso descritto in [Cantieri e interventi](../uso/04-lavori.md).
- **Scheda cliente**: riepilogo economico dei lavori accettati; la sezione "Cantieri e interventi" mostra i lavori con quanto resta da fatturare e crea un lavoro nuovo con il cliente già scelto; in fondo alla scheda i campi personalizzati dei clienti.
- **Impostazioni**: gestione dei campi personalizzati di lavori e clienti.
- **Database**: migrazioni `lavori_numerazione`, `lavori_numerazione_valori_predefiniti` e `lavori_certificazioni_e_link` (vedi [Database](../tecnica/02-database.md)).

Dati di prova: il cantiere 2026/001 di Tesori Serena a Sirolo (a preventivo, importo da inserire, 4 extra per 995 euro, preso da 8 rapportini dal 3 novembre all'1 dicembre 2026) e l'intervento 2026/002 di Sestilli Fiorisa (sostituzione caldaia del 18 novembre 2026, comune da completare, certificazioni e pratiche da completare, compresa l'estensione della garanzia). Nel database ci sono i 323 clienti dell'esportazione di Levante: si tengono, l'integrazione più pulita si valuta nelle fasi finali.

## Decisioni prese in questa sessione

- Numero dei lavori per anno, 2026/001, con un solo contatore per cantieri e interventi; più di 3 cifre se servono.
- Indirizzo dei lavori sempre scritto, anche se uguale a quello del cliente.
- Dati mancanti o contrastanti: mai un blocco che fermi l'ufficio, sempre un controllo visibile e filtrabile.
- Stati confermati: sopralluogo, preventivo, accettato, in corso, sospeso, chiuso, fatturato, incassato. Dal caricamento di un rapportino un cantiere nuovo parte da "in corso", un intervento da "chiuso"; creati a mano, cantiere da "sopralluogo" e intervento da "in corso".
- Modalità chiamate "a consuntivo" e "a preventivo" (nel database restano `ore_materiali` e `a_corpo`).
- Il cliente del lavoro è chi paga (privato, azienda o ente): non serve distinguere committente e cliente finale.
- Più link a Drive per lavoro, ognuno con il suo titolo.
- Certificazioni e pratiche come specchietto di cosa c'è e cosa manca per rilasciarle, con spunte e senza i valori: dichiarazione di conformità per tipo di impianto (idrico, elettrico, termico, condizionamento, gas) con proprietario verificato, informazioni e piantine dello stabile; F-gas con la foto dell'etichetta mandata dal tecnico; CURMIT con matricola, modello e PDR (caldaia) o POD (pompa di calore); libretto senza requisiti; estensione della garanzia di caldaie e condizionatori, conclusa quando è caricata sul portale.
- Riepilogo economico nella scheda del lavoro e in quella del cliente.
- Magazzino (fase 3): il tecnico crea carichi e scarichi con un nome libero, che l'ufficio assegna a un lavoro già creato o da creare.
- Sostituzione caldaia: dichiarazione di conformità, libretto di impianto (se va rifatto è a pagamento) e iscrizione al CURMIT.
- Il numero d'ordine scritto sul rapportino non interessa all'app: sul modulo nuovo può restare, ma non si usa.

## Come si riparte

1. Collegare alla sessione il repository GitHub `idroserviceubertini/gestionale` e leggere `CLAUDE.md`, questa guida e il documento mastro (link nel [passaggio di consegne](01-passaggio-di-consegne.md)).
2. Creare un ramo per la sessione, per esempio `fase-1-personale`.
3. Il database si raggiunge con il connettore Supabase (progetto `sdclptqtaxwvmwtcmutn`), la pubblicazione è automatica dopo il merge.

## Obiettivo della sessione

| Parte | Cosa deve fare |
| --- | --- |
| Elenco del personale | Interni ed esterni, attivi e no, con ricerca |
| Scheda | Dati della persona, interno o esterno, attivo, soprannomi scritti sui rapportini (tabella `personale_alias`) |
| Controlli | Soprannomi usati da più persone, persone senza soprannome |
| Guida | Pagina d'uso del personale |

## Da preparare prima della sessione

- Nome e cognome delle persone con i soprannomi usati sui rapportini: Manu, Ste, Nico, Fra, Simo, Marco.
- Chi sono "Lino" e "Claudio" del rapportino del 23 novembre 2026 sul cantiere Tesori (lettura incerta): dipendenti, tecnici esterni o altro.
- Quali tecnici sono esterni e se le loro ore si fatturano come quelle dei dipendenti.

## Da ricordare per la sessione rapportini (fase 2)

Emerso dagli 8 rapportini del cantiere Tesori e dall'intervento Sestilli:

- Il cliente si scrive in molti modi ("Serena Tesori", "Serena (Edil 2)", "Serena / Edildue", "Edil No Problem", "Tosori" a matita): la lettura propone il lavoro aperto del cliente e usa `lavori.nomi_rapportini`. Quando l'ufficio conferma un abbinamento con un nome nuovo, il nome si aggiunge al lavoro.
- La via spesso manca o contiene il comune ("via Sirolo"): se il cliente ha un solo lavoro aperto in quel comune, l'app lo propone anche senza via.
- Date incomplete ("23/11/20") o con cifre ripassate: anno dal contesto, avviso se la data cade fuori dal periodo del lavoro o nel futuro.
- Orari e totali corretti a penna: l'app ricalcola ore e importi e segnala se non coincidono con quelli scritti.
- Extra scritti in tre modi (nelle note, cerchiati a margine, evidenziati sotto il riquadro) e a volte parziali, per esempio "4 ore per 2 operai" su 8,5 ore a testa.
- Nella verifica del rapportino serve poter indicare o correggere se il lavoro è a preventivo o a consuntivo. A preventivo il rapportino arriva spesso senza materiali (sparati con la pistola) e ogni riga di ore o materiali si può segnare come extra; a consuntivo ore e materiali si fatturano voce per voce.
- Dal rapportino nasce il lavoro se non esiste: cantiere "in corso", intervento "chiuso".
- I materiali possono superare il riquadro del modulo (22 righe sull'intervento Sestilli): il modulo nuovo ha bisogno di più righe o del retro.

## Lasciato aperto

- Importo del preventivo del cantiere Tesori, comune di via Appennini 3 (Sestilli), categorie di EDILDUE snc ed EDIL NO PROBLEM da controllare in Clienti.
- Fase 3: `movimenti_magazzino` oggi chiede un lavoro su ogni uscita; va ammesso lo scarico con il solo nome, da assegnare.
- Advisor di sicurezza di Supabase "Leaked Password Protection Disabled": si attiva con il piano Pro (vedi [Database](../tecnica/02-database.md)).
- Ricarico predefinito: appena deciso si inserisce da Impostazioni.
- Colonna `lavori.numero`: da togliere con una migrazione quando nessun codice pubblicato la legge più (dopo il merge di questa versione).

## Sessioni successive della fase 1

1. Articoli del magazzino con codice etichetta, costo medio e ricarico.

# Personale

La schermata **Ore e personale** ha cinque schede, in alto: **Personale** raccoglie le persone di Idroservice (tecnici, titolari e ufficio) con i dati principali e i soprannomi con cui firmano i rapportini; **Ore** mostra le ore di ogni persona, dai rapportini e d'ufficio, con il riepilogo dell'anno; **Assenze** tiene ferie, permessi, malattia, maternità e paternità, corsi e fiere; **Corsi e visite** dice chi ha quale corso, patentino o visita e quando scade; **Mese per le paghe** mette tutto insieme nella griglia del mese, con straordinari e buoni pasto, e la scarica in Excel per le buste paga.

## L'elenco

- **Cerca**: trova le persone per nome, cognome, soprannome, qualifica, telefono ed email. Più parole restringono la ricerca.
- **Interni o esterni**: solo il personale interno (dipendenti e titolari) o solo i tecnici esterni.
- **Controlli**: le persone con qualcosa da completare (vedi sotto).
- **Mostra non attivi**: fa vedere anche chi non lavora più con Idroservice.

L'elenco è in ordine di cognome. Accanto al nome compare **Da completare** in arancione se manca qualcosa: passando sopra con il mouse si legge cosa. Ricerca e filtri restano nell'indirizzo della pagina, come negli altri elenchi.

## La scheda

Si apre con un clic su una persona, oppure con **Nuova persona** dall'elenco.

| Campo | Cosa scrivere |
| --- | --- |
| Nome | Obbligatorio |
| Cognome | Se manca la scheda si salva lo stesso, con un avviso |
| Qualifica | Per esempio idraulico, frigorista, segreteria |
| Rapporto | Interno (dipendente o titolare) oppure esterno |
| Mail delle ore al commercialista | Compresa di partenza (la scelta normale) oppure esclusa di partenza, per chi non va nelle buste paga: vedi Manda al commercialista più sotto |
| Come si firma sui rapportini | I soprannomi, uno per riga |
| Telefono ed email | Facoltativi: per i dipendenti non servono e non generano avvisi |
| Note | Quello che serve ricordare |

Oggi tutti i tecnici sono interni; il campo esterno resta per chi arriverà in futuro.

## I soprannomi

Sui rapportini i tecnici scrivono spesso solo il soprannome: Ste, Simo, Fra. Nella scheda se ne scrivono quanti servono, uno per riga. Maiuscole e minuscole non contano: "Ste" e "ste" sono lo stesso soprannome.

Ogni soprannome può appartenere a una sola persona, altrimenti la lettura dei rapportini non saprebbe a chi dare le ore. Se provi a salvare un soprannome che è già di un altro, l'app ti dice di chi è e non salva: scegline uno diverso, per esempio con l'iniziale del cognome ("Marco U.").

Una persona senza soprannomi si salva lo stesso: la lettura dei rapportini la potrà riconoscere solo da nome e cognome.

## Disattivare una persona

Chi non lavora più con Idroservice non si elimina, perché le sue ore devono restare nello storico: si disattiva con **Disattiva** in alto nella scheda. Una persona non attiva non compare nell'elenco (salvo con **Mostra non attivi**) e il terminale di magazzino non la vede più. **Riattiva** la rimette com'era.

## Corsi, patentini e visite

Ogni persona ha i suoi corsi sulla sicurezza, patentini (per esempio F-gas), certificazioni (ICIM, FER) e visite mediche. Si vedono in fondo alla scheda della persona, nel riquadro **Corsi, patentini e visite**, e tutti insieme nella scheda **Corsi e visite**.

**Lo specchietto.** In **Corsi e visite** le persone sono sulle righe e i tipi di corso o documento sulle colonne. Ogni casella ha la data di scadenza dell'ultimo corso di quel tipo: rossa se è scaduto, arancione se è dentro il preavviso, verde se è valido, grigia se non scade (per esempio la formazione generale). Un clic sulla casella apre il documento; su una casella vuota, con il **+**, lo aggiunge già con la persona e il tipo. Di partenza si vedono solo i tipi che almeno una persona ha; **Mostra anche i tipi che nessuno ha** fa vedere tutte le colonne. Sotto lo specchietto ci sono i documenti **Da assegnare**, che non hanno ancora una persona.

**La scheda del documento.**

| Campo | Cosa scrivere |
| --- | --- |
| Persona | Chi ha fatto il corso o la visita. Vuota: resta tra quelli da assegnare |
| Tipo | Il corso, patentino o visita (obbligatorio). I tipi e la loro validità sono in Scadenze, scheda Tipi, tra quelli del Personale |
| Precisazione | Facoltativa: per esempio "Mantenimento", la categoria del patentino, "Aggiornamento" |
| Fatto il | Il giorno del corso, della visita o del rilascio. Si può lasciare vuoto se non si sa |
| Scade il | L'app la propone dalla data più la validità del tipo (per esempio primo soccorso 3 anni); si cambia se sull'attestato è diversa. Vuota se non scade. Per le visite la scrive il medico sul giudizio |
| Giorni di preavviso | Da quanti giorni prima compare tra quelle in scadenza. Vuoto: quello del tipo o delle Impostazioni |
| Ente | Chi ha fatto il corso o rilasciato il documento, per esempio Forma Srl o SINCA. Propone quelli già scritti |
| Attestato su Drive | Il collegamento al file su Google Drive |
| Note | Quello che serve ricordare |

Per le visite mediche si registrano solo le date: nessun dato sanitario, nemmeno l'esito.

**Il rinnovo.** Quando una persona rifà un corso o una visita, apri il documento e premi **Registra il rinnovo**: si apre un documento nuovo con la stessa persona, lo stesso tipo e lo stesso ente, dove scrivi la data nuova (la scadenza si ricalcola). Da quel momento vale il più recente; il vecchio resta nello **Storico** in fondo alla scheda e non compare più tra le scadenze.

Le scadenze di corsi e visite compaiono anche nell'elenco di **Scadenze** (con **Di chi**: Personale) e nel riquadro della Home. I DPI consegnati non si registrano: è stato deciso così l'11 dicembre 2026.

## Le ore

La scheda **Ore** (in alto, accanto a Personale, oppure con il pulsante **Ore** nella scheda di una persona) mostra le ore dell'anno scelto, di un mese o di tutto l'anno, di tutti o di una persona.

| Ore | Da dove arrivano |
| --- | --- |
| Lavori | Dai rapportini di cantieri e interventi: si fatturano alla tariffa oraria |
| Magazzino | Dai rapportini con tipo Magazzino: attività interna, non si fatturano |
| Ufficio | Scritte a mano in questa scheda, come quantità: non si fatturano |

**Inserisci ore d'ufficio.** Le ore passate in ufficio non sono sui rapportini: si scrivono qui con persona, giorno, numero di ore (per esempio 3,5 oppure 3:30) e, se serve, cosa si è fatto. **Aggiungi le ore** le salva; se quella persona ha già ore d'ufficio nello stesso giorno, l'app chiede conferma prima di aggiungerne altre. Sotto, in **Ore d'ufficio inserite**, c'è l'elenco del periodo scelto, con **Modifica** ed **Elimina** su ogni riga e il totale.

**Riepilogo.** Per ogni persona le ore del periodo divise tra lavori, magazzino e ufficio, con il totale. Un clic sul nome mostra solo quella persona.

**Ufficio mese per mese.** Le ore d'ufficio di ogni persona per ogni mese dell'anno, con il totale: a fine anno dice quante ore è costato l'ufficio.

**Giorno per giorno.** Scegliendo una persona e un mese compaiono tutte le sue ore, giorno per giorno: tipo, lavoro e rapportino da cui arrivano (con il link), orari e ore, con il totale del mese. Sotto ci sono anche le sue assenze del mese, con il link alla scheda Assenze.

Le ore dei rapportini si cambiano dal rapportino, non da qui: vedi [Rapportini](07-rapportini.md).

## Le assenze

La scheda **Assenze** raccoglie le giornate in cui una persona non lavora o non è sui lavori: ferie, permessi, malattia, maternità, paternità, corsi, fiere e altro. Sono le parole che oggi si scrivono nelle celle dell'Excel delle ore. Un'assenza non aggiunge ore lavorate: le ore restano quelle dei rapportini e dell'ufficio.

**Segna un'assenza.** Scegli una o più persone (**Tutti** le sceglie tutte, per esempio per la chiusura di Natale), il tipo e il giorno, poi premi **Segna l'assenza**.

- Per più giorni scrivi anche **Al giorno**: l'app segna un giorno per ogni giornata lavorativa del periodo e salta da sola domeniche e festivi; i sabati solo se spunti **Anche i sabati**. Un giorno solo si segna sempre, anche se è sabato.
- Di solito un'assenza vale per tutta la giornata. Per mezza giornata di ferie spunta **Solo alcune ore** e scrivi quante. I **permessi** si segnano sempre a ore (per esempio 0,5 oppure 1:30).
- Le note sono facoltative (per esempio il nome del corso). Con il tipo **Altro** sono obbligatorie: quello che scrivi è la parola che compare nella cella del mese.
- Se una persona ha già la stessa assenza in quel giorno, l'app non la ripete e lo dice. Se segni un'assenza di giornata intera in un giorno in cui la persona ha già ore registrate, l'app lo segnala: controlla quale delle due è giusta.

**Riepilogo.** Per ogni persona, nel periodo scelto con anno, mese e persona in alto: giorni di ferie, ore di permesso, giorni di malattia e così via. I numeri sono giorni interi; le assenze a ore sono indicate con "h".

**Elenco.** Tutte le assenze del periodo, in ordine di giorno. Si eliminano una per volta con **Elimina** o in blocco: spunta le righe (la casella in alto le sceglie tutte) e premi **Elimina le scelte**. Per correggere un'assenza la si elimina e la si segna di nuovo.

## Il mese per le paghe

La scheda **Mese per le paghe** mostra il mese scelto con la stessa griglia dell'Excel delle ore usato finora: un giorno per riga e una colonna per persona. Si cambia mese con **Mese prima** e **Mese dopo** o con le due tendine.

- **Le colonne.** Ci sono tutte le persone interne attive, più chi ha ore o assenze nel mese anche se non è più attivo. Chi nel mese ha sia ore sui lavori sia ore d'ufficio ha due colonne, **Lavori** e **Ufficio**; chi ha solo ore d'ufficio ne ha una. Il nome in alto apre le ore di quella persona giorno per giorno. Se due persone hanno lo stesso nome compare anche l'iniziale del cognome.
- **Le celle.** Le ore del giorno (lavori e magazzino nella colonna principale). Nei giorni senza ore compare la parola dell'assenza di giornata intera: FERIE, MALATTIA, MATERNITA', PATERNITA', CORSO, FIERA o quella scritta con Altro. Sabati in grigio, domeniche e festivi in rosa con il nome della festa.
- **Le note.** L'ultima colonna dice per ogni giorno i permessi, le assenze a ore e quelle con una nota, per esempio "Paolo: permesso 0,5 h".
- **Sotto la griglia.** Straordinari (la riga "ex"), buoni pasto, totale delle ore e, per ogni tipo di assenza presente nel mese, i giorni (o le ore per i permessi).
- **Da controllare.** In alto l'app avvisa se ci sono rapportini del mese ancora da verificare (le loro ore non sono ancora contate, con il link per aprirli) e se qualcuno ha un'assenza di giornata intera in un giorno con ore registrate.

**Le regole.** Gli straordinari sono quelli ricavati dall'Excel delle ore degli ultimi anni; il buono pasto spetta solo a chi ha lavorato la giornata intera, cioè 8 ore. Le due soglie si cambiano nelle Impostazioni, in **Mese delle ore per le buste paga**, e valgono anche per i mesi passati.

| Cosa | Come si calcola |
| --- | --- |
| Straordinari | Dal lunedì al venerdì le ore oltre 8 di ogni giorno; il sabato, la domenica e i festivi tutte le ore |
| Buoni pasto | I giorni dal lunedì al venerdì, non festivi, con almeno 8 ore lavorate |
| Totale ore | Tutte le ore del mese: lavori, magazzino e ufficio |
| Festivi | Capodanno, Epifania, Pasqua e Pasquetta, 25 aprile, 1 maggio, 4 maggio (San Ciriaco, patrono di Ancona), 2 giugno, Ferragosto, Ognissanti, 4 ottobre (San Francesco, dal 2026), Immacolata, Natale, Santo Stefano |

Le ore lavorate contano tutte insieme, lavori e ufficio. Le assenze non cambiano straordinari e buoni pasto.

**Scarica Excel** prepara il file `ore-2026-12.xlsx` (anno e mese scelti) con due fogli:

- il mese, come la griglia sullo schermo: titolo, intestazione con le persone (e Lavori e Ufficio dove servono), una riga per giorno con le parole delle assenze e le note, poi le righe ex, Buoni pasto, Totale ore e le assenze. La riga ex è scritta come somma delle ore in più di ogni giorno (=1,5+0,5+...), come si fa oggi a mano, e il totale è una formula: se si corregge una cella in Excel, il totale si aggiorna. In fondo sono scritte le regole usate.
- **Dettaglio**: ogni riga di ore (data, persona, tipo, lavoro, numero del rapportino, orari, ore, descrizione) e ogni assenza, per i controlli.

**Manda al commercialista** apre, sotto i pulsanti, il riepilogo del mese per le buste paga, senza il file Excel. In **Persone nella mail** si spuntano le persone da mandare: di partenza ci sono tutte tranne chi nella sua scheda ha la mail delle ore al commercialista **Esclusa di partenza** (oggi Simone). Per ogni persona spuntata ci sono le ore lavorate con gli straordinari, i buoni pasto e le assenze (per esempio "Ferie: 2 giorni", "Permesso: 4 ore"), poi le regole usate. **Anteprima del testo della mail** mostra cosa verrà scritto.

- **Scrivi la mail in Gmail** apre una mail nuova già scritta, indirizzata alla mail del commercialista salvata nelle Impostazioni (**Mail del commercialista**). Se la mail non è salvata, il destinatario lo scrivi tu in Gmail. Controlla il testo e premi Invia in Gmail: l'app non manda niente da sola.
- **Stampa o salva in PDF** prepara un foglio A4 con una riga per persona; dalla finestra di stampa si può anche salvare in PDF.
- **Copia il testo** copia il riepilogo, da incollare in un'altra mail o in un messaggio.

Se in alto ci sono cose da controllare, per esempio rapportini del mese ancora da verificare, il riepilogo lo ricorda: è meglio sistemarle prima di mandare il mese, perché le ore di quei rapportini non sono contate.

## I controlli

I controlli segnalano i dati da completare senza mai bloccare il salvataggio.

| Controllo | Quando compare |
| --- | --- |
| Senza soprannome | Persona attiva senza nessun soprannome |
| Senza cognome | Manca il cognome |
| Tutti i dati da completare | Almeno uno dei controlli precedenti |

Nella scheda compare anche l'avviso se l'email è scritta male.

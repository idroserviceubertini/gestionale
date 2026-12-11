# Database

## Dove sta

Supabase, progetto `gestionale` (ref `sdclptqtaxwvmwtcmutn`) nell'organizzazione "Idroservice S.R.L.", regione eu-west-1 (Irlanda), Postgres 17. Dashboard: https://supabase.com/dashboard/project/sdclptqtaxwvmwtcmutn

Il database è uno solo: lo usano la produzione, le anteprime delle pull request e lo sviluppo in locale.

## Migrazioni

Ogni modifica alla struttura è un file SQL in `supabase/migrations/`, applicato una sola volta e in ordine. Il nome del file inizia con la versione registrata da Supabase, così cartella e database restano allineati.

| Versione | Nome | Cosa fa |
| --- | --- | --- |
| 20261203105157 | schema_iniziale | Schema 0.2: tabelle, viste, regole di sicurezza, permessi, archivio per le foto dei rapportini |
| 20261203105240 | permessi_pulizia | Toglie agli utenti l'esecuzione della funzione `rls_auto_enable` di Supabase e i permessi `truncate`, `references` e `trigger` sulle tabelle |
| 20261203130428 | clienti_cellulare | Aggiunge `clienti.cellulare`, separato dal telefono fisso come in Levante, e i commenti su telefono, cellulare e codice esterno |
| 20261203160705 | lavori_numerazione | Numero dei lavori per anno (`anno`, `progressivo`, `codice`) con il contatore `private.contatori_lavori` e il trigger `lavori_numero`; `lavori.nomi_rapportini`; `lavori.cliente_finale_id`; toglie il vincolo che rifiutava i lavori a preventivo senza importo (ora è un controllo dell'app); aggiunge `libretto_impianto` ai tipi di certificazione |
| 20261203160746 | lavori_numerazione_valori_predefiniti | Valori predefiniti formali per `anno` e `progressivo`, così chi crea un lavoro non li deve indicare: li assegna sempre il trigger |
| 20261203180542 | lavori_certificazioni_e_link | Toglie `lavori.cliente_finale_id` (il cliente è chi paga) e `lavori.cartella_drive_url` (i link passano a `documenti_lavoro`, nuovo tipo `cartella`); aggiunge a `certificazioni` il tipo `estensione_garanzia` e le colonne `variante` e `requisiti` |
| 20261204100335 | articoli_magazzino | Articoli: `tipo` (materiale o lavorazione), `marca`, `fornitore_id`, `ubicazione`, `scorta_minima`, `costo_aggiornato_il` con il trigger `articoli_data_costo`; ricarico (`articoli.ricarico_percentuale`, `impostazioni.ricarico_predefinito`) a 4 decimali; `v_articoli` ricreata con il prezzo dal costo netto, non più dalla media tra i fornitori; `fornitori.attivo` e nome unico; attrezzature singole o gruppi (`attrezzature.tipo`, `ubicazione`, tabella `attrezzature_contenuto`) con codice automatico ATT0001; codici unici tra articoli e attrezzature senza distinguere maiuscole e minuscole (trigger `codice_magazzino_unico`); il ruolo magazzino legge le impostazioni |
| 20261204114553 | codici_fornitore | Tabella `articoli_codici_fornitore` (i codici con cui i fornitori chiamano un articolo, unici per fornitore); codice interno automatico degli articoli dal 12973698 (trigger `articoli_codice_automatico`, sequenza `private.codici_articoli`); il ruolo magazzino legge `bolle` e `bolle_righe`, che entrano nella giacenza di `v_articoli` |
| 20261205114033 | carico_bolle_coda | `bolle_righe.costo_unitario` facoltativo (le bolle di solito non hanno prezzi); tabella `righe_da_abbinare` (coda delle righe di bolle e fatture non riconosciute); funzioni `registra_carichi` (carico del foglio Carichi in una sola transazione), `abbina_riga` e `crea_articolo_da_riga` |
| 20261205140506 | crea_articoli_da_righe | Funzione `crea_articoli_da_righe(p_righe)`: crea in blocco un articolo per ogni riga da abbinare scelta, in una sola transazione |
| 20261207122000 | rapportini_ore | Rapportini con i campi del modulo nuovo (`tipo` privato, azienda o magazzino, `comune_scritto`, `extra_scritti`, `stato_lavoro`); il tipo magazzino si registra senza lavoro; ore anche come quantità senza orari (`ore.ore_indicate`, per l'ufficio) e `ore.riga`; `rapportini_materiali.unita_misura`, `riga` e prezzo facoltativo; `voci_extra` con articolo, quantità, unità, prezzo, ore, operai, tariffa e riga; vista `v_ore_mensili`; funzioni `salva_rapportino` ed `elimina_rapportino`. Applicata dallo SQL Editor (il connettore chiedeva una conferma che non arrivava), con la registrazione in `supabase_migrations.schema_migrations` nello stesso script |
| 20261209090729 | rapportini_foto_lettura | Più foto per rapportino (`rapportini.foto text[]`, percorsi nel bucket); `impostazioni.modello_lettura` (Haiku, Sonnet o Opus 5.5, predefinito Sonnet); bucket `rapportini` limitato a JPEG, PNG e WebP fino a 10 MB; funzione `spazio_foto_rapportini()` con numero e peso delle foto archiviate. Applicata dal connettore |
| 20261209140739 | bolle_foto_lettura | Bolle lette dalle foto: tabella `bolle_foto` (foto, stato `da_verificare` o `caricata`, stato e risultato della lettura, fornitore, numero e data letti, `bolla_id` della bolla registrata), solo per l'ufficio; bucket privato `bolle` (JPEG, PNG e WebP fino a 10 MB) con la regola `bolle_ufficio`; funzione `spazio_foto()` con foto e peso per archivio. Applicata dal connettore |
| 20261209171634 | assenze_paghe | Tabella `assenze` (ferie, permessi, malattia, maternità, paternità, corsi, fiere, altro per persona e giorno; `ore` vuoto = giornata intera, obbligatorio per i permessi; una riga per persona, giorno e tipo), solo per l'ufficio; `impostazioni.ore_giornata_normale` (8) e `ore_minime_buono_pasto` (6) per il mese delle ore per le buste paga. Applicata dal connettore |
| 20261209175000 | fatture_registro | Vista `v_lavori_da_fatturare` (lavori da fatturare con numero, luogo, cliente e rapportini da verificare o non fatturati); funzioni `salva_fattura`, `elimina_fattura` e `segna_incasso` per il registro delle fatture emesse. Nessuna tabella nuova: `fatture` e `fatture_lavori` ci sono dallo schema iniziale. Applicata dallo SQL Editor (il connettore chiedeva una conferma che non arrivava), con la registrazione in `supabase_migrations.schema_migrations` nello stesso script |
| 20261210095042 | email_commercialista | `impostazioni.email_commercialista` (facoltativa, con un controllo di forma): destinatario della mail con il riepilogo delle ore del mese. Applicata dal connettore |
| 20261210100612 | personale_riepilogo_commercialista | `personale.al_commercialista` (di partenza vero): chi è spuntato all'apertura della mail delle ore al commercialista. Applicata dal connettore |
| 20261210101500 | buono_pasto_senza_sospeso | `impostazioni.ore_minime_buono_pasto` da 6 a 8, anche come valore di partenza (il buono spetta solo con la giornata intera); lavori e rapportini con stato `sospeso` portati a `in_corso` (nessuno al 10/12/2026). I vincoli su `lavori.stato` e `rapportini.stato_lavoro` accettavano ancora `sospeso` per il codice già pubblicato: tolto da `senza_sospeso_vincoli`. Applicata da Manu nello SQL Editor |
| 20261210111500 | senza_sospeso_vincoli | Secondo passaggio, dopo la pubblicazione della 0.10.0: `lavori_stato_check` e `rapportini_stato_lavoro_check` ricreati senza `sospeso`. Applicata da Manu nello SQL Editor, con a parte `personale.al_commercialista` falso per Simone |
| 20261210120000 | unisci_fornitori | Funzione `unisci_fornitori(p_tieni, p_togli, p_nome)`: unisce un fornitore doppione in quello da tenere (articoli, codici fornitore, bolle, righe da abbinare), con il nome scelto tra i due, poi elimina il doppione. Applicata da Manu nello SQL Editor il 10 dicembre con lo script `sql/2026-12-10-unisci_fornitori.sql` dei file del progetto. |
| 20261210140000 | terminale_uscite_rientri | Terminale TC22: in `movimenti_magazzino` le colonne `da_assegnare` (nome del cantiere scritto dal tecnico), `operazione_id` (righe confermate insieme) e `aggiornato_il` con il trigger; il vincolo che chiedeva lavoro e prezzo su uscite e rientri diventa `movimenti_magazzino_lavoro_o_nome` (lavoro oppure nome, prezzo facoltativo); funzioni `lavori_terminale()`, `registra_uscite_rientri(p)` e, nello schema private, `lavori_per_terminale()` e `operazione_registrata(uuid)`. Applicata da Manu nello SQL Editor il 10 dicembre con lo script `sql/2026-12-10-terminale_uscite_rientri.sql` dei file del progetto. |
| 20261210170000 | uscite_rientri_ufficio | Uscite e rientri in ufficio: vista `v_operazioni_magazzino` (movimenti del terminale raggruppati per operazione con persona, lavoro, cliente, nome da assegnare, righe, righe senza prezzo e valore) e funzioni `correggi_operazione(p)`, `assegna_operazioni(p_operazioni, p_lavoro, p_ricorda_nomi)` ed `elimina_operazione(p_operazione)`, solo per l'ufficio. Nessuna colonna nuova. Applicata da Manu nello SQL Editor il 10 dicembre con lo script `sql/2026-12-10-uscite_rientri_ufficio.sql` dei file del progetto. |
| 20261210170553 | materiali_lavoro | Materiali del lavoro con la regola del 10 dicembre: `v_lavori_consuntivo` ricreata con `valore_materiali` = rapportini + terminale (uscite meno rientri, senza le bolle in cantiere), senza più leggere `impostazioni.fonte_materiali`; in fondo `materiali_da_terminale` e `materiali_senza_prezzo`; `v_lavori_da_fatturare` con `materiali_senza_prezzo` in fondo; commenti su `v_materiali_lavoro` e `fonte_materiali` (non usata, da togliere dopo la pubblicazione della 0.14.0). Solo viste: compatibile con la versione online. Applicata dal connettore |
| 20261210230000 | bolle_dal_rapportino | Bolle consegnate in cantiere collegate dal rapportino: `rapportini_materiali.bolla_id` (con indice) e `bolla_scritta` (numero scritto sul foglio, al massimo 60 caratteri); `movimenti_magazzino.rapportino_materiale_id` (unico, cancellazione a cascata con la riga); `v_articoli` con la giacenza da tutte le bolle, anche quelle consegnate in cantiere; `v_materiali_lavoro` e `v_operazioni_magazzino` senza le uscite create dai rapportini; `v_lavori_da_fatturare` con `bolle_da_collegare` in fondo; `salva_rapportino` che salva bolla e numero scritto e crea le uscite. Compatibile con la versione online. Il connettore chiedeva una conferma che non arrivava: lanciata da Manu nello SQL Editor il 10 dicembre con lo script `sql/2026-12-10-bolle_dal_rapportino.sql` dei file del progetto, con la registrazione in `supabase_migrations.schema_migrations`; verificata, tipi rigenerati |
| 20261210233000 | togli_fonte_materiali | Toglie `impostazioni.fonte_materiali` (e il suo controllo sui valori), secondo passaggio della rimozione: dalla 0.14.0 non la legge nessuna vista o funzione e la 0.15.0 non la scrive. Lanciata da Manu nello SQL Editor il 10 dicembre (script `sql/2026-12-10-togli_fonte_materiali.sql`): verificata, tipi rigenerati, Advisors senza avvisi nuovi |
| 20261210225446 | unisci_articoli | Unione degli articoli doppi: tabella `articoli_codici_uniti` (codici dei doppioni uniti, che le etichette continuano a usare; unici senza badare alle maiuscole, letti anche dal ruolo magazzino); `private.codice_magazzino_unico` controlla anche questi codici (e li toglie quando l'articolo rimasto riprende quel codice come principale), `private.assegna_codice_articolo` li salta; funzione `unisci_articoli(p_tieni, p_togli)`. Applicata dal connettore l'11 dicembre (versione registrata 20261210225446, prima di `bolle_dal_rapportino` perché quella ha una versione scelta a mano): solo aggiunte, compatibile con la versione online |
| 20261211005414 | confezioni_fornitore | Confezioni e ultimo acquisto sul codice del fornitore: `articoli_codici_fornitore` con `unita_misura` e `fattore` (insieme o tutti e due vuoti, vincolo `articoli_codici_fornitore_confezione`), `descrizione`, `ultimo_acquisto`, `ultimo_costo` e `ultimo_costo_il`; funzioni nuove `abbina_riga_con_fattore(p_riga, p_articolo, p_fattore)` e `crea_articolo_da_riga_con_fattore(p_riga, p_descrizione, p_unita_misura, p_fattore)`; `abbina_riga` e `crea_articolo_da_riga` diventano involucri SQL che le chiamano senza fattore; `registra_carichi` accetta l'elenco facoltativo `acquisti`. Solo aggiunte e stessi argomenti: compatibile con la versione online. Applicata dal connettore l'11 dicembre |
| 20261211010444 | codici_produttore | Tabella `articoli_codici_produttore` (marca + codice produttore per articolo, unici su `chiave_marca` e `chiave`, letti anche dal ruolo magazzino); `fornitori.codici_con_marca` (vero per EDIF) e trigger `articoli_codici_fornitore_produttore` (`private.codice_produttore_da_fornitore`) che da ogni codice di questi fornitori ricava il codice produttore (sigla + resto); copiati i 169 codici EDIF già presenti; `unisci_articoli` sposta anche i codici produttore e li conta in `produttore`. Solo aggiunte: compatibile con la versione online. Applicata dal connettore l'11 dicembre |
| 20261209110311 | rapportini_stato_lettura | Stato della lettura dalle foto, che ora continua in sottofondo: `rapportini.lettura_stato` (`in_corso`, `fatta`, `errore`), `lettura_errore` (messaggio per l'ufficio) e `lettura_iniziata_il`; le letture già salvate passano a `fatta`. Applicata dal connettore |

Una migrazione già applicata non si modifica mai: si scrive una migrazione nuova. La procedura è in [Sviluppo](04-sviluppo.md).

## Convenzioni

- Nomi in italiano, minuscolo con trattino basso.
- Stati e tipi sono testo con un controllo `check`, non enum: si cambiano con una migrazione semplice.
- Importi in euro IVA esclusa, `numeric(12,2)`; quantità `numeric(12,3)`.
- Tariffa oraria e prezzi di vendita si copiano sulla riga quando la si registra: se cambiano, i consuntivi già registrati restano quelli.
- La giacenza non si salva: si calcola da movimenti di magazzino e bolle.
- Le tabelle con la colonna `aggiornato_il` la aggiornano da sole a ogni modifica, con un trigger.
- I dati mancanti o che non tornano non si bloccano nel database, salvo quando renderebbero sbagliati i conti: li segnala l'app con i controlli.

## Codici del magazzino

Articoli e attrezzature hanno un codice, quello dell'etichetta letto dal terminale. Un codice indica una cosa sola:

- gli indici unici `articoli_codice_maiuscole` e `attrezzature_codice_maiuscole` su `lower(codice)` impediscono due codici uguali nella stessa tabella senza distinguere maiuscole e minuscole;
- il trigger `codice_magazzino_unico` (funzione `private.codice_magazzino_unico`) su entrambe le tabelle toglie gli spazi ai lati e rifiuta un codice già usato nell'altra tabella;
- il trigger `attrezzature_codice_automatico` (funzione `private.assegna_codice_attrezzatura`) assegna ATT0001, ATT0002 e così via quando un'attrezzatura arriva senza codice, con la sequenza `private.codici_attrezzature`, saltando i codici già usati;
- il trigger `articoli_codice_automatico` (funzione `private.assegna_codice_articolo`) fa lo stesso per gli articoli con il numero di 8 cifre che segue quelli di Levante, dalla sequenza `private.codici_articoli` che parte da 12973698. Il suo nome viene prima di `articoli_codice_unico`: i trigger dello stesso momento partono in ordine alfabetico, quindi il controllo dei doppioni vede già il codice assegnato.

I codici dei fornitori stanno in `articoli_codici_fornitore`: un articolo ne ha quanti servono, anche più di uno per fornitore. La colonna calcolata `chiave` è il codice senza spazi e in maiuscolo, e il vincolo `articoli_codici_fornitore_unico` su (`fornitore_id`, `chiave`) fa sì che per ogni fornitore un codice porti a un solo articolo. Per EDIF il codice comprende la marca (per esempio HIS 1234567), come nella fattura.

Dalla 0.18.0 il codice dice anche la **confezione**: `unita_misura` è l'unità in cui il fornitore vende con quel codice (per esempio `sf`, scritta come la normalizza l'app) e `fattore` quante unità dell'articolo ci sono in una (1 sf = 10 pz ha fattore 10); sono vuote o piene insieme. `preparaCarichi` converte le righe riconosciute con un codice che ha la confezione quando il documento è nell'unità del fornitore o non la scrive: quantità per il fattore, costo diviso per il fattore, unità dell'articolo, e `RigaCarico.conversione` dice com'era sul documento. `descrizione`, `ultimo_acquisto`, `ultimo_costo` (per unità dell'articolo, solo dalle fatture) e `ultimo_costo_il` si aggiornano caricando (elenco `acquisti` di `registra_carichi`: vale il documento più recente) e abbinando.

I **codici produttore** (dalla 0.19.0) stanno in `articoli_codici_produttore`: `marca` e `codice` come scritti, `chiave_marca` (solo lettere e cifre, maiuscolo) e `chiave` (senza spazi, maiuscolo, come per i codici fornitore); il vincolo `articoli_codici_produttore_unico` su (`chiave_marca`, `chiave`) fa sì che una coppia porti a un solo articolo. Per i fornitori con `codici_con_marca` il trigger `articoli_codici_fornitore_produttore` (dopo insert o update di `codice`) copia ogni codice nella forma sigla (2-6 lettere o cifre) + resto, se il resto ha almeno 3 caratteri, senza errori se la coppia c'è già. Il riconoscimento sta nell'app (`src/lib/codiciProduttore.ts`): automatico in `preparaCarichi` solo con il codice nel campo del codice fornitore (intero o senza la prima parola), la marca nella riga e un articolo solo; altrimenti proposta in Da abbinare.

### Articoli doppi

Un doppione si unisce all'articolo giusto con **`unisci_articoli(p_tieni, p_togli)`** (solo ufficio, `security invoker`, tutto in una transazione). Si ferma con un messaggio se i due articoli sono uno materiale e uno lavorazione o se hanno unità di misura diverse (le giacenze non si sommerebbero). Sposta su `p_tieni` codici fornitore (il vincolo unico su fornitore e chiave è già globale, quindi non ci sono doppioni), movimenti di magazzino, righe di bolla, righe dei rapportini, extra, righe di `righe_da_abbinare` e codici uniti; tiene codice, descrizione, unità e ricarico di `p_tieni`, prende il costo più recente dei due (per `costo_aggiornato_il`), completa marca, fornitore, ubicazione, scorta minima e codice esterno se mancano, unisce le note con la riga "Unito con ... il ...". Poi elimina `p_togli` e ne scrive il codice in **`articoli_codici_uniti`** (`articolo_id`, `codice`, `descrizione` del doppione, `unito_il`). Restituisce i conteggi, `codice_unito` e `costo_preso`.

Un codice unito resta un'etichetta valida: il terminale lo cerca per ultimo (`cercaCodice` in `src/lib/terminale.ts`, dopo articoli, attrezzature e codici fornitore) e lo tratta come l'articolo rimasto. Il trigger `articoli_codici_uniti_codice_unico` e `private.codice_magazzino_unico` impediscono che lo stesso codice stia anche su un articolo o un'attrezzatura; se l'articolo rimasto riprende quel codice come principale, la riga dei codici uniti si cancella da sola. L'import degli articoli segnala come errore una riga con un codice unito. L'ufficio può togliere un codice unito dalla scheda dell'articolo quando le etichette vecchie non servono più.

## Bolle, fatture e coda da abbinare

Decisione del 5 dicembre 2026: la bolla è l'unica fonte delle quantità, la fattura l'unica fonte dei costi. L'import non crea mai articoli da solo.

- **Bolle**: ogni bolla va in `bolle` con le sue righe in `bolle_righe`. Una riga riconosciuta ha `articolo_id` ed entra subito in giacenza, anche se la bolla è consegnata in cantiere (dalla 0.15.0: `destinazione = 'lavoro'` con `lavoro_id` dice solo dov'è arrivata; per quelle bolle `prezzo_vendita_unitario` è ancora copiato da `v_articoli` ma non conta più nel conto). Il materiale va al lavoro quando una riga di rapportino cita la bolla (`rapportini_materiali.bolla_id`, vedi sotto). Una riga non riconosciuta nasce senza `articolo_id`, quindi fuori da giacenza e consuntivo, e ha una riga collegata in `righe_da_abbinare` (`bolla_riga_id`, unica, con cancellazione a cascata). `costo_unitario` è facoltativo e solo informativo.
- **Fatture**: non scrivono in `bolle`. Aggiornano `articoli.costo_acquisto` e `costo_aggiornato_il` solo se la data del documento non è più vecchia di quella già registrata; le righe non riconosciute vanno in `righe_da_abbinare` con `origine = 'fattura'` e il costo, una sola volta per fornitore, documento, codice e descrizione.
- **`registra_carichi(dati jsonb)`** riceve dall'app codici fornitore da imparare, bolle con righe, costi, righe di fattura da abbinare e (dalla 0.18.0, facoltativo) `acquisti` `[{fornitore_id, codice, descrizione, data, costo}]` per descrizione, ultimo acquisto e ultimo costo dei codici fornitore, e scrive tutto in una sola transazione: se una bolla è già caricata (vincolo unico su fornitore, numero, data) o qualcosa fallisce, non resta scritto niente.
- **`abbina_riga(p_riga, p_articolo)`** abbina la riga e tutte quelle ancora in coda dello stesso fornitore con la stessa `chiave` (o, senza codice, con la stessa descrizione); aggiunge il codice a `articoli_codici_fornitore`; aggiorna il costo dalle righe di fattura (documento più recente, prezzo più alto); scrive `articolo_id` e, per i lavori, il prezzo di vendita sulle righe di bolla collegate. Rifiuta le lavorazioni. Restituisce quante righe ha abbinato. Dalla 0.18.0 è `abbina_riga_con_fattore(p_riga, p_articolo, null)`.
- **`abbina_riga_con_fattore(p_riga, p_articolo, p_fattore)`** come sopra; con `p_fattore` la riga è in confezioni: le righe del gruppo nella stessa unità della riga scelta si convertono (bolle: quantità per il fattore e costo diviso; fatture: costo diviso per il fattore, anche per il costo dell'articolo) e il codice del fornitore salva unità e fattore. In tutti e due i casi il codice impara descrizione, ultimo acquisto e ultimo costo. Rifiuta un fattore non positivo e il fattore su una riga senza unità.
- **`crea_articolo_da_riga(p_riga, p_descrizione, p_unita_misura)`** crea il materiale con il codice automatico e il fornitore della riga, poi chiama `abbina_riga`. Restituisce id, codice e righe abbinate. Dalla 0.18.0 è `crea_articolo_da_riga_con_fattore(..., null)`: con il fattore l'articolo nasce nell'unità scelta e le righe si convertono.
- **`unisci_fornitori(p_tieni, p_togli, p_nome)`** (solo ufficio, `security invoker`): sposta su `p_tieni` articoli (fornitore abituale), codici fornitore (quelli con la stessa chiave in tutti e due restano di `p_tieni`, gli altri passano), bolle e righe da abbinare; elimina `p_togli` e completa `p_tieni` con nome scelto, partita IVA, telefono, email, codice esterno e note (unite) dell'altro se mancano. Si ferma con un messaggio se le partite IVA sono diverse o se c'è la stessa bolla (numero e data) in tutti e due. Restituisce i conteggi.
- **`crea_articoli_da_righe(p_righe uuid[])`** chiama `crea_articolo_da_riga` per ogni riga ancora `da_abbinare`, con descrizione e unità di misura della riga; salta quelle già abbinate nel frattempo (per esempio perché avevano lo stesso codice di una riga precedente). Tutto in una transazione: se una creazione fallisce non resta niente. Restituisce id, codice, descrizione e righe abbinate di ogni articolo creato.
- Le funzioni sono `security invoker` con `search_path` vuoto: valgono le regole di accesso di chi le chiama, quindi scrive solo l'ufficio. `execute` è dato a `authenticated` e `service_role`, tolto a `anon`.
- `righe_da_abbinare.stato`: `da_abbinare`, `abbinata` (con `articolo_id` e `abbinata_il`), `scartata` (trasporto, imballo e simili: la riga di bolla resta senza articolo).

Il trigger `articoli_data_costo` scrive in `articoli.costo_aggiornato_il` la data di oggi quando il costo cambia, salvo quando la data arriva insieme al costo (per esempio dall'import iniziale da Levante).

## Uscite e rientri dal terminale

Decisioni del 2 e del 10 dicembre 2026: i tecnici usano il TC22 con l'accesso magazzino; un'uscita si registra anche senza lavoro, con il nome scritto dal tecnico, e l'ufficio la assegna dopo.

- **`movimenti_magazzino`**: `tipo` uscita (quantità negativa), rientro (positiva) o rettifica (inventario). Uscite e rientri hanno `lavoro_id` oppure `da_assegnare` (vincolo `movimenti_magazzino_lavoro_o_nome`); `prezzo_vendita_unitario` è copiato da `v_articoli` al momento, vuoto se l'articolo non ha costo. `operazione_id` raggruppa le righe confermate insieme; `da_assegnare` resta anche dopo l'assegnazione, come memoria di cosa aveva scritto il tecnico. Le righe senza lavoro sono fuori dal consuntivo di `v_materiali_lavoro` finché l'ufficio non scrive `lavoro_id`. Le uscite con `rapportino_materiale_id` le crea `salva_rapportino` per le righe prese da una bolla: scalano la giacenza, ma non sono operazioni del terminale (fuori da `v_operazioni_magazzino` e dalla fonte `magazzino` di `v_materiali_lavoro`) e nel conto conta la riga del rapportino.
- **`lavori_terminale()`** (`security invoker`) chiama **`private.lavori_per_terminale()`** (`security definer`, solo ruoli magazzino e ufficio): lavori accettati o in corso con il nome del cliente, perché il ruolo magazzino non legge `clienti`. Sta nello schema private, non esposto dalle API, come le altre funzioni `security definer`.
- **`registra_uscite_rientri(p jsonb)`** (`security invoker`, valgono le regole di chi chiama): `p` ha `operazione_id` (scelto dal terminale), `tipo`, `personale_id` (interno e attivo), `lavoro_id` (accettato o in corso) oppure `da_assegnare` (al massimo 200 caratteri), `note` e `righe` con `articolo_id` e `quantita` positiva (al massimo 300 righe). Rifiuta articoli non attivi e lavorazioni; tutto in una transazione. Se `private.operazione_registrata(operazione_id)` dice che l'operazione c'è già (il ruolo magazzino non legge i movimenti), non scrive niente e risponde `gia_registrata: true`: così una conferma ripetuta dopo una risposta persa non registra due volte. Un blocco consultivo sull'id evita due conferme contemporanee.
- Il ruolo magazzino conserva la regola `magazzino_registra` per inserire direttamente, ma l'app passa sempre dalla funzione.
- **`v_operazioni_magazzino`** (`security_invoker`): uscite e rientri raggruppati per `coalesce(operazione_id, id)`, con data, tipo, persona, lavoro (numero, titolo, stato, cliente), `da_assegnare`, note, numero di righe, righe senza prezzo e `valore` (prezzo per quantità, positivo per le uscite e negativo per i rientri). Il magazzino non legge i movimenti, quindi non la vede. Raggruppa tutti i movimenti a ogni lettura: con molti anni di dati si potrà limitare per periodo.
- **`correggi_operazione(p jsonb)`** (`security invoker`, solo ufficio): `p` ha `operazione_id`, `tipo`, `personale_id`, `lavoro_id` (anche chiuso o fatturato) oppure `da_assegnare`, `note`, `ricorda_nome`, `righe` con `id`, `quantita` positiva e `prezzo` (se manca resta quello di prima, `null` lo toglie) e `togli` con gli id da eliminare. Tipo, persona, lavoro e note valgono per tutte le righe e il segno delle quantità segue il tipo; con un lavoro scelto `da_assegnare` non cambia. Rifiuta righe di altre operazioni e la correzione che toglie tutte le righe. Con `ricorda_nome` il nome scritto dal tecnico entra in `lavori.nomi_rapportini`, dove lo cerca il terminale. Tutto in una transazione, con le righe bloccate.
- **`assegna_operazioni(p_operazioni uuid[], p_lavoro uuid, p_ricorda_nomi boolean)`** (solo ufficio): scrive il lavoro su tutte le righe delle operazioni scelte e, se richiesto, aggiunge i nomi scritti ai nomi del lavoro. **`elimina_operazione(p_operazione uuid)`** (solo ufficio) elimina tutte le righe di un'operazione: le rettifiche d'inventario non si toccano.

## Rapportini e ore

Decisioni del 7 dicembre 2026: il rapportino segue il modulo cartaceo nuovo; le ore di magazzino sono un rapportino con tipo magazzino; le ore d'ufficio si scrivono come quantità per persona e giorno.

- **`salva_rapportino(p jsonb)`** scrive rapportino, ore della squadra, materiali ed extra in una transazione e restituisce l'id. Con `p.id` vuoto crea il rapportino già `registrato`; con un id esistente lo aggiorna, cancella ore, materiali ed extra di quel rapportino e li riscrive da `p`. Rifiuta un rapportino senza data, senza lavoro (salvo il tipo magazzino) o già fatturato. Le ore hanno `tipo = 'lavoro'` con la tariffa ricevuta o, se vuota, quella di `impostazioni`; con tipo magazzino sono `tipo = 'magazzino'`, senza lavoro né tariffa, e materiali ed extra sono rifiutati. L'importo di ogni extra è `quantità × prezzo + ore × operai × tariffa`, arrotondato al centesimo. Ogni riga dei materiali può avere `bolla_id` e `bolla_scritta`: per ogni riga con bolla e con un articolo di tipo materiale, su un rapportino con lavoro, crea un'uscita in `movimenti_magazzino` legata alla riga (`rapportino_materiale_id`), alle 12 del giorno del rapportino, con il prezzo della riga e la nota "Rapportino n. X, bolla Y". Le uscite si rifanno a ogni salvataggio, perché le righe si cancellano e si riscrivono (la cancellazione a cascata toglie quelle vecchie). Con `ricorda_nome` aggiunge il nome scritto sul foglio a `lavori.nomi_rapportini` (se non c'è già, senza badare alle maiuscole); con `aggiorna_stato_lavoro` porta il lavoro allo `stato_lavoro` scritto dal tecnico.
- **`elimina_rapportino(p_id)`** cancella gli extra del rapportino e poi il rapportino (ore e materiali vanno a cascata). Rifiuta i rapportini fatturati.
- Le due funzioni sono `security invoker` con `search_path` vuoto: valgono le regole di accesso di chi le chiama, quindi scrive solo l'ufficio. `execute` è dato a `authenticated` e `service_role`, tolto a `anon`.
- **`ore`**: una riga ha gli orari (`entrata` e `uscita`, pausa facoltativa) oppure solo la quantità `ore_indicate`, mai tutte e due (vincolo `ore_orari_o_quantita`). La colonna generata `ore` vale `ore_indicate` se c'è, altrimenti uscita meno entrata meno la pausa. Le ore d'ufficio sono righe con `tipo = 'ufficio'`, `ore_indicate` e una descrizione facoltativa, scritte direttamente dall'app.
- **`rapportini`**: un rapportino registrato ha la data e il lavoro, salvo il tipo magazzino, che non può avere un lavoro (vincoli `rapportini_registrato_completo` e `rapportini_magazzino_senza_lavoro`). `stato_lavoro` è lo stato scritto dal tecnico: sopralluogo, preventivo (da fare), in corso, chiuso (sospeso non c'è più dal 10/12/2026: la lettura dei moduli vecchi lo trasforma in in corso).
- **`rapportini_materiali.prezzo_unitario`** può mancare: la riga ha allora `importo` vuoto, resta fuori da `v_materiali_lavoro` e l'app la segnala.
- **`rapportini_materiali.bolla_id`** collega la riga alla bolla da cui viene il materiale ("vedi bolla" sul foglio); `bolla_scritta` tiene il numero come l'ha scritto il tecnico (o "senza numero"), anche finché la bolla non è caricata o collegata. La lettura delle foto non cambia: il numero lo ricava l'app dalla descrizione letta (`src/lib/bolleCantiere.ts`, `bollaNelTesto`) e collega da sola la bolla quando il numero corrisponde a una sola bolla caricata (le cifre senza zeri davanti, a pezzi: "5.092 MAG.001" corrisponde a 5092). Una bolla citata da un rapportino non si può cancellare finché la riga la cita (chiave esterna senza cascata).
- La colonna `riga` di ore, materiali ed extra tiene l'ordine del foglio: le righe salvate nella stessa transazione hanno lo stesso `creato_il`.

### Fatture emesse e incassi

Fase 2, blocco 4 (9 dicembre 2026): le fatture si emettono con il programma di fatturazione, il gestionale ne tiene il registro. Una fattura ha cliente, tipo (`acconto` o `saldo`), numero (unico nell'anno: indice `fatture_numero_anno`), data, imponibile, totale con IVA facoltativo, incasso; `fatture_lavori` dice quali lavori dello stesso cliente copre e con quale parte di imponibile. Fatturato e incassato di ogni lavoro (`v_lavori_consuntivo`) sono la somma di queste parti.

- **`salva_fattura(p jsonb)`** registra o modifica una fattura in una transazione e restituisce `{ id, rapportini, lavori }`. Controlla cliente, numero, data, tipo, almeno un lavoro, lavori tutti del cliente e senza doppioni, parti non negative e imponibile maggiore di zero; l'imponibile della fattura è la somma delle parti di `p.lavori`. Un numero già usato nell'anno dà un messaggio chiaro. Modificando, riscrive le righe di `fatture_lavori` e rimette `registrato` i rapportini che la fattura aveva segnato. Con `rapportini_fino_al` segna `fatturato` (con `fattura_id`) i rapportini registrati dei lavori fino a quel giorno; con `lavori_fatturati` porta a `fatturato` i lavori non ancora fatturati o incassati.
- **`elimina_fattura(p_id)`** rimette `registrato` i rapportini della fattura e la cancella (le righe di `fatture_lavori` vanno a cascata); restituisce quanti rapportini sono tornati da fatturare. Lo stato dei lavori non cambia.
- **`segna_incasso(p_fatture uuid[], p_data date, p_lavori_incassati boolean)`** segna incassate le fatture con la data; con `p_lavori_incassati` porta a `incassato` i lavori `fatturato` che hanno tutte le fatture incassate e residuo da fatturare zero o meno. Restituisce `{ fatture, lavori }`. Per togliere un incasso l'app aggiorna la fattura con `salva_fattura`.
- Le tre funzioni sono `security invoker` con `search_path` vuoto, come quelle dei rapportini: scrive solo l'ufficio.
- Un rapportino `fatturato` non si modifica né si elimina (`salva_rapportino` ed `elimina_rapportino` lo rifiutano); il vincolo `rapportini_check1` vuole la `fattura_id`.
- **Lettura dalle foto** (9 dicembre 2026): `rapportini.foto` tiene i percorsi delle foto nel bucket `rapportini` (`<id rapportino>/<n>-<tempo>.jpg`), nell'ordine delle facciate. `rapportini.lettura_ia` tiene l'ultima lettura della Edge Function `leggi-rapportino`: `versione` (1), `modello` usato, `richiesto`, `letto_il`, `secondi`, `token_ingresso`, `token_uscita`, `costo_usd` stimato, `foto` e `dati` con i campi letti. `lettura_stato` dice a che punto è la lettura in sottofondo (`in_corso` con `lettura_iniziata_il`, poi `fatta` o `errore` con il messaggio in `lettura_errore`; vuoto se non è mai partita); l'app considera interrotta una lettura `in_corso` da più di 5 minuti. La lettura si fa e si rifà solo su un rapportino `da_verificare`; `salva_rapportino` lo porta a `registrato` e lascia foto e lettura. La vecchia colonna `foto_path` non si usa più e si toglierà in una migrazione successiva.
- **Bolle dalle foto** (9 dicembre 2026): `bolle_foto` tiene le foto di una bolla (`foto`, percorsi nel bucket `bolle`), la lettura della Edge Function `leggi-bolla` (`lettura_ia`, `lettura_stato`, `lettura_errore`, `lettura_iniziata_il`, come per i rapportini) e, per l'elenco, `fornitore_scritto`, `numero` e `data` letti. Dopo la verifica l'app registra la bolla con `registra_carichi` e porta la riga a `caricata` con `bolla_id` e `caricata_il` (vincolo: una riga caricata ha `caricata_il`). Scartare una bolla vuol dire eliminare la riga e le foto. Solo l'ufficio (regola `ufficio_tutto`, permessi espliciti a `authenticated`); indice parziale sulle righe `da_verificare`; `bolla_id` è unico, con l'indice che ne deriva.
- **Assenze** (9 dicembre 2026, fase 2, blocco 3): `assenze` ha una riga per persona, giorno e tipo (`ferie`, `permesso`, `malattia`, `maternita`, `paternita`, `corso`, `fiera`, `altro`; vincolo unico `assenze_una_per_tipo`, che l'app usa con `upsert ... on conflict do nothing` per non ripetere i giorni già segnati). `ore` vuoto vuol dire giornata intera; un numero vuol dire solo quelle ore ed è obbligatorio per i permessi (`assenze_permesso_a_ore`); `descrizione` è obbligatoria per `altro` (`assenze_altro_descritto`) e diventa la parola della cella. Le assenze non sono ore lavorate e non entrano in `ore` né nelle viste. Solo l'ufficio (regola `ufficio_tutto`, permessi espliciti a `authenticated`); indice su `data` per le letture del mese, la chiave esterna è coperta dall'indice unico che parte da `personale_id`.
- **Mese per le paghe**: nessuna vista. L'app legge le righe di `ore` e di `assenze` del mese e calcola tutto nel browser (`src/lib/oreMese.ts`) con le due soglie di `impostazioni`: `ore_giornata_normale` (straordinari dal lunedì al venerdì oltre questa soglia; sabato, domenica e festivi tutte le ore) e `ore_minime_buono_pasto` (giorni dal lunedì al venerdì non festivi con almeno queste ore, 8 dal 10/12/2026). La mail per il commercialista (`src/lib/mailOreMese.ts`) usa lo stesso calcolo, solo per le persone spuntate (di partenza quelle con `personale.al_commercialista`), e va a `impostazioni.email_commercialista`. I festivi sono calcolati nel codice, con il patrono di Ancona.
- **`spazio_foto()`** restituisce per ogni archivio (`rapportini`, `bolle`) `file` e `byte`, con le stesse regole di `spazio_foto_rapportini()`; le Impostazioni usano questa. `spazio_foto_rapportini()` resta per compatibilità con l'app già online e si toglierà più avanti.
- **`spazio_foto_rapportini()`** restituisce `file` e `byte` delle foto nel bucket, leggendo `storage.objects`: `security invoker` con `search_path` vuoto, quindi conta solo chi può vedere le foto (l'ufficio); `execute` a `authenticated` e `service_role`.

## Numero dei lavori

Ogni lavoro ha `anno` e `progressivo`, e la colonna calcolata `codice` li mostra come 2026/014 (almeno 3 cifre, di più se servono). Cantieri e interventi condividono il contatore, che riparte ogni anno.

- Il trigger `lavori_numero` (funzione `private.assegna_numero_lavoro`) alla creazione prende l'anno dalla data di inizio, se c'è, altrimenti dall'anno in corso in Italia, e incrementa la riga di quell'anno in `private.contatori_lavori` con una sola istruzione: due lavori creati nello stesso istante non prendono lo stesso numero.
- Alle modifiche lo stesso trigger rimette anno e progressivo com'erano: il numero non si cambia.
- `private.contatori_lavori` non è raggiungibile dall'app (schema `private`, nessun permesso a `anon` e `authenticated`): la scrive solo il trigger.
- La vecchia colonna `numero`, un progressivo unico, non la legge più il codice pubblicato dalla versione 0.3.0, ma la usano ancora le viste `v_lavori_consuntivo` e `v_certificazioni_da_fare`: per toglierla la migrazione deve prima ricreare le due viste senza `numero`.

## Tabelle

| Area | Tabelle |
| --- | --- |
| Accesso e impostazioni | `profili`, `impostazioni` (una sola riga), `campi_personalizzati` |
| Clienti | `clienti` |
| Personale | `personale`, `assenze` (ferie, permessi, malattia, corsi e fiere per persona e giorno), `personale_alias` (soprannomi scritti sui rapportini: chiave primaria sul soprannome, in minuscolo, quindi un soprannome indica una sola persona), `personale_documenti`, `dpi_consegnati` |
| Cantieri e interventi | `lavori` (il cliente, cioè chi paga, in `cliente_id`) |
| Fatture e incassi | `fatture`, `fatture_lavori`. Solo il registro: le fatture si emettono con il programma di fatturazione |
| Rapportini e ore | `rapportini`, `ore`, `rapportini_materiali`, `voci_extra` |
| Articoli e fornitori | `fornitori`, `articoli` (materiali e lavorazioni, con costo netto e ricarico proprio), `articoli_codici_fornitore` (codici dei fornitori per articolo), `articoli_codici_uniti` (codici dei doppioni uniti, validi sulle etichette), `articoli_codici_produttore` (marca e codice produttore) |
| Magazzino | `bolle`, `bolle_righe`, `righe_da_abbinare` (coda delle righe non riconosciute), `movimenti_magazzino` |
| Attrezzature e mezzi | `attrezzature` (singole o gruppi), `attrezzature_contenuto` (cosa contiene un gruppo), `prestiti_attrezzature`, `mezzi` |
| Certificazioni e scadenze | `certificazioni` (anche pratiche come l'estensione della garanzia; `variante` è il tipo di impianto, il generatore o il prodotto, `requisiti` le spunte di cosa c'è per rilasciarla), `documenti_lavoro` (link a Drive con titolo), `scadenze` |

In tutto 33 tabelle. Commenti su tabelle e colonne principali sono nel file della migrazione `schema_iniziale`.

## Viste

| Vista | Cosa mostra |
| --- | --- |
| `v_articoli` | Articoli con fornitore, ricarico proprio e ricarico valido (proprio o predefinito), prezzo di vendita calcolato dal costo netto e arrotondato al centesimo, giacenza (solo materiali) da movimenti e da tutte le righe di bolla abbinate |
| `v_materiali_lavoro` | Materiali di ogni lavoro riga per riga, con la fonte: `rapportino` (rapportini verificati, anche le righe prese da una bolla), `magazzino` (uscite e rientri del terminale, quantità positiva per le uscite, senza le uscite create dai rapportini), `bolla` (bolle consegnate in cantiere, solo informativa: fuori dal conto). Importo vuoto = riga senza prezzo |
| `v_operazioni_magazzino` | Uscite e rientri del terminale raggruppati per operazione, con persona, lavoro, cliente, nome da assegnare, righe e valore: base della schermata Uscite e rientri e dei materiali del magazzino nella scheda del lavoro. Senza le uscite create dai rapportini per il materiale delle bolle |
| `v_lavori_consuntivo` | Consuntivo di ogni lavoro: la base del "da fatturare". `valore_materiali` = `materiali_da_rapportini` + `materiali_da_terminale` (regola del 10 dicembre 2026; le bolle in cantiere non contano, restano solo in `materiali_da_magazzino`, colonna di prima che l'app non legge); `materiali_senza_prezzo` conta le righe di rapportini e terminale senza prezzo |
| `v_da_fatturare` | Lavori con un residuo da fatturare, esclusi sopralluoghi e preventivi (l'app non la usa più: resta per compatibilità) |
| `v_lavori_da_fatturare` | Base della schermata Da fatturare: i lavori accettati con residuo da fatturare o rapportini da verificare, con `codice`, luogo, `cliente` (denominazione), `rapportini_da_verificare`, `rapportini_non_fatturati`, `primo_non_fatturato`, `ultimo_rapportino`, `materiali_senza_prezzo` e `bolle_da_collegare` (bolle consegnate nel cantiere che nessun rapportino verificato cita, più i numeri di bolla scritti sui rapportini e non collegati) |
| `v_ore_giornaliere` | Ore per operaio e giornata (il mese per le paghe oggi non la usa: legge le righe di `ore` per avere anche lavori e rapportini nel foglio Dettaglio) |
| `v_ore_mensili` | Ore di ogni persona per anno e mese, divise tra lavori, magazzino, ufficio e altro, con i giorni lavorati: base del riepilogo dell'anno nella scheda Ore |
| `v_certificazioni_da_fare` | Certificazioni non ancora consegnate, con i dati del lavoro (la schermata Certificazioni legge `certificazioni` con il lavoro e il cliente collegati, perché le servono anche variante, requisiti e le pratiche chiuse) |
| `v_da_ripassare` | Rapportini con esito "da ripassare" non ancora ripassati |
| `v_calendario_scadenze` | Scadenze aperte e scadenze dei documenti del personale, con la data dell'avviso |

Tutte le viste sono `security_invoker`: chi le legge vede solo le righe che le regole gli permettono di vedere.

## Utenti e ruoli

Gli utenti stanno in Supabase Auth. Per usare l'app ognuno ha bisogno anche di una riga nella tabella `profili` con il ruolo `ufficio` oppure `magazzino`. La funzione `private.ruolo_corrente()` restituisce il ruolo di chi è collegato e viene usata da tutte le regole.

Per aggiungere un utente:

1. Dashboard Supabase, **Authentication**, **Users**, **Add user**, **Create new user**: email, password robusta da salvare su Dashlane, opzione **Auto Confirm User** attiva.
2. Nella dashboard, **SQL Editor**, esegui (cambiando email, ruolo e nome; per il terminale TC22 il ruolo è `magazzino` e il nome per esempio `Terminale TC22`):

```sql
insert into public.profili (id, ruolo, nome)
select id, 'ufficio', 'Ufficio Idroservice'
from auth.users
where email = 'idroservicesrlubertini@gmail.com';
```

Le registrazioni libere sono disattivate: un utente creato senza profilo può entrare ma vede solo "Accesso non ancora abilitato" e il database non gli restituisce nessun dato.

## Regole di accesso ai dati

La Row Level Security è attiva su tutte le tabelle. Il progetto ha anche l'opzione che la attiva in automatico su ogni tabella nuova.

| Regola | Dove | Chi | Cosa permette |
| --- | --- | --- | --- |
| `ufficio_tutto` | Tutte le tabelle | Ufficio | Tutto (`righe_da_abbinare` ha solo questa: il magazzino non la vede) |
| `profilo_proprio` | `profili` | Chiunque sia collegato | Leggere il proprio profilo |
| `magazzino_legge` | `articoli` attivi, `articoli_codici_fornitore`, `articoli_codici_uniti`, `articoli_codici_produttore`, `bolle`, `bolle_righe`, `lavori` accettati o in corso, `personale` attivo e interno, `personale_alias`, `attrezzature` attive, `attrezzature_contenuto`, `prestiti_attrezzature`, `impostazioni` | Magazzino | Leggere |
| `magazzino_registra` | `movimenti_magazzino` | Magazzino | Inserire uscite e rientri |
| `magazzino_presta` | `prestiti_attrezzature` | Magazzino | Inserire prestiti |
| `magazzino_restituisce` | `prestiti_attrezzature` non ancora riportati | Magazzino | Registrare la restituzione |

L'archivio file ha un bucket privato `rapportini`, accessibile solo all'ufficio: accetta JPEG, PNG e WebP fino a 10 MB a file. L'app carica foto già ridotte a circa 250 KB.

## Permessi

Il progetto non dà permessi in automatico alle tabelle nuove. La migrazione `schema_iniziale` li assegna in modo esplicito:

- utenti collegati (`authenticated`): lettura, inserimento, modifica ed eliminazione sulle tabelle e lettura sulle viste; le regole qui sopra decidono poi quali righe;
- ruolo di servizio (`service_role`), usato solo lato server: tutti i permessi;
- utenti non collegati (`anon`): nessun permesso.

Ogni migrazione che crea tabelle o viste deve ripetere questi permessi per i propri oggetti, come nella sezione 15 di `schema_iniziale`.

## Tipi per il codice

`src/lib/database.types.ts` contiene i tipi TypeScript generati dal database e non si modifica a mano. Si rigenera dopo ogni migrazione, con il connettore Supabase di Claude (`generate_typescript_types`) oppure con la CLI:

```sh
npx supabase gen types typescript --project-id sdclptqtaxwvmwtcmutn > src/lib/database.types.ts
```

## Controlli

Dopo ogni migrazione si controllano gli Advisors della dashboard (sicurezza e prestazioni). Stato al 10 dicembre 2026, dopo `bolle_dal_rapportino`: nessun avviso nuovo (solo "unused index", anche per `movimenti_da_assegnare_idx` e `rapportini_materiali_bolla_idx`). Tra le informazioni compaiono le tabelle di copia dello schema `backup_prove` (RLS attivo senza regole e senza chiave primaria, di proposito: non le legge nessuno). Resta un solo avviso di sicurezza, "Leaked Password Protection Disabled", cioè il controllo delle password finite in elenchi pubblici (HaveIBeenPwned). È una funzione del piano Pro: va attivata al passaggio al Pro previsto all'avvio, dalle impostazioni di Auth della dashboard (provider Email). Tra le prestazioni compaiono "unused index", normale con il database quasi vuoto, e "multiple permissive policies", accettato: sulle stesse tabelle convivono di proposito le regole dell'ufficio e del magazzino.

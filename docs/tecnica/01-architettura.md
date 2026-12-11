# Architettura

## In breve

Il gestionale è un'applicazione web a pagina singola (React e TypeScript) pubblicata come file statici su Cloudflare Workers. Il browser parla direttamente con Supabase, che fornisce database Postgres, accessi, archivio dei file e, dalla fase 2, le funzioni lato server. Non c'è un server da mantenere.

```
Browser: PC dell'ufficio, telefono, tablet (dalla fase 3 anche il terminale TC22)
  |
  |-- HTTPS --> Cloudflare Workers: HTML, JavaScript, CSS e caratteri dell'app
  |
  |-- HTTPS --> Supabase, regione eu-west-1 (Irlanda)
                  Auth: accessi con email e password
                  Database Postgres 17 con Row Level Security
                  Storage: foto dei rapportini (bucket privato "rapportini")
                  Edge Functions (dalla fase 2): lettura dei rapportini con l'IA, avvisi
```

## Perché queste scelte

- **Cloudflare Workers**: pubblicazione automatica a ogni modifica su GitHub, un'anteprima per ogni pull request, nessun server da aggiornare. Se un giorno servirà codice lato server, si aggiunge allo stesso Worker senza cambiare piattaforma.
- **Supabase**: database Postgres standard, quindi dati esportabili con strumenti comuni; accessi, permessi per riga, archivio file e funzioni nello stesso progetto; dati in Europa.
- **React, TypeScript e Vite**: strumenti molto diffusi, quindi facile trovare chi li conosce. I tipi generati dal database fanno emergere gli errori prima della pubblicazione.

## Struttura del repository

```
docs/                  questa guida, letta anche dall'app
public/                file copiati così come sono: _headers, robots.txt, favicon.svg
src/
  main.tsx             avvio dell'app: caratteri, stile, errori dei link di recupero password
  App.tsx              quale schermata per quale indirizzo e per quale utente
  config.ts            indirizzo Supabase, chiave pubblica, nome e versione dell'app
  styles.css           tutto lo stile, con i colori del prototipo
  componenti/          pezzi riusati: menu (Layout, riducibile alle icone, scelta salvata in localStorage), controlli degli elenchi fissi in cima (ControlliElenco), intestazione, icone, marchio, campi dei moduli, scelta del cliente, campi personalizzati
  pagine/              un file per schermata
  lib/                 collegamento a Supabase, gestione dell'accesso, tipi del database, formati
supabase/migrations/   modifiche al database, in ordine di applicazione
supabase/functions/    Edge Functions di Supabase: leggi-rapportino e leggi-bolla (lettura delle foto con Claude), avvisi-scadenze (mail delle scadenze con Resend), calendario-scadenze (scadenze nel calendario Google)
index.html             pagina di partenza
wrangler.jsonc         configurazione di Cloudflare
CLAUDE.md              regole per le sessioni di sviluppo con Claude
```

## Librerie principali

| Libreria | Versione | A cosa serve |
| --- | --- | --- |
| React | 19.3 | Interfaccia |
| React Router | 8.5 | Indirizzi delle schermate (modalità dichiarativa) |
| supabase-js | 2.120 | Accesso, database e file su Supabase |
| react-markdown e remark-gfm | 10.1 e 4.0 | Guida dentro l'app |
| read-excel-file | 9.3 | Lettura dei file `.xlsx` nell'import |
| write-excel-file | 4.1 | Scrittura dei file `.xlsx` nell'export |
| papaparse | 5.7 | Lettura dei file CSV nell'import, con riconoscimento del separatore |
| Fontsource Inter e Space Grotesk | 5.3 | Caratteri inclusi nell'app, senza richieste a servizi esterni |
| TypeScript | 7.0 | Controllo dei tipi |
| Vite | 8.4 | Sviluppo locale e build |
| Wrangler | 4.170 | Pubblicazione su Cloudflare |
| pdfjs-dist | 6.5 | Pagine dei PDF trasformate in foto per la lettura dei rapportini; caricata solo quando si sceglie un PDF |

Le versioni esatte sono in `package.json` e `package-lock.json`.

## Accesso e ruoli nell'app

- `src/lib/auth.tsx` legge la sessione salvata nel browser da supabase-js, segue i cambi (entrata, uscita, link di recupero password) e carica il profilo dalla tabella `profili`.
- `src/App.tsx` sceglie cosa mostrare: senza accesso solo la schermata di accesso; con accesso ma senza profilo il messaggio "Accesso non ancora abilitato"; ruolo magazzino solo la schermata del terminale (`src/pagine/Terminale.tsx`); ruolo ufficio il menu con tutte le schermate, più la stessa schermata del terminale a tutta pagina su `/terminale`.
- Il link di recupero password riporta a `/reimposta-password`. supabase-js riconosce il link e l'app mostra la schermata per scegliere la nuova password. Se il link è scaduto, l'errore arriva nell'indirizzo: `main.tsx` lo conserva e la schermata di accesso lo spiega.

Nascondere una schermata non protegge niente: i permessi veri sono le regole del database descritte in [Database](02-database.md) e [Sicurezza](03-sicurezza.md).

## Indirizzi delle schermate

| Indirizzo | Schermata | File |
| --- | --- | --- |
| `/` | Home | `src/pagine/Home.tsx` |
| `/clienti` | Elenco dei clienti | `src/pagine/ClientiElenco.tsx` |
| `/clienti/nuovo` e `/clienti/<id>` | Scheda del cliente, nuovo o esistente | `src/pagine/ClienteScheda.tsx` |
| `/clienti/importa` | Import da Excel o CSV | `src/pagine/ClientiImporta.tsx` |
| `/lavori` | Elenco di cantieri e interventi | `src/pagine/LavoriElenco.tsx` |
| `/lavori/nuovo` e `/lavori/<id>` | Scheda del lavoro, nuovo o esistente; `?cliente=<id>` e `?tipo=intervento` precompilano il nuovo lavoro | `src/pagine/LavoroScheda.tsx`, con riepilogo economico, rapportini, extra, fatture, certificazioni e pratiche, link a Drive in `src/pagine/LavoroAllegati.tsx`, i materiali dal magazzino in `src/componenti/MaterialiMagazzino.tsx` e le bolle consegnate in cantiere in `src/componenti/BolleCantiere.tsx` |
| `/rapportini` | Elenco dei rapportini | `src/pagine/RapportiniElenco.tsx` |
| `/rapportini/da-foto` | Caricamento delle foto di un rapportino e lettura con Claude | `src/pagine/RapportinoDaFoto.tsx` |
| `/rapportini/nuovo` e `/rapportini/<id>` | Scheda del rapportino con i campi del modulo di carta; `?lavoro=<id>` e `?data=<aaaa-mm-gg>` precompilano il nuovo | `src/pagine/RapportinoScheda.tsx`, con la ricerca degli articoli in `src/componenti/CampoArticolo.tsx` e la scelta della bolla di una riga ("vedi bolla") in `src/componenti/SceltaBolla.tsx`, logica in `src/lib/bolleCantiere.ts` |
| `/personale` | Elenco del personale, con le schede Personale e Ore in cima (`src/componenti/SchedePersonale.tsx`) | `src/pagine/PersonaleElenco.tsx` |
| `/personale/ore` | Ore per persona: ore d'ufficio, riepilogo, ufficio mese per mese, giorno per giorno; `?anno=`, `?mese=` e `?persona=` scelgono il periodo e la persona | `src/pagine/OreElenco.tsx` |
| `/personale/assenze` | Assenze: segna ferie, permessi, malattia, corsi e fiere per una o più persone e uno o più giorni, riepilogo ed elenco del periodo; `?anno=`, `?mese=` e `?persona=` | `src/pagine/AssenzeElenco.tsx` |
| `/personale/mese` | Mese per le paghe: griglia del mese con straordinari, buoni pasto e assenze, avvisi, file Excel, mail al commercialista; `?anno=` e `?mese=` (di partenza il mese in corso) | `src/pagine/OreMese.tsx`, calcolo in `src/lib/oreMese.ts`, file in `src/lib/esportaOreMese.ts`, mail in `src/componenti/MailCommercialista.tsx` e `src/lib/mailOreMese.ts` (link Gmail in `src/lib/gmail.ts`) |
| `/personale/nuovo` e `/personale/<id>` | Scheda della persona, nuova o esistente, con i soprannomi | `src/pagine/PersonaScheda.tsx` |
| `/terminale` | Terminale di magazzino: per il ruolo magazzino è l'unica schermata, a qualunque indirizzo; uscite e rientri di materiale e attrezzature, con il controllo dei gruppi al rientro; logica in `src/lib/terminale.ts` | `src/pagine/Terminale.tsx` |
| `/magazzino` | Elenco degli articoli, con le schede delle parti del magazzino in cima (`src/componenti/SchedeMagazzino.tsx`) | `src/pagine/ArticoliElenco.tsx` |
| `/magazzino/articoli/nuovo` e `/magazzino/articoli/<id>` | Scheda dell'articolo con prezzi collegati, codici fornitore con confezione e ultimo acquisto, codici produttore, etichette degli articoli uniti, giacenza, inventario e movimenti, unione con un doppione | `src/pagine/ArticoloScheda.tsx`, unione e codici uniti in `src/componenti/UnisciArticolo.tsx` (doppioni proposti con `src/lib/somiglianza.ts`) |
| `/magazzino/importa` | Import degli articoli da Excel o CSV | `src/pagine/ArticoliImporta.tsx` |
| `/magazzino/carica` | Scelta del caricamento: bolla o fattura, da foto o PDF (con l'IA), dal file XML della fattura elettronica o da file Excel (senza IA); etichetta in `src/componenti/EtichettaIa.tsx` | `src/pagine/CaricaDocumenti.tsx` |
| `/magazzino/fattura-xml` | Fattura elettronica dei fornitori: file XML, .p7m o .zip, anteprima con fornitori, bolle della fattura, costi e righe, carico con `registra_carichi` | `src/pagine/FatturaXml.tsx`, lettura in `src/lib/fatturaElettronica.ts`, database in `src/lib/fattureFornitori.ts` |
| `/magazzino/carichi` | Carico di bolle e fatture dal foglio Carichi: articoli nuovi, codici fornitore, costi, destinazione delle bolle; `?tipo=fattura` sceglie la fattura | `src/pagine/CarichiImporta.tsx`, tabelle dell'anteprima in `src/componenti/AnteprimaCarichi.tsx` |
| `/magazzino/bolle` e `/magazzino/bolle/<id>` | Bolle da foto: caricamento e bolle da verificare, verifica accanto alle foto e carico | `src/pagine/BolleDaFoto.tsx`, `src/pagine/BollaScheda.tsx` |
| `/magazzino/uscite` e `/magazzino/uscite/<id>` | Uscite e rientri del terminale per operazione dalla vista `v_operazioni_magazzino`, con le viste Da assegnare e Tutte e i filtri nell'indirizzo (`?vista=`, `?q=`, `?tipo=`, `?persona=`), assegnazione di più operazioni a un lavoro; scheda dell'operazione con correzione ed eliminazione | `src/pagine/UsciteRientri.tsx`, `src/pagine/OperazioneScheda.tsx`, logica in `src/lib/operazioniMagazzino.ts`, scelta del lavoro in `src/componenti/SceltaLavoro.tsx` |
| `/magazzino/attrezzature`, `/magazzino/attrezzature/nuova` e `/magazzino/attrezzature/<id>` | Elenco e scheda delle attrezzature, con contenuto dei gruppi, uscite e rientri, chi le ha riportate e cosa mancava | `src/pagine/AttrezzatureElenco.tsx`, `src/pagine/AttrezzaturaScheda.tsx` |
| `/magazzino/fornitori`, `/magazzino/fornitori/nuovo` e `/magazzino/fornitori/<id>` | Elenco e scheda dei fornitori | `src/pagine/FornitoriElenco.tsx`, `src/pagine/FornitoreScheda.tsx` |
| `/da-fatturare` | Lavori da fatturare dalla vista `v_lavori_da_fatturare`, con filtri e ordine nell'indirizzo (`?q=`, `?stato=`, `?modalita=`, `?ordine=`) e la scelta di più lavori dello stesso cliente | `src/pagine/DaFatturare.tsx`, logica in `src/lib/fatture.ts`, schede in `src/componenti/SchedeFatturare.tsx` |
| `/da-fatturare/fatture` | Registro delle fatture emesse con gli incassi; `?anno=` (0 = tutti), `?q=`, `?incasso=`, `?tipo=`; incasso di più fatture con `segna_incasso` | `src/pagine/FattureElenco.tsx` |
| `/da-fatturare/fatture/nuova` e `/da-fatturare/fatture/<id>` | Registrazione o modifica di una fattura con `salva_fattura`, eliminazione con `elimina_fattura`; `?cliente=<id>` e `?lavori=<id>,<id>` precompilano la nuova | `src/pagine/FatturaScheda.tsx` |
| `/certificazioni` | Certificazioni e pratiche di tutti i lavori con cosa manca; `?situazione=`, `?tipo=`, `?mancanti=1`, `?q=`; stato cambiato una alla volta o insieme | `src/pagine/CertificazioniElenco.tsx` |
| `/scadenze`, `/scadenze/nuova` e `/scadenze/<id>` | Scadenze con le viste Da guardare, Tutte le aperte e Fatte (`?vista=`, `?q=`, `?tipo=`); scheda con Segna fatta (`segna_scadenza_fatta`), riapertura ed eliminazione; `?mezzo=`, `?cliente=`, `?lavoro=`, `?attrezzatura=`, `?tipo=` precompilano la nuova | `src/pagine/ScadenzeElenco.tsx`, `src/pagine/ScadenzaScheda.tsx`, logica in `src/lib/scadenze.ts`, schede in `src/componenti/SchedeScadenze.tsx`, riquadri in `src/componenti/ScadenzeCollegate.tsx` (cliente, lavoro, furgone, attrezzatura) e `src/componenti/ScadenzeHome.tsx` |
| `/scadenze/furgoni`, `/scadenze/furgoni/nuovo` e `/scadenze/furgoni/<id>` | Furgoni (tabella `mezzi`) con la prossima scadenza; scheda con targa, descrizione, note, disattivazione e scadenze | `src/pagine/MezziElenco.tsx`, `src/pagine/MezzoScheda.tsx` |
| `/impostazioni` | Impostazioni, con i campi personalizzati in `src/pagine/ImpostazioniCampi.tsx` | `src/pagine/Impostazioni.tsx` |
| `/guida` e `/guida/<pagina>` | Guida | `src/pagine/Guida.tsx` |
| `/accesso` | Accesso e password dimenticata | `src/pagine/Accesso.tsx` |
| `/reimposta-password` | Scelta della nuova password | `src/pagine/ReimpostaPassword.tsx` |

## Clienti

La logica sta in tre file di `src/lib/`, separati dalle schermate così si possono provare anche fuori dal browser:

- `clienti.ts`: categorie, pulizia dei valori (comune, provincia, CAP, telefoni, partita IVA, codice fiscale, email), controlli formali con la cifra di controllo di partita IVA e codice fiscale, proposta della categoria, ricerca dei doppioni, lettura di tutti i clienti e modifiche in blocco;
- `importClienti.ts`: lettura di `.xlsx` e CSV (UTF-8 o Windows-1252), riconoscimento della riga delle intestazioni e delle colonne tramite sinonimi, preparazione dell'anteprima e scrittura;
- `esportaClienti.ts`: colonne dell'export, con le stesse intestazioni che l'import riconosce.

Scelte da conoscere:

- L'elenco carica tutti i clienti nel browser, a pagine di 1000 righe (il limite di Supabase per richiesta), e filtra, ordina e cerca lì: con qualche migliaio di clienti resta immediato e l'export usa gli stessi dati filtrati. Se un giorno i clienti diventassero decine di migliaia, la ricerca andrà spostata nel database (c'è già un indice trigram sulla denominazione).
- L'import inserisce i clienti nuovi a blocchi di 100; se un blocco fallisce riprova riga per riga per indicare quale riga ha il problema. Gli aggiornamenti vanno uno per cliente, 5 alla volta, e scrivono solo i campi cambiati.
- Le modifiche in blocco dall'elenco mandano gli id a gruppi di 100, per non superare la lunghezza massima dell'indirizzo della richiesta.
- Le librerie per Excel e CSV e la schermata di import si scaricano solo quando servono, come la Guida.

## Cantieri e interventi

La logica sta in `src/lib/lavori.ts`: tipi, stati, modalità, certificazioni e pratiche (varianti, requisiti, situazione calcolata), tipi di link con le loro etichette; stato di partenza di un lavoro (`statoIniziale`, a mano o da rapportino); controlli che segnalano senza bloccare (`controlliLavoro`, `controlliElenco`); lettura dell'elenco con cliente e certificazioni; lavori aperti di un cliente.

Scelte da conoscere:

- Il numero (`codice`, per esempio 2026/014) lo assegna il database con il trigger `lavori_numero` alla creazione: l'app non lo calcola mai e non lo può cambiare. Dettagli in [Database](02-database.md).
- Il cliente del lavoro (`cliente_id`) è chi paga: non c'è un cliente finale separato.
- Certificazioni e pratiche: in `lavori.ts` `VARIANTI` dice cosa si sceglie per ogni tipo e `REQUISITI` cosa deve esserci per rilasciarla; il database salva solo la variante e le spunte (`certificazioni.variante`, `certificazioni.requisiti`). `situazionePratica` calcola "Mancano dati", "Pronta da rilasciare" o lo stato scelto. Per aggiungere un requisito basta una voce in `REQUISITI`, senza migrazione.
- Il riepilogo economico legge la vista `v_lavori_consuntivo`: l'app non ricalcola gli importi.
- L'elenco carica tutti i lavori nel browser a pagine di 1000 righe e filtra lì, come i clienti. Con qualche migliaio di interventi l'anno andrà spostato nel database (filtro per anno o ricerca lato server).
- I dati mancanti non bloccano il salvataggio: diventano controlli visibili nella scheda e filtrabili nell'elenco. Fanno eccezione solo titolo, cliente, date incoerenti e valori illeggibili. L'indirizzo dei lavori di un lavoro nuovo si chiede una volta prima di salvare senza.
- `SceltaCliente` (in `componenti/`) cerca tra tutti i clienti già caricati, esclusi gli archiviati.

## Personale

La logica sta in `src/lib/personale.ts`: lettura di tutto il personale con i soprannomi (poche decine di righe, lette in una volta), nomi da mostrare, pulizia dei soprannomi, avvisi, controllo dei soprannomi già assegnati e allineamento dei soprannomi salvati.

Scelte da conoscere:

- I soprannomi stanno in `personale_alias`, una riga per soprannome, con il soprannome come chiave primaria e in minuscolo (lo impone un `check`). Così un soprannome indica una sola persona: la scheda del rapportino lo mostra accanto al nome e la lettura con l'IA lo trasformerà in `personale_id` senza ambiguità. L'app li mostra con l'iniziale maiuscola.
- Prima di salvare la scheda l'app controlla se un soprannome è già di un'altra persona e lo dice con il nome; non si affida all'errore del database.
- Al salvataggio la scheda aggiorna `personale` e poi allinea `personale_alias`: cancella i soprannomi tolti e inserisce i nuovi, senza toccare gli altri.
- Le persone non si eliminano: `ore.personale_id` le richiama. Si disattivano con `personale.attivo`.
- Il terminale di magazzino legge solo il personale interno e attivo (regola `magazzino_legge`).

## Rapportini e ore

La logica sta in `src/lib/rapportini.ts`: tipi e stati del modulo, calcolo delle ore dagli orari (`oreDaOrari`, come la colonna generata `ore.ore`), lettura del rapportino completo e dell'elenco, conti di un rapportino, nomi della squadra, salvataggio ed eliminazione con le funzioni del database, proposta del lavoro dal cliente e dalla via scritti (`proponiLavori`) e ricerca libera tra i lavori.

Scelte da conoscere:

- Il salvataggio passa sempre da `salva_rapportino(p jsonb)`: rapportino, ore, materiali ed extra in una transazione. Su un rapportino esistente la funzione cancella e riscrive ore, materiali ed extra: l'app manda tutte le righe, con la tariffa e i prezzi già registrati, così restano quelli di allora; le righe nuove arrivano con la tariffa vuota e prendono quella delle impostazioni.
- L'eliminazione passa da `elimina_rapportino(p_id)`, perché `voci_extra.rapportino_id` ha "on delete set null" e gli extra resterebbero sul lavoro.
- Il rapportino inserito a mano nasce già `registrato`: l'inserimento dell'ufficio è la verifica. Lo stato `da_verificare` resta per la lettura con l'IA.
- Con tipo magazzino la funzione ignora il lavoro e rifiuta materiali ed extra; le ore diventano `tipo = 'magazzino'` senza tariffa.
- `rapportini` ha due legami con `lavori` per PostgREST (diretto e attraverso `ore` o `voci_extra`): nelle select va il nome del vincolo, `lavori!rapportini_lavoro_id_fkey`.
- Le ore d'ufficio si scrivono direttamente in `ore` con `tipo = 'ufficio'` e `ore_indicate`, senza orari. Il riepilogo dell'anno legge la vista `v_ore_mensili`, così non serve scaricare tutte le righe.
- Elenco dei rapportini, scheda e ore sono pagine caricate solo quando si aprono (`lazy` in `App.tsx`), per non far crescere il pacchetto principale.
- Assenze e mese per le paghe (fase 2, blocco 3): le assenze si scrivono direttamente nella tabella `assenze`; più persone e più giorni partono in una sola richiesta `upsert` che ignora i giorni già segnati, e i giorni del periodo li sceglie `giorniDaSegnare` (salta domeniche, festivi e, se non richiesto, i sabati). Il mese è calcolato nel browser da `calcolaMese` in `src/lib/oreMese.ts`, una funzione senza database: festivi (con Pasqua calcolata e il 4 maggio, patrono di Ancona), colonne Lavori e Ufficio, parole delle assenze, note, straordinari, buoni pasto, avvisi. Il file Excel (`src/lib/esportaOreMese.ts`, con write-excel-file caricata solo quando serve) scrive la riga ex come formula con le ore in più di ogni giorno e il totale come `SUM`, senza "=" davanti come vuole il formato .xlsx. Le regole sono state provate sull'Excel delle ore del 2026: straordinari uguali in 62 casi su 74, buoni pasto in 70 su 84 (le differenze sono correzioni a mano o casi da chiarire con Martina).

## Lettura dei rapportini dalle foto

Il percorso è: foto nel browser, archivio di Supabase, Edge Function, Claude, scheda da verificare.

1. `src/pagine/RapportinoDaFoto.tsx` prepara le foto con `src/lib/letturaRapportino.ts`: ogni immagine si riduce a 1600 px sul lato lungo, JPEG qualità 0,8 (circa 250 KB), con l'orientamento della fotocamera; ogni pagina di un PDF si disegna con pdfjs-dist (importato solo in quel momento, worker come file a parte) e diventa una foto uguale. Al massimo 8 foto.
2. `creaRapportinoDaFoto` crea il rapportino `da_verificare`, carica le foto nel bucket `rapportini` con percorso `<id rapportino>/<n>-<tempo>.jpg` e le scrive in `rapportini.foto`; se qualcosa si ferma, toglie quello che aveva creato.
3. `avviaLettura` chiama la Edge Function `leggi-rapportino` (`supabase/functions/leggi-rapportino/`). La funzione usa i permessi di chi chiama (client con il token dell'utente, quindi solo l'ufficio), controlla la richiesta, scrive `lettura_stato = 'in_corso'` con `lettura_iniziata_il` e risponde subito 202; la lettura continua in sottofondo con `EdgeRuntime.waitUntil`, così dal telefono si passa al rapportino successivo senza aspettare. In sottofondo scarica le foto, le manda a Claude con le istruzioni e lo schema di `prompt.ts` (structured outputs, effort medium; su Sonnet e Opus il fallback lato server) e salva il risultato in `rapportini.lettura_ia` con modello, tempo, token e costo stimato, più data, tipo, cliente, via e comune per l'elenco, e `lettura_stato = 'fatta'`. Se qualcosa va storto scrive `lettura_stato = 'errore'` e il messaggio in italiano in `lettura_errore`. Una lettura `in_corso` da più di 5 minuti si considera interrotta (`statoLettura`), perché la funzione non resta viva così a lungo (piano Free: 150 secondi), e si può rifare.
4. `RapportiniElenco.tsx` mostra in cima la coda **Da verificare** (rapportini `da_verificare` dal primo caricato) con lo stato della lettura e i punti da controllare (`puntiDaControllare`, stesse regole di `daLettura`). Finché una lettura è in corso controlla ogni 8 secondi solo quei rapportini e ricarica l'elenco quando una finisce. `RapportinoScheda.tsx` fa lo stesso con `attendiLettura` (ogni 4 secondi) quando apre un rapportino in lettura o lo rilegge; a lettura finita compila il modulo, oppure, se il modulo ha correzioni non salvate, offre **Mostra i dati letti**.
5. `src/pagine/RapportinoScheda.tsx` riconosce un rapportino da verificare senza righe salvate e compila il modulo da `lettura_ia.dati` (`daLettura`): operai dai soprannomi e dai nomi (`personaDaNome`, una sola persona o nessuna), orari normalizzati (`orarioLetto`), articoli proposti per somiglianza di parole e abbreviazioni (`proponiArticoli`, l'ufficio sceglie), fornitore della freccia sulla riga. I dubbi di Claude e i controlli dell'app diventano l'elenco "Da controllare sulla foto" con chiavi per evidenziare i campi; modificare un campo toglie la sua segnalazione. Il salvataggio passa da `salva_rapportino` come per l'inserimento a mano, che porta il rapportino a `registrato`.

Il prompt segue i campi del modulo (`progetto/modulo-rapportino.html`): se il modulo cambia si aggiornano insieme `prompt.ts`, i tipi `DatiLetti` e `daLettura`. Il modello predefinito è `impostazioni.modello_lettura`; la rilettura dalla scheda può sceglierne un altro. La chiave dell'API sta solo nel segreto `ANTHROPIC_API_KEY` delle Edge Functions.

Scelta delle foto (scatta, scegli foto o PDF, ordine, anteprime) e pannello delle foto accanto al modulo sono componenti comuni a rapportini e bolle: `src/componenti/SceltaFoto.tsx` (`useFotoScelte` e `SceltaFoto`) e `src/componenti/PannelloFoto.tsx`. `caricaFoto`, `indirizziFoto` ed `eliminaFoto` di `letturaRapportino.ts` prendono l'archivio (`rapportini` o `bolle`).

## Lettura delle bolle dalle foto

Stesso percorso dei rapportini, con la tabella `bolle_foto`, il bucket `bolle` e la Edge Function `leggi-bolla` (`supabase/functions/leggi-bolla/`). Logica in `src/lib/letturaBolla.ts`, pagine `BolleDaFoto.tsx` (caricamento ed elenco delle bolle da verificare, scheda **Bolle da foto** del magazzino) e `BollaScheda.tsx` (verifica).

1. `creaBollaDaFoto` crea la riga `bolle_foto` (`da_verificare`), carica le foto in `bolle/<id>/<n>-<tempo>.jpg` e le scrive in `foto`; `avviaLetturaBolla` chiama `leggi-bolla`, che risponde 202 e legge in sottofondo come `leggi-rapportino`, mandando a Claude anche l'elenco dei fornitori attivi con la partita IVA. Il risultato va in `bolle_foto.lettura_ia` (fornitore come scritto e come nell'elenco, partita IVA, numero, data, destinazione, riferimento, righe con codice, descrizione, unità, quantità e quantità stampata se corretta a penna, righe saltate, dubbi), più `fornitore_scritto`, `numero` e `data` per l'elenco.
2. `BollaScheda.tsx` compila il modulo dalla lettura: fornitore da `fornitore_in_elenco`, poi dalla partita IVA, poi dal nome (`trovaFornitore`); destinazione dal lavoro aperto nominato senza dubbi in una delle scritte sul cantiere (`trovaLavoro` di `importCarichi.ts`: codice o titolo), altrimenti da scegliere se ci sono scritte, magazzino se non ce ne sono. Le scritte sono `riferimenti_cantiere` della lettura (testo e punto della bolla), più il luogo di consegna se manca; `scritteCantiere` in `letturaBolla.ts` le raccoglie (nelle letture fatte prima del campo usa destinazione e riferimento). `lavoriDaScritte` in `rapportini.ts` propone fino a 5 lavori: codice del lavoro scritto, poi parole in comune con cliente, titolo e nomi dei rapportini, via, comune (peso minore); ogni parola pesa di più se la hanno pochi lavori, gli aperti vengono prima. Nessuna scelta automatica dalle proposte: decide l'ufficio.
3. L'esito delle righe si calcola a ogni modifica passando la bolla a `preparaCarichi` come un foglio Carichi di una sola bolla (`foglioDaBolla`): stesse regole del carico da file. **Carica la bolla** chiama `eseguiCarichi` (funzione `registra_carichi`), poi `segnaCaricata` porta la riga a `caricata` con `bolla_id`. Se la bolla (fornitore, numero, data) c'è già, la scheda non carica e offre di togliere la riga dalle bolle da verificare.
4. **Scarta** elimina la riga e le foto. Il prompt segue le regole di `progetto/procedura-carichi-ia.md`; se cambia lo schema si aggiornano insieme `prompt.ts` e i tipi di `letturaBolla.ts`.

## Fattura elettronica dei fornitori

Tutto nel browser, senza IA e senza Edge Function. `src/lib/fatturaElettronica.ts` legge il file e lo trasforma in righe del foglio Carichi di tipo fattura, così costi e coda seguono le regole di `preparaCarichi` ed `eseguiCarichi` (funzione `registra_carichi`), senza tabelle nuove.

1. **File.** `fileFatture` apre gli archivi .zip con `fflate` (già usata dalla libreria dei file Excel, ora dipendenza dichiarata) e scarta i file `_MT_`. `estraiXml` toglie la busta CAdES dei .p7m con un piccolo lettore ASN.1 (DER e BER a lunghezza indefinita, anche in base64 e firmati due volte: ContentInfo, SignedData, encapContentInfo, eContent); se la busta non si legge prende il testo tra `<?xml` e la chiusura della fattura. `testoXml` usa la codifica dichiarata; con UTF-8 un byte non valido si legge come CP437, così ½, ¼ e ° di EDIF non diventano punti interrogativi, e `correggiCaratteri` sistema quelli già convertiti male («, ¬, ø dopo una cifra).
2. **Lettura.** `leggiFatturaXml` usa `DOMParser` e cerca gli elementi per nome locale, quindi qualunque prefisso dello spazio dei nomi va bene. Rifiuta metadati (`FileMetadati`), fatture semplificate e fatture emesse da Idroservice. Un file può contenere più fatture (più `FatturaElettronicaBody`). Il costo di una riga è `PrezzoUnitario`, o `PrezzoTotale / Quantita` se la riga ha `ScontoMaggiorazione`.
3. **Righe.** `motivoSalto` salta sconti, premi e abbuoni (`TipoCessionePrestazione` SC, PR, AB), spese accessorie (AC), righe con natura N1, righe di testo senza quantità né prezzo e le spese riconosciute dalla descrizione. `leggiCodiceRiga` cerca il codice del fornitore: codici già noti di quel fornitore nei `CodiceArticolo` e all'inizio della descrizione (fino a 5 parole, togliendo un prefisso numerico), poi il primo `CodiceArticolo` che non è un EAN, poi le colonne fisse di EDIF (`colonneFisse`: 6 caratteri di marca riempiti di spazi, 16 di codice), poi un codice staccato da più spazi.
4. **Anteprima.** `FatturaXml.tsx` trova il fornitore con `fornitoreDellaFattura` (partita IVA, poi nome; un nome con un'altra partita IVA non vale), costruisce il foglio con `foglioCarichi` e lo passa a `preparaCarichi`. Solo TD01, TD24 e TD25 aggiornano i costi. Controlla le bolle dei DDT (`bolleDelFornitore` e `bollaDelDdt`: stesso numero, o stesse ultime cifre e stessa data) e le righe già in Da abbinare con la stessa etichetta del documento (`documentiGiaInCoda`). Prima di `eseguiCarichi` salva la partita IVA dei fornitori riconosciuti dal nome (`salvaPartitaIva`, solo se la scheda non ce l'ha).
5. **Casi visti nelle fatture vere.** Un `CodiceArticolo` di tipo cliente (ARTCLI) che è il codice di un articolo di materiale in magazzino va nella colonna Codice articolo (`CodiceLetto.interno`, Imeter). `rigaDiSconto` vale solo con l'importo a zero o negativo (Cardinale scrive SC sulle righe di materiale); `ScontoMaggiorazione` con percentuale e importo a zero non conta. `unisciDdt` unisce i DDT ripetuti; `ddtDellaRiga` dà a una riga non citata l'ultimo DDT citato prima (EDIF cita solo la prima riga del gruppo). `chiaveNumeroDdt` toglie il punto delle migliaia e usa le ultime cifre, o il primo numero se dopo c'è il magazzino ("5.092 MAG.001"). `fornitoreSimile` propone un fornitore senza partita IVA il cui nome è l'inizio dell'altro.
6. **Esiti delle righe.** `preparaCarichi` segna `aggiornaCosto` sulla riga che dà il costo nuovo (documento più recente, prezzo più alto) e `notaCosto` sulle altre riconosciute; `TabellaRigheCarico` con `legendaFattura` mostra la legenda. Le fatture spuntate si tolgono dal carico rifacendo `prepara` con le altre.

## Magazzino

La logica sta in `src/lib/`:

- `articoli.ts`: tipi (materiale, lavorazione), unità di misura e loro sinonimi (NR e PZ diventano pz), lettura dei numeri all'italiana, calcolo di prezzo di vendita e ricarico, controlli, lettura di articoli e movimenti, inventario, controllo dei codici già usati (anche quelli dei doppioni uniti), unione di due articoli e codici uniti;
- `importArticoli.ts` ed `esportaArticoli.ts`: import con il codice come chiave e anteprima dei cambiamenti, export con le stesse intestazioni più una colonna di codici per fornitore e il foglio vuoto "Carichi";
- `codiciFornitore.ts`: codici dei fornitori per articolo, confronto senza spazi e maiuscole, più codici in una cella separati da " / ", confezione del codice (`salvaConfezione`);
- `codiciProduttore.ts`: codici produttore (marca + codice), ricerca nelle righe di bolle e fatture (`cercaProduttore`) e regola del riconoscimento automatico (`riconosciDaProduttore`: codice nel campo del codice fornitore, marca nella riga, un articolo solo);
- `importCarichi.ts`: lettura del foglio Carichi, abbinamento delle righe (codice articolo, poi codice fornitore, poi marca e codice produttore, altrimenti Da abbinare), conversione delle confezioni con il fattore del codice fornitore, bolle, costi, ultimo acquisto dei codici (`acquisti`) e scrittura;
- `codice128.ts` e il componente `Etichette.tsx`: codice a barre Code 128 (set C per le cifre in numero pari, B per il resto) e stampa delle etichette Dymo 89 x 36 mm con la stampa del browser;
- `attrezzature.ts`: attrezzature, contenuto dei gruppi, uscite e rientri, chi ha riportato e cosa manca dopo l'ultimo rientro;
- `fornitori.ts`: fornitori con il numero di articoli e confronto dei nomi.
- `daAbbinare.ts` e `somiglianza.ts`: coda Da abbinare e articoli proposti. La somiglianza pesa le parole in comune per rarità (le misure e i codici di più), riconosce le abbreviazioni come inizio di parola e confronta descrizione, marca e codici fornitore; l'indice si calcola una volta per elenco di articoli. Le proposte per somiglianza restano sotto la soglia di quelle forti (70). Se l'unità della riga è diversa da quella dell'articolo scelto, `DaAbbinare.tsx` chiede il fattore e chiama `abbina_riga_con_fattore` (o `crea_articolo_da_riga_con_fattore` per un articolo nuovo).

Scelte da conoscere:

- Il prezzo di vendita non si salva: la vista `v_articoli` lo calcola come costo netto per (1 + ricarico / 100), arrotondato al centesimo, con il ricarico proprio dell'articolo o quello predefinito. L'app rifà lo stesso calcolo mentre si scrive (`prezzoDaRicarico`) con interi, così il browser e il database danno lo stesso centesimo. Scrivendo il prezzo, `ricaricoDaPrezzo` trova il ricarico a 4 decimali che lo ridà esatto.
- Fa fede il costo netto dell'articolo (`articoli.costo_acquisto`), l'ultimo pagato: non più la media tra i fornitori prevista all'inizio. Lo aggiornano la scheda, l'import e il carico delle bolle; la data dell'ultimo cambio (`costo_aggiornato_il`) la scrive un trigger, salvo quando arriva con il costo (il carico delle bolle scrive la data del documento).
- Carico delle bolle (`importCarichi.ts`): per ogni articolo vale il documento più recente e, nello stesso documento, il prezzo più alto; un costo più recente già in magazzino non cambia. Ogni bolla (fornitore, numero, data) si scrive una volta sola, lo garantisce anche il vincolo unico di `bolle`; se c'è già, dal file si prendono solo i costi. Con righe in errore non si scrive niente. Se le righe di una bolla non si salvano, la bolla appena creata si cancella, così si può ricaricare.
- Stampa delle etichette: `useStampaEtichette` mette le etichette in un elemento figlio di `body` e aggiunge la classe `stampa-etichette`, che in stampa nasconde il resto dell'app; il formato della pagina (`@page` 89 x 36 mm) sta in un `<style>` che esiste solo durante la stampa, così le altre stampe non cambiano. Le classi delle etichette stampate sono `adesivo`, perché `etichetta` è già quella dei badge.
- La CSP permette `worker-src 'self' blob:`: le librerie dei file Excel comprimono e scompattano i file sopra i 160 kB in un worker creato da un blob.
- La giacenza si calcola nella vista da movimenti e bolle verso il magazzino. L'inventario non la scrive: registra un movimento di tipo `rettifica` per la differenza tra quantità contata e giacenza, dalla scheda o dall'import (colonna "Giacenza contata").
- I codici sono unici tra articoli e attrezzature, senza distinguere maiuscole e minuscole: lo garantisce il database (indici su `lower(codice)` e trigger `codice_magazzino_unico`); l'app controlla prima di salvare per dare un messaggio chiaro.
- L'import riconosce l'esportazione degli articoli di Levante salvata come .xlsx: la colonna "Codice" lì contiene dei "+" e i codici stanno nella colonna dopo, senza intestazione, e `abbinaColonneArticoli` sposta l'abbinamento. "Giacenza", listini e sconti non si importano.
- Nell'import le celle vuote non cancellano; il prezzo di vendita del file serve solo a ricavare il ricarico se il ricarico non è cambiato; i numeri dei CSV si leggono con le migliaia col punto, quelli degli .xlsx no (arrivano già con il punto decimale).
- Elenco e anteprima caricano tutti gli articoli nel browser, come i clienti: con qualche migliaio di righe resta immediato. L'anteprima dell'import mostra 200 righe per volta.

## Campi personalizzati

Le definizioni stanno nella tabella `campi_personalizzati` (scheda, chiave, etichetta, tipo, voci, ordine, attivo), i valori nella colonna `campi_extra` di `lavori` e `clienti`, come oggetto JSON con le chiavi dei campi. `src/lib/campiPersonalizzati.ts` converte tra i valori salvati e il testo dei moduli e genera la chiave dal nome. Al salvataggio si riscrivono solo le chiavi dei campi attivi: i valori dei campi disattivati restano. Il tipo di un campo non si cambia dopo la creazione, perché i valori già salvati non tornerebbero.

## La Guida dentro l'app

`src/pagine/Guida.tsx` include nella build tutti i file `docs/**/*.md` e li mostra con react-markdown. L'indice si costruisce da solo:

- la sezione dipende dalla cartella: `uso`, `tecnica`, `consegne`;
- il titolo è la prima riga che inizia con `# `;
- l'ordine è quello alfabetico del nome del file, per questo i file hanno un numero davanti.

Ogni titolo di livello 2, 3 e 4 ha un'ancora calcolata come su GitHub (minuscole, spazi in trattini, senza punteggiatura: "Con l'IA" diventa `#con-lia`), quindi un link come `06-magazzino.md#da-abbinare` funziona sia su GitHub sia nell'app, che scorre fino al titolo e lo evidenzia. Cambiando un titolo cambia la sua ancora: cerca i link che la usano. I titoli di una stessa pagina devono essere diversi tra loro.

**Ricerca.** La casella in cima alla Guida cerca in tutte le pagine, divise in sezioni (una per titolo) da `src/lib/ricercaGuida.ts`. Una sezione compare se contiene tutte le parole cercate, anche a metà, senza badare ad accenti e maiuscole; le parole comuni (di, la, in...) si ignorano. L'ordine: parola nel titolo della sezione, poi nel titolo della pagina, poi nel testo; le pagine di `uso` vengono prima di quelle tecniche e delle consegne. La ricerca sta nell'indirizzo (`/guida?cerca=...`), così il tasto Indietro riporta ai risultati. Cerca le parole, non il significato: se serve far trovare una sezione con un'altra parola (per esempio "DDT" per "bolla"), la si scrive nel testo della sezione.

I link tra file `.md` funzionano sia su GitHub sia nell'app. La Guida si scarica solo quando la si apre, per non rallentare l'avvio. Il pulsante **?** di ogni schermata punta a una pagina della guida tramite la proprietà `guida` del componente `IntestazionePagina`.

## Avvisi delle scadenze via email

Edge Function `avvisi-scadenze` (`supabase/functions/avvisi-scadenze/`), pubblicata con `verify_jwt` disattivo perché la chiama pg_cron: i controlli sono nel codice. Ogni ora, al minuto 5, il job `avvisi-scadenze` di pg_cron esegue `private.chiama_avvisi_scadenze()`, che fa una POST con pg_net e l'intestazione `x-avvisi-gettone` (gettone casuale in `private.avvisi_gettone`, mai mostrato); la funzione lo verifica con `token_avvisi_valido` (solo `service_role`). La mail parte se `impostazioni.avvisi_attivi`, se l'ora italiana è almeno `avvisi_ora`, se dal giorno di `avvisi_ultimo_invio` sono passati `avvisi_ogni_giorni` giorni e se `v_calendario_scadenze` ha righe con `data_avviso` fino a oggi. Dall'app (`src/pagine/ImpostazioniAvvisi.tsx`) la prova si chiama con `{ prova: true }` e il token dell'utente: la funzione controlla che il profilo sia `ufficio`, manda sempre e non cambia `avvisi_ultimo_invio`. L'invio usa l'API di Resend (`RESEND_API_KEY` nei segreti delle Edge Functions); mittente `avvisi_mittente` o `onboarding@resend.dev`. L'esito va in `avvisi_ultimo_esito`, mostrato nelle Impostazioni. Le risposte delle chiamate di pg_net restano per qualche ora in `net._http_response`, utile per capire un invio mancato.

## Scadenze nel calendario Google

Edge Function `calendario-scadenze` (`supabase/functions/calendario-scadenze/`), stesso schema degli avvisi: `verify_jwt` disattivo, job `calendario-scadenze` di pg_cron ogni 15 minuti che esegue `private.chiama_calendario_scadenze()` con lo stesso gettone, oppure **Sincronizza adesso** in `src/pagine/ImpostazioniCalendario.tsx` con l'accesso dell'ufficio. L'accesso a Google è un account di servizio del progetto Google Cloud "Gestionale Idroservice" (account Google di Idroservice, senza fatturazione): il file JSON della chiave sta nel segreto `GOOGLE_SERVICE_ACCOUNT`, la funzione firma un JWT RS256 con `crypto.subtle` e lo scambia con un token (ambito `calendar.events`). Il calendario "Scadenze Idroservice" è dell'account Google di Idroservice ed è condiviso con l'account di servizio con il permesso di modificare gli eventi; il suo ID è in `impostazioni.calendario_id`.

A ogni giro la funzione legge tutte le righe di `v_calendario_scadenze` e gli eventi del calendario con la proprietà privata `gestionale=1`, poi allinea: crea gli eventi che mancano, riscrive quelli con l'impronta (SHA-256 di titolo, descrizione e data, nella proprietà privata `impronta`) diversa, toglie quelli la cui chiave (`origine:id`) non c'è più e gli eventuali doppioni. Gli eventi sono di tutto il giorno, "liberi" (`transparency: transparent`), senza promemoria propri: gli avvisi sono la mail. L'esito va in `impostazioni.calendario_ultimo_esito` e, se riuscito, l'ora in `calendario_ultima_sincronizzazione`. Per rifare tutto da capo basta cancellare gli eventi dal calendario: il giro dopo li ricrea.


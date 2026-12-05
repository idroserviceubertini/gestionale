# Passaggio di consegne

## Di chi è

L'app, il codice e i dati appartengono a Idroservice s.r.l. Tutti gli account sono intestati a Idroservice con l'email idroservicesrlubertini@gmail.com; chi sviluppa lavora come collaboratore. Le credenziali sono su Dashlane e sono state consegnate a Simone man mano che venivano create. In questo repository non ci sono password né chiavi segrete.

## Account

| Servizio | Cosa c'è | Verifica in due passaggi |
| --- | --- | --- |
| Google, idroservicesrlubertini@gmail.com | Email di tutti gli account qui sotto e dell'accesso dell'ufficio all'app | Da verificare |
| GitHub, account `idroserviceubertini` | Repository privato `gestionale`. Collaboratore: `emanuelebaldoni` | Sì: Google Authenticator su iPhone di Manu, Pixel e tablet di Simone; codici di backup su Dashlane |
| Supabase, organizzazione "Idroservice S.R.L." (piano Free) | Progetto `gestionale`: database, accessi, archivio file | Da verificare |
| Cloudflare, account di Idroservice | Worker `gestionale`: pubblicazione dell'app | Sì |

Dal 4 dicembre 2026 lo sviluppo si fa con l'account Claude di Idroservice, collegato a GitHub, Supabase, Cloudflare e al Notion di Idroservice. Prima si usava l'account Claude di Manu. Come è stato configurato: [progetto/nuovo-account-claude.md](../../progetto/nuovo-account-claude.md).

Il piano Free di Supabase può mettere in pausa i progetti inattivi: se l'app non riesce a collegarsi al database, controlla lo stato del progetto nella dashboard di Supabase e riattivalo. All'avvio (fase 5) è previsto il passaggio al piano Pro, che non va in pausa, pagato con la carta aziendale.

## Indirizzi

| Cosa | Indirizzo |
| --- | --- |
| App in produzione | https://gestionale.idroservicesrlubertini.workers.dev |
| Anteprime delle pull request | `https://<nome-ramo>-gestionale.idroservicesrlubertini.workers.dev`, indirizzo scritto da Cloudflare nella pull request |
| Repository | https://github.com/idroserviceubertini/gestionale |
| Dashboard Supabase | https://supabase.com/dashboard/project/sdclptqtaxwvmwtcmutn |
| Dashboard Cloudflare | https://dash.cloudflare.com |

## Se cambia chi sviluppa

1. GitHub, repository `gestionale`, **Settings**, **Collaborators**: rimuovi chi esce e invita chi entra.
2. Revoca le app e i token che chi esce aveva collegato: su GitHub le app autorizzate, su Supabase gli access token, su Cloudflare gli API token. Se lavorava con Claude, vanno scollegati anche i connettori del suo account.
3. Se conosceva le password degli account di Idroservice, cambiale e aggiorna Dashlane.
4. Chi entra legge, in ordine: questa pagina, [Architettura](../tecnica/01-architettura.md), [Sviluppo](../tecnica/04-sviluppo.md), [Database](../tecnica/02-database.md).

## Documenti di riferimento

- **Documento mastro** del progetto, con decisioni, requisiti, fasi, idee scartate e registro delle modifiche: è nel repository, in [progetto/](../../progetto/README.md). Fino al 4 dicembre 2026 era un documento Claude nell'account di Manu, che resta come archivio.
- **Prototipo** approvato da Francesco e Simone, da cui vengono schermate e stile: https://claude.ai/artifact/QSdTukKir5G9rTvyhQyF4B
- **Questa guida**, che descrive lo stato reale dell'app.

## Stato del progetto

Aggiornato al 4 dicembre 2026.

| Fase | Stato | Note |
| --- | --- | --- |
| 0: preparazione | Completata | Account, hosting, struttura del database |
| 1: fondamenta | Completata | Struttura del progetto, database su Supabase, accesso, schermate di base, Guida (prima sessione); clienti con import ed export, Impostazioni modificabili (seconda sessione); cantieri e interventi con numero per anno, riepilogo economico, extra, certificazioni e pratiche con cosa manca, link a Drive e campi personalizzati (terza sessione); personale con i soprannomi dei rapportini (quarta sessione); magazzino con articoli, prezzi collegati, inventario, import ed export, attrezzature e fornitori (quinta sessione) |
| 2: rapportini e ore | Da iniziare | |
| 3: magazzino | Da iniziare | Anagrafiche già pronte dalla fase 1: restano terminale TC22, uscite e rientri, bolle e fatture dei fornitori |
| 4: scadenze e personale | Da iniziare | |
| 5: integrazione e avvio | Da iniziare | |

## Decisioni aperte

- Nome del dominio .com: da scegliere con Francesco e Simone. Criteri: corto, contiene "idroservice", non legato a una sola funzione.
- Ricarico: Idroservice parte dal costo netto pagato al fornitore e applica un ricarico che dipende da costo e tipologia del materiale; lo sconto sul listino non si usa. Il ricarico si decide per articolo, anche in blocco dall'elenco; per ora niente regole fisse. Ricarico predefinito da mettere in **Impostazioni** quando è deciso.
- Articoli: l'esportazione di Levante (1.064 articoli) è nel database come dati di prova, con i costi di Levante; i prezzi aggiornati si caricano alla configurazione finale, con export e reimport. Ogni articolo ha un codice interno e uno o più codici fornitore; bolle e fatture si caricano dal foglio Carichi (anche compilato con l'IA) finché la fase 3 non legge direttamente il file XML. Etichette: Dymo LabelWriter 550, rotolo 99012 (89 x 36 mm).
- Clienti: l'esportazione completa di Levante (323 clienti) è già nel database e per ora si tiene; nelle fasi finali si valuta un'integrazione più pulita. Levante non registra la categoria: l'import la propone dai dati e si corregge in blocco dall'elenco; va deciso chi controlla le aziende collaboratrici.
- Scarichi di magazzino (fase 3): si fa come oggi. Il tecnico crea un carico o uno scarico e gli dà un nome che Martina riconosce; Martina lo assegna a un cantiere o intervento già creato o da creare. Oggi il database chiede un lavoro su ogni uscita (`movimenti_magazzino`): nella fase 3 una migrazione deve ammettere gli scarichi con il solo nome, da assegnare dopo.
- Backup e ambiente di prova separato prima dell'uso reale (vedi [Sicurezza](../tecnica/03-sicurezza.md)).

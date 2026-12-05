# Stack, account, costi e struttura del database

Parte del documento mastro (vedi [README](README.md)). Lo schema aggiornato, tabella per tabella, è in [docs/tecnica/02-database.md](../docs/tecnica/02-database.md): qui c'è il disegno iniziale con le ragioni.

## Stack, account e costi

Lo stack costa intorno ai 30 $ al mese, dentro il budget di 100 €: Supabase Pro più l'API di Claude a consumo, mentre l'interfaccia su Cloudflare è gratuita. Prezzi verificati il 2 dicembre 2026.

| Componente | Scelta | Perché | Costo al mese |
| --- | --- | --- | --- |
| Database, login, archivio foto, API | [Supabase](https://supabase.com/pricing) piano Pro | Database relazionale (Postgres): i dati collegati non si perdono e i vincoli impediscono rapportini senza cantiere. Login, archivio file e API per Make e Zapier inclusi. Dati esportabili, nessun vincolo al fornitore. Il piano gratuito [va in pausa dopo una settimana di poca attività](https://supabase.com/kb/faqs/platform/free-project-pausing), il Pro no | 25 $ (un progetto piccolo incluso) |
| Interfaccia web | Cloudflare Workers, piano gratuito | L'interfaccia è un'app statica e tutta la logica sta in Supabase, quindi a Cloudflare resta solo servire i file: le richieste ai file statici sono [gratuite e illimitate](https://developers.cloudflare.com/workers/platform/pricing/) e i [membri si aggiungono gratis](https://developers.cloudflare.com/fundamentals/manage-members/) su ogni piano. In produzione l'app usa un dominio suo, comprato da Idroservice su Cloudflare | 0 |
| Codice | Repository privato su GitHub | Storico di ogni modifica, proprietà di Idroservice | 0 |
| Lettura dei rapportini | API di Claude, modello [Claude Sonnet 5.5](https://platform.claude.com/docs/en/about-claude/pricing) (2 $ per milione di token in ingresso, 10 $ in uscita) | Legge la scrittura a mano e restituisce dati strutturati | Circa 4-5 $ per 200 rapportini (stima, circa 2 centesimi l'uno, da confermare con le prime prove) |
| Calendario | Google Calendar, calendario collegato in sola lettura | Meno fragile di una sincronizzazione nei due sensi | 0 |
| Documenti | Google Drive già in uso | I file pesanti non pesano sul budget | 0 |
| Magazzino | Zebra TC22 già in uso, Wi-Fi del magazzino | Terminale Android con lettore integrato: apre la schermata del magazzino nel browser | 0 |

**Account.** Tutti intestati a idroservicesrlubertini@gmail.com: GitHub, Supabase, Cloudflare e Console Anthropic per la chiave API. Si usano direttamente questi account, con credenziali e codici di verifica in due passaggi su Dashlane; su GitHub il profilo personale di Manu si può aggiungere come collaboratore, gratis, per collegare il repository a Claude. La chiave API resta tra i segreti di Supabase e la usa solo il server, mai l'interfaccia. Carta aziendale da comunicare: serve per Supabase Pro all'avvio e per il credito API in fase 2.

## Struttura del database

Lo schema iniziale ha 26 tabelle e 8 viste ed è stato provato su Postgres con i 5 rapportini reali: le ore danno gli stessi importi scritti a mano (720, 400, 320 e 160 €) e il residuo del cantiere Mucci risulta 5.780 €, come nei conti fatti a mano. Dal 3 dicembre 2026 la versione 0.2 è applicata al progetto Supabase: le migrazioni stanno nel repository, in `supabase/migrations/`, e la spiegazione completa è in `docs/tecnica/02-database.md`, che fa fede rispetto al file `schema_iniziale_v0.1.sql` dei documenti del progetto Claude.

Nel documento originale qui c'era un diagramma delle aree del database e dei loro collegamenti (26 tabelle, schema iniziale).

Ogni area si appoggia al lavoro; restano fuori dal disegno profili, impostazioni e campi personalizzati, che valgono per tutta l'app.

| Area | Tabelle | Cosa tengono | Fase |
| --- | --- | --- | --- |
| Accesso | profili, impostazioni, campi_personalizzati | Ruolo ufficio o magazzino; tariffa oraria, ricarico predefinito, fonte dei materiali; campi creati dall'amministrazione | 1 |
| Clienti | clienti | Committenti con categoria, contatti e campi personalizzati | 1 |
| Cantieri e interventi | lavori, certificazioni, documenti_lavoro | Stato, modalità, preventivo, indirizzo dei lavori; certificazioni richieste; link ai file su Drive | 1 |
| Rapportini e ore | rapportini, ore, rapportini_materiali, voci_extra | Foto e lettura IA; ore per operaio e fascia oraria, di lavoro o interne; materiali ed extra | 2 |
| Fatture | fatture, fatture_lavori | Acconti e saldi con imponibile e incasso; una fattura può coprire più lavori | 2 |
| Magazzino | articoli, fornitori, bolle, bolle_righe, movimenti_magazzino | Articoli con codice etichetta; bolle verso magazzino o cantiere; uscite, rientri e rettifiche | 1 e 3 |
| Personale | personale, personale_alias, personale_documenti, dpi_consegnati | Anagrafica con soprannomi; qualifiche, patentini, corsi e visite con scadenza (solo date, nessun dato sanitario); DPI | 1 e 4 |
| Attrezzature e mezzi | attrezzature, prestiti_attrezzature, mezzi | Chi ha preso cosa e quando l'ha riportato; furgoni | 3 e 4 |
| Scadenze | scadenze | Manutenzioni, F-gas, contratti, furgoni, tarature, garanzie, con anticipo dell'avviso e ricorrenza | 4 |

**Viste di lavoro.** Sono i calcoli pronti che l'app mostra, senza conti a mano.

- Consuntivo e da fatturare: per ogni lavoro ore per tariffa, materiali dalla fonte impostata, extra, fatturato, incassato e residuo; nei lavori a corpo il residuo parte dal preventivo e si vede lo scostamento.
- Articoli: costo medio tra i fornitori (ultimo prezzo di ciascuno dalle bolle, o il costo importato), ricarico, prezzo di vendita e giacenza.
- Ore giornaliere: ore di lavoro e interne per operaio e giorno, base dell'export per le buste paga.
- Certificazioni da fare, rapportini da ripassare e calendario delle scadenze, comprese quelle del personale.

**Regole scritte nel database.**

- Cantieri e interventi stanno in una sola tabella, distinti dal tipo: hanno gli stessi dati e un intervento può diventare cantiere.
- Tariffa e prezzi si copiano sulla riga quando si registra: se cambiano, i consuntivi già registrati restano quelli.
- La giacenza non si scrive a mano: si calcola da uscite, rientri, rettifiche di inventario e bolle verso il magazzino.
- Un rapportino può restare senza lavoro solo finché è da verificare; ore di lavoro senza lavoro o uscite con quantità positive vengono rifiutate.
- Il TC22 entra con un utente "magazzino": legge articoli, lavori aperti, personale e attrezzature, registra solo uscite, rientri e prestiti, non vede clienti né fatture.
- Stati e tipi sono testo con un controllo, non elenchi rigidi: si cambiano con poco lavoro mentre il prototipo migliora.
- Valori ancora da decidere, già previsti: ricarico predefinito (vuoto) e anticipo degli avvisi (30 giorni).

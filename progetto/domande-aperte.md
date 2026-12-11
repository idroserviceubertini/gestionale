# Domande aperte

Parte del documento mastro (vedi [README](README.md)). Una domanda si chiude spuntandola e scrivendo la risposta in [decisioni.md](decisioni.md).

Nessuna blocca l'inizio dello sviluppo: la carta serve all'avvio, le altre si chiudono nella fase in cui servono.

- [ ] Carta aziendale per pagare gli account.
- [x] Bolle in cantiere collegate dal rapportino (parte 2 del blocco 3, proposta di Claude del 10/12/2026): al lavoro va di partenza tutta la bolla, o quello che ne resta, e l'ufficio abbassa le quantità se una parte è andata altrove, oppure il tecnico scrive anche le quantità usate?
- [x] Bolle in cantiere: in Carica bolle si toglie la destinazione "lavoro", così tutte le bolle entrano in magazzino e il cantiere scritto resta solo come indicazione?
- [x] Hosting dell'interfaccia: Vercel Pro o un'alternativa gratuita che ammetta l'uso aziendale (prezzo e condizioni da verificare).
- [x] Materiali da fatturare: fa fede lo scarico dal magazzino con il TC22 (uscite meno rientri) o l'elenco scritto sul rapportino? Senza una regola gli stessi materiali si contano due volte.
- [x] Articoli che non sono in anagrafica (scritti sul rapportino o in una bolla): si crea l'articolo o si registra una voce libera con prezzo a mano?
- [x] Ricarico: una percentuale unica per tutti gli articoli o diversa per articolo o famiglia?
- [x] Foto dei rapportini: nell'archivio dell'app o nella cartella Drive del cantiere?
- [x] Contratti di manutenzione con le aziende: quali dati servono (impianti, periodicità, importo, rinnovo)? Per ora una scadenza ricorrente collegata al cliente con le note (Manu, 11/12/2026).
- [ ] Inventario fisico prima dell'avvio: chi lo fa e quando.
- [x] Nomi completi da associare agli alias Manu, Ste, Nico, Fra, Simo e Marco, e chi sono Lino e Claudio del rapportino del 23/11/2026 sul cantiere Tesori (dipendenti o tecnici esterni).
- [ ] Percentuale di ricarico predefinita, per gli articoli senza un ricarico proprio.
- [x] Esempio dell'Excel delle ore che usa oggi Martina, per copiarne il formato nell'export mensile (fase 2). Arrivato il 7 dicembre 2026: descritto in [ore.md](ore.md).
- [x] Una fattura può coprire più interventi dello stesso cliente? Lo schema lo permette già, da confermare.
- [x] Anticipo predefinito degli avvisi di scadenza: nello schema 30 giorni, da confermare.
- [x] Dove è gestito oggi il DNS di idroserviceubertini.it? Va spostato su Cloudflare prima dell'avvio (fase 5) per dare all'app il suo dominio.
- [ ] Passaggio di consegne: dominio idroserviceubertini.it e sito oggi sono sull'hosting di Manu, le credenziali sul suo Dashlane. Come ci accede Idroservice se Manu si sgancia (intestazione del dominio, credenziali condivise con Francesco)?
- [ ] Nome del dominio dell'app (un .com o simile), da comprare su Cloudflare con la carta aziendale prima dell'avvio.
- [ ] Verifica in due passaggi sugli account Google e Supabase di Idroservice: è attiva? (GitHub e Cloudflare sì)
- [ ] Categoria dei 323 clienti importati da Levante (per esempio EDILDUE ed EDIL NO PROBLEM, oggi azienda finale e privato): chi controlla le aziende collaboratrici e le altre categorie proposte dall'app?
- [ ] Serve poter segnare a mano un dato come incerto o da verificare (clienti, lavori, personale), con un controllo che li elenca? Utile ora per provare l'app con i dati di prova e dopo per l'ufficio.
- [x] Formato delle etichette Dymo LabelWriter (codice del rotolo o misure) e modello della stampante, per stampare dall'app le etichette con il codice a barre.
- [x] Domande a Martina sull'Excel delle ore (straordinari, buoni pasto, cosa vuol dire "NO", a chi va il file): elenco in [ore.md](ore.md).
- [ ] Parere di Francesco sul modulo rapportino nuovo ([modulo-rapportino.html](modulo-rapportino.html)).
- [x] Il modulo ha 18 righe di materiali sul retro, ma l'intervento Sestilli ne aveva 22: quando non bastano si usa un secondo modulo? Sì (Manu, 07/12/2026): stessa data e stesso cliente, nell'app diventano un solo rapportino.
- [ ] Quale programma di fatturazione usa Idroservice per le fatture elettroniche, e se ha delle API (serve anche alle richieste per le fasi successive in [requisiti.md](requisiti.md)).

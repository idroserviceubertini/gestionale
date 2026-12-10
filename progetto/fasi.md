# Fasi di sviluppo

Parte del documento mastro (vedi [README](README.md)).

Lo sviluppo è diviso in 7 fasi dopo la raccolta dei requisiti; si parte da rapportini e ore perché sono la strada più corta per fatturare prima. Ogni fase richiede una o più sessioni: ognuna parte da questo documento e lo aggiorna alla fine.

| Fase | Cosa contiene | Stato |
| --- | --- | --- |
| Requisiti | Tre giri di domande, analisi di 5 rapportini reali, questo documento | Completata |
| 0. Preparazione | Account GitHub (Idroservice e Manu), Supabase e Cloudflare con l'email Idroservice; scelta dell'hosting; struttura del database. La carta aziendale passa alla fase 2 (credito API) e all'avvio (Supabase Pro, dominio) | Completata |
| 1. Fondamenta | Accesso, clienti con elenco filtrabile, scheda e import/export in massa; cantieri e interventi con stati, committente e indirizzo separati, campi personalizzati, segnalazione certificazioni, collegamento a Drive; personale con alias; articoli con codice etichetta, prezzo medio e ricarico; sezione Guida con la documentazione | Completata (magazzino 0.5.0 il 05/12/2026) |
| 2. Rapportini e ore | Modello cartaceo nuovo (approvato il 07/12/2026); foto, lettura IA e verifica; ore per operaio e attività interne; consuntivo e confronto con il preventivo; extra; vista da fatturare; fatture e incassi; vista certificazioni; export mensile delle ore. Prima della lettura con l'IA serve la carta aziendale per il credito API di Claude. Primo blocco fatto il 07/12/2026: rapportino inserito a mano, ore alle persone (anche d'ufficio) e conti del lavoro, versione 0.6.0. Secondo blocco il 09/12/2026: lettura dalle foto di rapportini e bolle, versioni 0.7.0 e 0.8.0. Terzo blocco il 09/12/2026: assenze e mese delle ore per le buste paga, versione 0.9.0 online senza prova. Quarto blocco il 09/12/2026: da fatturare, registro di fatture e incassi, certificazioni, versione 0.10.0 online dal 10/12/2026 dopo la prova di Manu, con la mail delle ore al commercialista. Fase costruita, restano le prove con l'ufficio | In prova |
| 3. Magazzino e attrezzature | Schermata sul TC22 per uscite e rientri per cantiere; bolle dei fornitori (in cantiere e reintegro); registro attrezzature; fattura elettronica XML dei fornitori. Piano in quattro blocchi: 1) fattura elettronica XML, fatto il 10/12/2026 (versione 0.11.0, da provare con file veri); 2) terminale TC22 con uscite e rientri per lavoro o con un nome da assegnare, prestiti di attrezzature; 3) materiali da fatturare dal magazzino, confronto con il rapportino e doppi scarichi; 4) fattore di conversione, codici produttore, unione degli articoli doppi | In corso |
| 4. Scadenze e personale | Scadenze con anticipo impostabile, avvisi email, calendario Google; database del personale completo (qualifiche, corsi, visite, DPI) | Da iniziare |
| 5. Integrazione e avvio | Import dei dati reali (articoli e clienti da Levante, Excel delle ore), inventario fisico, prova in parallelo con la carta, formazione | Da iniziare |
| 6. Dopo l'avvio | Scorte minime e riordino, inventari periodici, matricole e garanzie, collegamenti con Make, Zapier e Claude | Da iniziare |

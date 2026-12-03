# Prossima sessione: clienti

Questa pagina dice da dove si riparte. Si aggiorna alla fine di ogni sessione di sviluppo.

## Dove siamo (3 dicembre 2026)

Fase 1, prima sessione chiusa. L'app è online su https://gestionale.idroservicesrlubertini.workers.dev con accesso, recupero password, menu, Home, Impostazioni in sola lettura e Guida. Il database ha tutte le tabelle dello schema 0.2, ancora vuote. Pull request #1, #2 e #3 unite; ogni nuova pull request ha la sua anteprima.

## Come si riparte

1. Collegare alla sessione il repository GitHub `idroserviceubertini/gestionale` e leggere `CLAUDE.md`, questa guida e il documento mastro (link nel [passaggio di consegne](01-passaggio-di-consegne.md)).
2. Creare un ramo per la sessione, per esempio `fase-1-clienti`.
3. Il database si raggiunge con il connettore Supabase (progetto `sdclptqtaxwvmwtcmutn`), la pubblicazione è automatica dopo il merge.

## Obiettivo della sessione

| Parte | Cosa deve fare |
| --- | --- |
| Elenco clienti | Tabella con ricerca per nome, comune, partita IVA e codice fiscale; filtro per categoria; ordinamento per colonna; archiviati nascosti con un filtro per mostrarli |
| Scheda cliente | Dati del cliente modificabili; sezioni per cantieri e interventi, fatture e incassi, che si riempiono nelle sessioni successive |
| Nuovo cliente e archiviazione | Inserimento con i controlli minimi (denominazione obbligatoria, avviso se partita IVA o codice fiscale esistono già); archiviare invece di eliminare |
| Import | Da file Excel o CSV: anteprima delle righe, abbinamento delle colonne, controllo dei duplicati, conferma. Lo stesso import aggiorna in massa i clienti già presenti, riconosciuti dal codice esterno |
| Export | Elenco filtrato in Excel |
| Impostazioni | Modifica di tariffa oraria, ricarico predefinito, anticipo degli avvisi e fonte dei materiali, promessa nella sessione precedente |
| Guida | Pagina d'uso dei clienti e aggiornamento delle pagine tecniche |

Cosa c'è già nel database: tabella `clienti` con categoria (privato, azienda collaboratrice, azienda finale, amministratore di condominio), denominazione, partita IVA, codice fiscale, indirizzo, CAP, comune, provincia, telefono, email, PEC, referente, note, campi personalizzati (`campi_extra`), codice esterno per Levante e archiviazione; tabella `campi_personalizzati` per i campi aggiunti dall'ufficio; indice per la ricerca veloce sul nome.

## Da preparare prima della sessione

- **Esportazione dei clienti da Levante**, anche solo una ventina di righe, in Excel o CSV: serve a costruire l'import sulle colonne vere. Se Levante non esporta, bastano le schermate della scheda cliente. Va chiesta a Martina.
- **Percentuale di ricarico predefinita**, se è già decisa: si inserisce dalle Impostazioni appena la modifica è pronta.

## Da decidere durante la sessione

- Google Sheets: proposta di partire con l'import di file Excel e CSV (da Google Sheets si scarica il file) e collegare Google direttamente nella fase 4, insieme al calendario.
- Campi obbligatori per categoria: per esempio partita IVA richiesta per le aziende e non per i privati.

## Sessioni successive della fase 1

1. Cantieri e interventi.
2. Personale con i soprannomi dei rapportini.
3. Articoli del magazzino con codice etichetta, costo medio e ricarico.

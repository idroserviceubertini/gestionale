# Clienti

La schermata **Clienti** raccoglie l'anagrafica di tutti i committenti: privati, aziende e condomini. Da qui si cercano, si aprono, si aggiungono, si importano da Excel o CSV e si esportano.

## Le categorie

Ogni cliente ha una categoria, che si cambia in qualunque momento dalla scheda o, per più clienti insieme, dall'elenco.

| Categoria | Chi è |
| --- | --- |
| Privato | Persona fisica: abitazioni, piccoli interventi |
| Azienda collaboratrice | Impresa che lavora con Idroservice sui propri cantieri, per esempio un'impresa edile o un altro impiantista |
| Azienda finale | Azienda o ente che usa l'impianto: uffici, negozi, stabilimenti, associazioni, comuni |
| Amministratore di condominio | Condomini e i loro amministratori |

## L'elenco

- **Cerca**: trova i clienti per nome, comune, partita IVA, codice fiscale, telefono, email, referente o codice di Levante. Più parole restringono la ricerca: "rossi ancona" trova i Rossi di Ancona.
- **Categoria**: mostra una sola categoria.
- **Controlli**: mostra i clienti da sistemare: aziende senza partita IVA, clienti senza telefono né email, dati da correggere (partita IVA, codice fiscale, CAP, email o PEC scritti male) e possibili doppioni (stessa partita IVA, stesso codice fiscale o stessa denominazione).
- **Mostra archiviati**: i clienti archiviati sono nascosti; con questa spunta ricompaiono, in grigio.
- **Ordinare**: un clic sul titolo di una colonna ordina per quella colonna, un secondo clic inverte l'ordine. I valori vuoti restano in fondo.

Ricerca, filtri e ordine restano nell'indirizzo della pagina: tornando indietro dalla scheda di un cliente si ritrova l'elenco come lo si era lasciato. **Togli i filtri** riporta l'elenco completo.

Su telefono le colonne email e partita IVA sono nascoste: si vedono aprendo la scheda.

### Modificare più clienti insieme

Spunta i clienti nella prima colonna (la spunta nell'intestazione li seleziona tutti quelli dell'elenco filtrato). Compare una barra con:

- **Cambia categoria in...** e **Applica**: assegna la stessa categoria a tutti i selezionati;
- **Archivia**: archivia i selezionati;
- **Ripristina**: con "Mostra archiviati" attivo, riporta i selezionati tra i clienti attivi.

## La scheda del cliente

Si apre con un clic sul cliente. Tutti i campi si modificano direttamente; **Salva le modifiche** si attiva appena cambia qualcosa e **Annulla le modifiche** riporta i valori salvati. Se lasci la pagina con modifiche non salvate (menu, collegamenti, chiusura della scheda del browser) l'app chiede conferma.

Al salvataggio i valori vengono messi in ordine da soli: spazi doppi tolti, comune con le iniziali maiuscole ("FALCONARA MARITTIMA" diventa "Falconara Marittima"), provincia in maiuscolo, telefoni senza spazi né trattini, partita IVA e codice fiscale senza spazi, email in minuscolo.

In alto compaiono gli avvisi, che non impediscono mai di salvare:

- azienda senza partita IVA;
- partita IVA o codice fiscale non validi (la cifra di controllo non torna);
- CAP che non ha 5 cifre, email o PEC scritte male;
- possibili doppioni: altri clienti con la stessa denominazione, partita IVA o codice fiscale, con il collegamento per aprirli.

Sotto i dati ci sono le sezioni **Cantieri e interventi** e **Fatture e incassi** del cliente: si riempiono quando quelle parti dell'app saranno pronte (cantieri e interventi nella fase 1, fatture nella fase 2).

### Archiviare invece di eliminare

I clienti non si eliminano: si archiviano con il pulsante **Archivia** in alto. Un cliente archiviato sparisce dall'elenco, ma resta con tutti i suoi dati, i cantieri e le fatture, e si ripristina quando serve.

## Nuovo cliente

**Nuovo cliente** apre una scheda vuota. L'unico campo obbligatorio è la denominazione: cognome e nome per i privati, ragione sociale per le aziende. Se esiste già un cliente con la stessa denominazione, partita IVA o codice fiscale, l'app lo mostra e chiede di premere di nuovo **Salva il cliente** per confermare che è un cliente diverso.

## Importare da Excel o CSV

**Importa** porta a una procedura in quattro passaggi. Nulla viene scritto nel database finché non si conferma l'ultimo.

1. **File**: un file Excel `.xlsx` o un CSV, con una riga di intestazioni. Va bene l'esportazione dei clienti di Levante così com'è. Il vecchio formato `.xls` non si legge: aprilo in Excel e salvalo come `.xlsx`. Da Google Sheets: **File**, **Scarica**, **Microsoft Excel** oppure **CSV**.
2. **Colonne**: l'app riconosce da sola le intestazioni più comuni (per esempio "Nome / Rag.Soc.", "Città / Località", "P.IVA", "E-mail") e le abbina ai campi del gestionale; per ogni colonna mostra un valore di esempio. Controlla gli abbinamenti e cambia quelli sbagliati; le colonne inutili restano su "Non importare". Qui scegli anche la categoria dei clienti nuovi quando il file non ha una colonna "Categoria".
3. **Anteprima**: per ogni riga dice se è un cliente nuovo, un cliente già presente da aggiornare (con i campi che cambiano) o già presente senza modifiche, e mostra gli avvisi. La categoria si può cambiare riga per riga. Le righe con un possibile doppione partono escluse: spuntale se sono clienti diversi.
4. **Fatto**: quanti clienti sono stati inseriti e aggiornati, e le eventuali righe non importate con il motivo.

### Cosa controlla l'anteprima

- **Doppioni**: stessa partita IVA, codice fiscale o denominazione di un'altra riga del file o di un cliente già nel gestionale.
- **Stesso numero di telefono** su clienti diversi: spesso è il numero dell'ufficio salvato per sbaglio. È solo un avviso.
- **Solo il nome**: righe senza nessun altro dato oltre alla denominazione.
- **Dati da correggere**: partita IVA, codice fiscale, CAP, email e PEC scritti male; aziende senza partita IVA.
- **Codice esterno ripetuto** nel file: la seconda riga non si importa.

### La categoria proposta

Se il file non ha la categoria e scegli "Proponi dai dati", l'app propone: amministratore di condominio se il nome contiene "condominio"; azienda finale se c'è una partita IVA, un codice fiscale di 11 cifre o una forma societaria nel nome (srl, snc, sas, spa, coop); privato in tutti gli altri casi. La proposta non distingue le aziende collaboratrici dalle finali: va controllata nell'anteprima, e si corregge anche dopo dall'elenco con la selezione multipla.

### Aggiornare i clienti già presenti

L'import riconosce un cliente già presente dall'**ID gestionale** (la colonna che c'è nei file esportati) oppure dal **codice esterno**, cioè il codice del cliente in Levante. In quel caso aggiorna solo i campi che nel file hanno un valore diverso: le celle vuote non cancellano mai i dati già salvati. La categoria di un cliente già presente cambia solo se il file ha una colonna "Categoria" o se la scegli nell'anteprima.

## Esportare in Excel

**Esporta** scarica un file Excel con i clienti che vedi nell'elenco, con gli stessi filtri e lo stesso ordine. Le colonne sono: denominazione, categoria, referente, partita IVA, codice fiscale, indirizzo, CAP, comune, provincia, telefono, cellulare, email, PEC, note, archiviato, codice esterno e ID gestionale.

Per correggere molti clienti in una volta: esporta, modifica il file in Excel senza toccare la colonna "ID gestionale", poi reimportalo. L'anteprima mostra cosa cambia prima di salvare. La colonna "Archiviato" serve solo da consultare: l'import non la legge.

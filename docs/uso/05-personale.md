# Personale

La schermata **Ore e personale** raccoglie le persone di Idroservice: tecnici, titolari e ufficio. Per ognuna l'app tiene i dati principali e i soprannomi con cui firma i rapportini, che dalla fase 2 servono alla lettura dei rapportini per sapere di chi sono le ore. Le ore per persona e giornata, con l'export mensile per il consulente paghe, arrivano nella fase 2.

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

## I controlli

I controlli segnalano i dati da completare senza mai bloccare il salvataggio.

| Controllo | Quando compare |
| --- | --- |
| Senza soprannome | Persona attiva senza nessun soprannome |
| Senza cognome | Manca il cognome |
| Tutti i dati da completare | Almeno uno dei controlli precedenti |

Nella scheda compare anche l'avviso se l'email è scritta male.

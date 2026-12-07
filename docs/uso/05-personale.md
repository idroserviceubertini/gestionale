# Personale

La schermata **Ore e personale** ha due schede, in alto: **Personale** raccoglie le persone di Idroservice (tecnici, titolari e ufficio) con i dati principali e i soprannomi con cui firmano i rapportini; **Ore** mostra le ore di ogni persona, dai rapportini e d'ufficio, con il riepilogo dell'anno. L'export mensile per il consulente paghe arriva più avanti.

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

**Giorno per giorno.** Scegliendo una persona e un mese compaiono tutte le sue ore, giorno per giorno: tipo, lavoro e rapportino da cui arrivano (con il link), orari e ore, con il totale del mese.

Le ore dei rapportini si cambiano dal rapportino, non da qui: vedi [Rapportini](07-rapportini.md).

## I controlli

I controlli segnalano i dati da completare senza mai bloccare il salvataggio.

| Controllo | Quando compare |
| --- | --- |
| Senza soprannome | Persona attiva senza nessun soprannome |
| Senza cognome | Manca il cognome |
| Tutti i dati da completare | Almeno uno dei controlli precedenti |

Nella scheda compare anche l'avviso se l'email è scritta male.

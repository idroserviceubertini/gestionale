# Pubblicazione

## Come funziona

L'app è pubblicata su Cloudflare Workers come file statici. `wrangler.jsonc` indica di pubblicare la cartella `dist/` e di rispondere con `index.html` a ogni indirizzo che non corrisponde a un file, così i link diretti alle schermate funzionano.

Workers Builds collega il repository GitHub al Worker `gestionale`:

| Evento | Comandi | Risultato |
| --- | --- | --- |
| Push su `main` | `npm run build`, poi `npx wrangler deploy` | Nuova versione in produzione |
| Push su un altro ramo | `npm run build`, poi `npx wrangler preview` | Anteprima con un indirizzo proprio, scritto da Cloudflare come commento nella pull request |

Indirizzi:

- produzione: `https://gestionale.<sottodominio>.workers.dev`, fino al dominio definitivo;
- anteprime: `https://<nome-ramo>-gestionale.<sottodominio>.workers.dev`, una per ramo, aggiornata a ogni push.

Le build di Cloudflare installano da sole le dipendenze e usano Node.js 22, la versione indicata nel file `.node-version`.

`<sottodominio>` è quello dell'account Cloudflare di Idroservice: `idroservicesrlubertini`. La produzione è quindi https://gestionale.idroservicesrlubertini.workers.dev. Le anteprime sono pubbliche come la produzione, ma senza accesso non mostrano dati. Il blocco `previews` di `wrangler.jsonc` contiene le impostazioni delle anteprime: oggi è vuoto perché sono identiche alla produzione.

## Collegare il repository (una volta sola)

1. Dashboard Cloudflare, **Workers & Pages**, **Create application**, poi l'importazione di un repository da GitHub.
2. Autorizza l'app Cloudflare sull'account GitHub `idroserviceubertini`, solo per il repository `gestionale`.
3. Scegli il repository `gestionale`.
4. Nome del Worker: `gestionale`. Deve essere uguale a `name` in `wrangler.jsonc`, altrimenti la build si ferma.
5. Comando di build `npm run build`, comando di deploy `npx wrangler deploy`, build delle anteprime attive con il comando `npx wrangler preview`.
6. Conferma e attendi la prima build.

Nella pagina del Worker si trovano poi la cronologia delle build e i log (**Deployments**) e le impostazioni delle build (**Settings**, **Builds**).

## Configurare Supabase dopo il primo deploy

L'email per scegliere una nuova password contiene un link all'app: Supabase lo accetta solo verso indirizzi autorizzati. Dashboard Supabase, **Authentication**, **URL Configuration**:

- **Site URL**: l'indirizzo di produzione;
- **Redirect URLs**: l'indirizzo di produzione seguito da `/**`, le anteprime con `https://*-gestionale.<sottodominio>.workers.dev/**` e lo sviluppo locale con `http://localhost:5173/**`.

## Dominio definitivo (fase 5)

1. Idroservice acquista il dominio .com su Cloudflare.
2. Il dominio si collega al Worker come dominio personalizzato (pagina del Worker, **Domains**).
3. Si aggiornano Site URL e Redirect URLs su Supabase e questa guida.
4. Si valuta di spegnere l'indirizzo workers.dev di produzione.

## Tornare a una versione precedente

La strada più pulita è annullare la modifica su `main` con un revert: la build pubblica la versione precedente e il repository resta allineato. In emergenza, dalla pagina del Worker si può rimettere in produzione una versione precedente, oppure si usa `npx wrangler rollback`.

Tornare indietro con l'app non annulla le migrazioni del database: per questo devono restare compatibili con il codice già pubblicato (vedi [Sviluppo](04-sviluppo.md)).

## Intestazioni e cache

`public/_headers` aggiunge le intestazioni di sicurezza a tutte le risposte (vedi [Sicurezza](03-sicurezza.md)) e fa conservare per un anno i file in `/assets/`. Si può fare senza rischi perché il loro nome contiene un'impronta che cambia a ogni versione.

## Pubblicazione manuale

Solo in emergenza, se Workers Builds non funziona: `npx wrangler login` con l'account Cloudflare di Idroservice, poi `npm run build` e `npm run pubblica`.

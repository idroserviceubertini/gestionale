# Idee scartate

Parte del documento mastro (vedi [README](README.md)). Restano qui con il motivo, così non si ridiscutono.

Queste idee sono state valutate e scartate il 2 dicembre 2026; si riaprono solo con una nuova decisione nel registro.

| Data | Idea | Motivo |
| --- | --- | --- |
| 05/12/2026 | Caricare il magazzino solo dalle fatture XML, senza bolle | Zero lavoro a mano, ma giacenza e materiali sui cantieri in ritardo fino a un mese: contro l'obiettivo di fatturare presto |
| 05/12/2026 | Una sola funzione per bolle e fatture, con confronto riga per riga tra bolla e fattura | Troppe regole da insegnare e troppi casi in cui si inceppa: la bolla carica le quantità, la fattura i costi, e non si toccano |
| 03/12/2026 | Spostare il DNS di idroserviceubertini.it su Cloudflare per un sottodominio dell'app | Un dominio dedicato non tocca sito e posta, nasce intestato a Idroservice e non dipende dall'hosting di Manu |
| 03/12/2026 | Sottodominio con CNAME da SiteGround verso Cloudflare, lasciando là il DNS | Funziona solo con Cloudflare Pages: Workers vuole il dominio su Cloudflare e la delega del solo sottodominio è riservata al piano Enterprise. Cloudflare consiglia Workers per i progetti nuovi e lì concentra le novità; in più il DNS resterebbe sull'hosting di Manu |
| 03/12/2026 | Organizzazioni con Manu come membro o amministratore | Non servono: Manu ha tutti gli accessi agli account Idroservice e così si evita ogni dubbio sui costi per membro |
| 02/12/2026 | Vercel Pro per l'interfaccia | 20 $ al mese di piattaforma più 20 $ per ogni membro con ruolo Owner o Member: con Manu nel team circa 40 $ al mese solo per servire file statici ([fonte](https://vercel.com/docs/plans/pro-plan)) |
| 02/12/2026 | Netlify, piano gratuito | Un solo membro, il proprietario, e 300 crediti al mese con 15 crediti per ogni pubblicazione in produzione: circa 20 pubblicazioni al mese ([fonte](https://www.netlify.com/changelog/netlify-pricing-update-introducing-credit-based-plans/)) |
| 02/12/2026 | Ordine di lavoro precompilato dall'app con numero progressivo e QR del cantiere | Il rapportino si stampa vuoto e il numero d'ordine non interessa |
| 02/12/2026 | Lettura con IA delle bolle dei fornitori | Le bolle le inserisce a mano l'amministrazione |
| 02/12/2026 | Account separati per ogni utente | Scelto un unico accesso per amministrazione e titolare |
| 02/12/2026 | Margine per cantiere con il costo reale degli operai | Basta il valore da fatturare |
| 02/12/2026 | Tariffe diverse per straordinari, urgenze, festivi, chiamata o trasferta | Non esistono: tariffa unica di 40 € l'ora più IVA |
| 02/12/2026 | Ore e materiali divisi per categoria di lavoro (idraulico, elettrico, arredo bagno) | Non serve |
| 02/12/2026 | PC fisso in magazzino come postazione per la pistola | Il TC22 è già un terminale Android con Wi-Fi: la schermata del magazzino gira lì |
| 02/12/2026 | Furgoni gestiti come piccoli magazzini | Non serve |
| 02/12/2026 | Timbratura con posizione GPS | Non voluta |
| 02/12/2026 | Ore dei tecnici esterni nell'app | I tecnici esterni non registrano ore |
| 02/12/2026 | Dati già pronti per la Banca Dati F-gas | Non serve: la comunicazione la fa l'amministrazione |
| 02/12/2026 | Consensi marketing nel CRM | Non servono |
| 02/12/2026 | Preventivi creati dentro l'app | Si fanno in Google Docs e si caricano |
| 02/12/2026 | Digitalizzazione dei rapportini passati | Non serve |
| 02/12/2026 | Mantenere Levante collegato all'app | L'app lo sostituisce del tutto |
| 02/12/2026 | App su SiteGround o WordPress | Login, sicurezza, backup, archivio file e API andrebbero costruiti e mantenuti a mano; l'account non è di Idroservice |
| 02/12/2026 | Piano gratuito di Supabase | Va in pausa dopo una settimana di poca attività |
| 02/12/2026 | Piano gratuito di Vercel | Riservato all'uso non commerciale |

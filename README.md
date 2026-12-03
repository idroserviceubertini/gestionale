# Gestionale Idroservice

Web app gestionale su misura per Idroservice s.r.l. (Ancona): clienti, cantieri e interventi, rapportini, ore, magazzino, certificazioni e scadenze. Codice e dati appartengono a Idroservice s.r.l.

- **Guida completa**: [docs/README.md](docs/README.md). È la stessa che si legge nell'app, alla voce Guida.
- **Regole per lo sviluppo con Claude**: [CLAUDE.md](CLAUDE.md).

## Avvio rapido

```sh
npm install
npm run dev
```

L'app si apre su http://localhost:5173 e si collega al database Supabase del progetto. Comandi, flusso di lavoro e convenzioni sono in [Sviluppo](docs/tecnica/04-sviluppo.md).

## Tecnologie

React e TypeScript con Vite per l'interfaccia, Supabase per database, accessi e file, Cloudflare Workers per la pubblicazione. Dettagli in [Architettura](docs/tecnica/01-architettura.md).

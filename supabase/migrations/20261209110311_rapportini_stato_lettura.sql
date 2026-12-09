-- Lettura dei rapportini in due fasi: la foto si carica (anche dal telefono) e la lettura continua sul server;
-- l'ufficio verifica dopo, dal computer. Lo stato della lettura sta sul rapportino.
alter table public.rapportini
  add column lettura_stato text check (lettura_stato in ('in_corso', 'fatta', 'errore')),
  add column lettura_errore text,
  add column lettura_iniziata_il timestamptz;

comment on column public.rapportini.lettura_stato is
  'Lettura delle foto con Claude: in_corso, fatta, errore; vuoto se le foto non sono mai state lette. Una lettura in_corso da più di 5 minuti si considera interrotta.';
comment on column public.rapportini.lettura_errore is 'Messaggio della lettura non riuscita, da mostrare all''ufficio.';
comment on column public.rapportini.lettura_iniziata_il is 'Quando è partita l''ultima lettura.';

-- Le letture già fatte prima di questa migrazione.
update public.rapportini set lettura_stato = 'fatta' where lettura_ia is not null and lettura_stato is null;

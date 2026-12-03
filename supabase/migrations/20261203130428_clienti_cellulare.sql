-- Fase 1, sessione clienti: Levante tiene separati telefono fisso e cellulare.
-- Il cellulare servirà anche per SMS o WhatsApp dei promemoria di manutenzione (fase 4).
alter table public.clienti add column cellulare text;

comment on column public.clienti.telefono is 'Telefono fisso o numero principale.';
comment on column public.clienti.cellulare is 'Cellulare, separato dal fisso come in Levante.';
comment on column public.clienti.codice_esterno is 'Codice del cliente in Levante: l''import aggiorna i clienti già presenti riconoscendoli da questo codice.';

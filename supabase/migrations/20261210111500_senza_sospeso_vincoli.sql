-- Secondo passaggio dopo buono_pasto_senza_sospeso: la versione online (0.10.0) non propone più Sospeso,
-- quindi i vincoli su lavori.stato e rapportini.stato_lavoro non lo accettano più (Manu, 10/12/2026).

alter table public.lavori drop constraint lavori_stato_check;
alter table public.lavori add constraint lavori_stato_check
  check (stato = any (array['sopralluogo', 'preventivo', 'accettato', 'in_corso', 'chiuso', 'fatturato', 'incassato']));

alter table public.rapportini drop constraint rapportini_stato_lavoro_check;
alter table public.rapportini add constraint rapportini_stato_lavoro_check
  check (stato_lavoro = any (array['sopralluogo', 'preventivo', 'in_corso', 'chiuso']));

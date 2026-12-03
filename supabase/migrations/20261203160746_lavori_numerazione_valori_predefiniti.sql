-- Valori predefiniti solo formali: chi crea un lavoro non deve indicare anno e progressivo,
-- che il trigger lavori_numero assegna sempre (e che i tipi generati rendono così facoltativi).
alter table public.lavori
  alter column anno set default 0,
  alter column progressivo set default 0;

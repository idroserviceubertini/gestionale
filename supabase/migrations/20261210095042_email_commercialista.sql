-- Indirizzo a cui si manda il riepilogo delle ore del mese per le buste paga (Manu, 10/12/2026).
alter table public.impostazioni add column email_commercialista text
  check (email_commercialista is null or email_commercialista ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
comment on column public.impostazioni.email_commercialista is 'Mail del commercialista: destinatario del riepilogo delle ore del mese.';

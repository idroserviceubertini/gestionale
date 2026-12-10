-- Chi entra di partenza nella mail delle ore al commercialista (Manu, 10/12/2026: tutti tranne Simone).
alter table public.personale add column al_commercialista boolean not null default true;
comment on column public.personale.al_commercialista is 'Spuntata di partenza nella mail delle ore del mese al commercialista.';

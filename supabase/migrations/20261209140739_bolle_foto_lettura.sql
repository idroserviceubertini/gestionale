-- Bolle dei fornitori lette dalle foto con l'IA (fase 2, blocco 2, seconda parte).
-- Stesso schema dei rapportini: le foto si riducono nel browser e vanno nel bucket privato "bolle"; la Edge Function
-- leggi-bolla legge in sottofondo e scrive la lettura qui; l'ufficio verifica la bolla accanto alla foto e la carica con
-- registra_carichi, come il foglio Carichi: righe riconosciute in giacenza o sul lavoro, le altre in Da abbinare.
-- Decisione del 5 dicembre 2026: la bolla è la sola fonte delle quantità, la fattura dei costi. Solo aggiunte.

-- 1. Bolle da foto -------------------------------------------------------------------------------------------

create table public.bolle_foto (
  id                   uuid primary key default gen_random_uuid(),
  stato                text not null default 'da_verificare' check (stato in ('da_verificare', 'caricata')),
  foto                 text[] not null default '{}',
  lettura_stato        text check (lettura_stato in ('in_corso', 'fatta', 'errore')),
  lettura_errore       text,
  lettura_iniziata_il  timestamptz,
  lettura_ia           jsonb,
  fornitore_scritto    text,
  numero               text,
  data                 date,
  bolla_id             uuid unique references public.bolle(id) on delete set null,
  caricata_il          timestamptz,
  creato_il            timestamptz not null default now(),
  aggiornato_il        timestamptz not null default now(),
  check (stato <> 'caricata' or caricata_il is not null)
);
comment on table public.bolle_foto is
  'Foto di una bolla (DDT) di un fornitore e la sua lettura con Claude. Da verificare finché l''ufficio non la carica: '
  'allora diventa una bolla vera (bolla_id) con registra_carichi. Si scarta eliminandola.';
comment on column public.bolle_foto.foto is
  'Percorsi delle foto nel bucket "bolle" (<id>/<n>-<ora>.jpg), in ordine. Ridotte nel browser a 1600 px, JPEG.';
comment on column public.bolle_foto.lettura_stato is
  'Lettura con Claude: in_corso, fatta, errore; vuoto se mai letta. In corso da oltre 5 minuti = interrotta.';
comment on column public.bolle_foto.lettura_ia is
  'Ultima lettura: modello, token, costo stimato in dollari e campi letti (fornitore, numero, data, righe, dubbi). '
  'La scrive la Edge Function leggi-bolla; quello che conta è la bolla caricata dopo la verifica.';
comment on column public.bolle_foto.fornitore_scritto is 'Fornitore come letto sulla bolla, per l''elenco.';
comment on column public.bolle_foto.numero is 'Numero del DDT come letto, per l''elenco.';
comment on column public.bolle_foto.data is 'Data del DDT come letta, per l''elenco.';
comment on column public.bolle_foto.bolla_id is 'La bolla registrata dopo la verifica.';

create index bolle_foto_da_verificare_idx on public.bolle_foto (creato_il) where stato = 'da_verificare';

alter table public.bolle_foto enable row level security;
-- Solo l'ufficio, come i rapportini da foto. Se in fase 3 fotograferà anche il magazzino, si aggiunge una regola.
create policy ufficio_tutto on public.bolle_foto for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
grant select, insert, update, delete on public.bolle_foto to authenticated;
grant all on public.bolle_foto to service_role;

create trigger bolle_foto_aggiornato_il
  before update on public.bolle_foto
  for each row execute function private.imposta_aggiornato_il();

-- 2. Archivio delle foto delle bolle ------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bolle', 'bolle', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy bolle_ufficio on storage.objects for all to authenticated
  using (bucket_id = 'bolle' and (select private.ruolo_corrente()) = 'ufficio')
  with check (bucket_id = 'bolle' and (select private.ruolo_corrente()) = 'ufficio');

-- 3. Spazio occupato dalle foto di tutti gli archivi, per le Impostazioni --------------------------------------

create function public.spazio_foto()
returns table (archivio text, file bigint, byte bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select o.bucket_id, count(*)::bigint, coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id in ('rapportini', 'bolle')
  group by o.bucket_id
$$;
comment on function public.spazio_foto() is 'Numero e peso in byte delle foto per archivio (rapportini, bolle).';
revoke all on function public.spazio_foto() from public, anon;
grant execute on function public.spazio_foto() to authenticated, service_role;

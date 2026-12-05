-- Codici dei fornitori per articolo, codice interno automatico, bolle leggibili dal terminale.
-- Un articolo ha un solo codice interno (quello dell'etichetta) e uno o più codici fornitore: servono ad abbinare
-- le righe di bolle e fatture all'articolo giusto. Per ogni fornitore un codice porta a un solo articolo.

-- 1. Codici fornitore -----------------------------------------------------------------------------------

create table public.articoli_codici_fornitore (
  id            uuid primary key default gen_random_uuid(),
  articolo_id   uuid not null references public.articoli(id) on delete cascade,
  fornitore_id  uuid not null references public.fornitori(id),
  codice        text not null check (btrim(codice) <> ''),
  chiave        text generated always as (upper(regexp_replace(codice, '\s', '', 'g'))) stored,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  constraint articoli_codici_fornitore_unico unique (fornitore_id, chiave)
);
comment on table public.articoli_codici_fornitore is
  'Codici con cui i fornitori chiamano un articolo. Per EDIF il codice comprende la marca (per esempio "HIS 1234567").';
comment on column public.articoli_codici_fornitore.chiave is
  'Il codice senza spazi e in maiuscolo: è quello che si confronta con bolle e fatture.';
create index articoli_codici_fornitore_articolo_idx on public.articoli_codici_fornitore (articolo_id);

alter table public.articoli_codici_fornitore enable row level security;
create policy ufficio_tutto on public.articoli_codici_fornitore for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
create policy magazzino_legge on public.articoli_codici_fornitore for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');
grant select, insert, update, delete on public.articoli_codici_fornitore to authenticated;
grant all on public.articoli_codici_fornitore to service_role;

create trigger articoli_codici_fornitore_aggiornato_il
  before update on public.articoli_codici_fornitore
  for each row execute function private.imposta_aggiornato_il();

-- 2. Codice interno automatico ----------------------------------------------------------------------------
-- Senza codice, l'articolo prende il numero di 8 cifre che segue quelli di Levante (il più alto della serie 12
-- era 12973697). I numeri già usati si saltano.

create sequence private.codici_articoli start with 12973698;
revoke all on sequence private.codici_articoli from public, anon, authenticated;

create function private.assegna_codice_articolo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.codice := nullif(btrim(new.codice), '');
  while new.codice is null loop
    new.codice := lpad(nextval('private.codici_articoli')::text, 8, '0');
    if exists (select 1 from public.articoli where lower(codice) = lower(new.codice) and id <> new.id)
       or exists (select 1 from public.attrezzature where lower(codice) = lower(new.codice)) then
      new.codice := null;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.assegna_codice_articolo() from public, anon, authenticated;

-- Il nome viene prima di articoli_codice_unico: i trigger dello stesso momento partono in ordine alfabetico.
create trigger articoli_codice_automatico
  before insert or update of codice on public.articoli
  for each row execute function private.assegna_codice_articolo();

-- 3. Il terminale legge le bolle --------------------------------------------------------------------------
-- La giacenza di v_articoli somma anche le bolle caricate in magazzino: senza lettura il TC22 la vedrebbe sbagliata.

create policy magazzino_legge on public.bolle for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');
create policy magazzino_legge on public.bolle_righe for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');

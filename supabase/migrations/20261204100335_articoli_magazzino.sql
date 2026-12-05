-- Fase 1, sessione articoli del magazzino.
--
-- 1. Articoli: tipo (materiale o lavorazione), marca, fornitore abituale, ubicazione, scorta minima e data
--    dell'ultimo cambio di costo, aggiornata da sola quando il costo cambia.
-- 2. Ricarico con 4 decimali, così un prezzo di vendita scritto a mano si ritrova uguale al centesimo.
-- 3. Prezzo di vendita: fa fede il costo netto dell'articolo (a mano, da Excel e dalla fase 3 dalle bolle),
--    non più la media tra i fornitori. La vista v_articoli si ricrea con i campi nuovi.
-- 4. Fornitori: si disattivano invece di eliminarli; nome unico senza distinguere maiuscole e minuscole.
-- 5. Attrezzature: singole o gruppi (un codice per più attrezzi, con l'elenco di cosa contiene), ubicazione,
--    codice assegnato in automatico (ATT0001) se non lo si scrive.
-- 6. Un codice indica una sola cosa tra articoli e attrezzature: il terminale deve sapere cosa ha letto.
-- 7. Il terminale di magazzino legge le impostazioni, che servono a calcolare il prezzo di vendita.

-- 1. e 2. Articoli ------------------------------------------------------------------------------------

drop view public.v_articoli;

alter table public.articoli alter column ricarico_percentuale type numeric(9,4);
alter table public.impostazioni alter column ricarico_predefinito type numeric(9,4);

alter table public.articoli
  add column tipo text not null default 'materiale' check (tipo in ('materiale', 'lavorazione')),
  add column marca text,
  add column fornitore_id uuid references public.fornitori(id),
  add column ubicazione text,
  add column scorta_minima numeric(12,3) check (scorta_minima >= 0),
  add column costo_aggiornato_il date;
create index articoli_fornitore_idx on public.articoli (fornitore_id);
create unique index articoli_codice_maiuscole on public.articoli (lower(codice));

comment on column public.articoli.codice is
  'Codice dell''etichetta interna, letto dal codice a barre del TC22. Unico anche rispetto alle attrezzature.';
comment on column public.articoli.tipo is
  'materiale: entra in giacenza. lavorazione: si fattura ma non ha giacenza (per esempio un carotaggio).';
comment on column public.articoli.costo_acquisto is
  'Costo netto d''acquisto, IVA esclusa: l''ultimo pagato. Si aggiorna a mano, da Excel e dalla fase 3 dalle bolle.';
comment on column public.articoli.ricarico_percentuale is
  'Ricarico proprio dell''articolo in percentuale, 4 decimali. Vuoto = ricarico predefinito delle impostazioni.';
comment on column public.articoli.fornitore_id is 'Fornitore abituale, da cui arriva di solito il costo.';
comment on column public.articoli.ubicazione is 'Dove sta in magazzino: scaffale, gabbia, ripiano.';
comment on column public.articoli.scorta_minima is 'Sotto questa giacenza l''app segnala l''articolo da riordinare.';
comment on column public.articoli.costo_aggiornato_il is
  'Data dell''ultimo cambio di costo. La aggiorna il trigger articoli_data_costo, salvo quando la si scrive (import da Levante).';

create function private.articoli_data_costo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.costo_acquisto is not null and new.costo_aggiornato_il is null then
      new.costo_aggiornato_il := (now() at time zone 'Europe/Rome')::date;
    end if;
  elsif new.costo_acquisto is distinct from old.costo_acquisto
        and new.costo_aggiornato_il is not distinct from old.costo_aggiornato_il then
    new.costo_aggiornato_il := (now() at time zone 'Europe/Rome')::date;
  end if;
  return new;
end;
$$;
revoke all on function private.articoli_data_costo() from public, anon, authenticated;

create trigger articoli_data_costo
  before insert or update on public.articoli
  for each row execute function private.articoli_data_costo();

-- 3. Vista degli articoli --------------------------------------------------------------------------------

create view public.v_articoli with (security_invoker = true) as
with giacenze as (
  select articolo_id, sum(quantita) as giacenza from (
    select articolo_id, quantita from public.movimenti_magazzino
    union all
    select r.articolo_id, r.quantita
    from public.bolle_righe r join public.bolle b on b.id = r.bolla_id
    where b.destinazione = 'magazzino' and r.articolo_id is not null
  ) m group by articolo_id
)
select a.id, a.codice, a.tipo, a.descrizione, a.marca, a.unita_misura,
       a.fornitore_id, f.denominazione as fornitore,
       a.ubicazione, a.scorta_minima, a.attivo, a.note,
       a.costo_acquisto, a.costo_aggiornato_il,
       a.ricarico_percentuale as ricarico_proprio,
       coalesce(a.ricarico_percentuale, i.ricarico_predefinito) as ricarico_percentuale,
       round(a.costo_acquisto * (1 + coalesce(a.ricarico_percentuale, i.ricarico_predefinito) / 100), 2) as prezzo_vendita,
       case when a.tipo = 'materiale' then coalesce(g.giacenza, 0) end as giacenza,
       a.creato_il, a.aggiornato_il
from public.articoli a
left join public.impostazioni i on true
left join public.fornitori f on f.id = a.fornitore_id
left join giacenze g on g.articolo_id = a.id;
comment on view public.v_articoli is
  'Articoli con fornitore, ricarico valido (proprio o predefinito), prezzo di vendita calcolato dal costo netto e giacenza (solo materiali).';

grant select on public.v_articoli to authenticated, service_role;

-- 4. Fornitori ------------------------------------------------------------------------------------------

alter table public.fornitori add column attivo boolean not null default true;
create unique index fornitori_denominazione_unica on public.fornitori (lower(denominazione));
comment on column public.fornitori.attivo is 'I fornitori non si eliminano: bolle e articoli li richiamano.';

-- 5. Attrezzature ---------------------------------------------------------------------------------------

alter table public.attrezzature
  add column tipo text not null default 'singola' check (tipo in ('singola', 'gruppo')),
  add column ubicazione text;
create unique index attrezzature_codice_maiuscole on public.attrezzature (lower(codice));
comment on column public.attrezzature.tipo is
  'singola: un attrezzo. gruppo: più attrezzi che escono insieme con un solo codice; cosa contiene è in attrezzature_contenuto.';
comment on column public.attrezzature.codice is
  'Codice dell''etichetta. Se manca lo assegna il trigger (ATT0001, ATT0002...). Unico anche rispetto agli articoli.';

create sequence private.codici_attrezzature;
revoke all on sequence private.codici_attrezzature from public, anon, authenticated;

create function private.assegna_codice_attrezzatura()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.codice := nullif(btrim(new.codice), '');
  while new.codice is null loop
    new.codice := 'ATT' || lpad(nextval('private.codici_attrezzature')::text, 4, '0');
    if exists (select 1 from public.attrezzature where lower(codice) = lower(new.codice) and id <> new.id)
       or exists (select 1 from public.articoli where lower(codice) = lower(new.codice)) then
      new.codice := null;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.assegna_codice_attrezzatura() from public, anon, authenticated;

create trigger attrezzature_codice_automatico
  before insert or update of codice on public.attrezzature
  for each row execute function private.assegna_codice_attrezzatura();

alter table public.attrezzature alter column codice set not null;

create table public.attrezzature_contenuto (
  id               uuid primary key default gen_random_uuid(),
  attrezzatura_id  uuid not null references public.attrezzature(id) on delete cascade,
  descrizione      text not null,
  quantita         numeric(12,3) not null default 1 check (quantita > 0),
  ordine           integer not null default 0,
  creato_il        timestamptz not null default now()
);
comment on table public.attrezzature_contenuto is
  'Cosa contiene un gruppo di attrezzi: serve a controllare che al rientro torni tutto.';
create index attrezzature_contenuto_attrezzatura_idx on public.attrezzature_contenuto (attrezzatura_id);

alter table public.attrezzature_contenuto enable row level security;
create policy ufficio_tutto on public.attrezzature_contenuto for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
create policy magazzino_legge on public.attrezzature_contenuto for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');
grant select, insert, update, delete on public.attrezzature_contenuto to authenticated;
grant all on public.attrezzature_contenuto to service_role;

-- 6. Un codice, una sola cosa -----------------------------------------------------------------------------

create function private.codice_magazzino_unico()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.codice := btrim(new.codice);
  if tg_table_name = 'articoli' then
    if exists (select 1 from public.attrezzature where lower(codice) = lower(new.codice)) then
      raise exception using errcode = '23505',
        message = format('Il codice %s è già di un''attrezzatura', new.codice);
    end if;
  elsif exists (select 1 from public.articoli where lower(codice) = lower(new.codice)) then
    raise exception using errcode = '23505',
      message = format('Il codice %s è già di un articolo', new.codice);
  end if;
  return new;
end;
$$;
revoke all on function private.codice_magazzino_unico() from public, anon, authenticated;

create trigger articoli_codice_unico
  before insert or update of codice on public.articoli
  for each row execute function private.codice_magazzino_unico();
create trigger attrezzature_codice_unico
  before insert or update of codice on public.attrezzature
  for each row execute function private.codice_magazzino_unico();

-- 7. Il terminale legge le impostazioni ------------------------------------------------------------------

create policy magazzino_legge on public.impostazioni for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');

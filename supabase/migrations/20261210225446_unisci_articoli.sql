-- Unire due articoli doppi (fase 3, blocco 4, parte 1). Decisione del 4 dicembre 2026: un doppione si unisce all'articolo
-- giusto e movimenti, bolle e codici passano sull'articolo che resta. Scelte di Claude del 10 dicembre, da confermare con
-- la prova di Manu:
-- - passano anche le righe dei rapportini, gli extra e le righe già abbinate di Da abbinare: dopo l'unione il doppione
--   non è più citato da niente e si elimina;
-- - il codice del doppione resta valido: le sue etichette, già attaccate agli scaffali, il terminale le legge come
--   l'articolo che resta (tabella articoli_codici_uniti), e nessun articolo o attrezzatura nuova può prendere quel codice;
-- - non si uniscono un materiale e una lavorazione, né due articoli con unità di misura diverse (le quantità non si
--   potrebbero sommare);
-- - restano codice, descrizione, unità e ricarico dell'articolo da tenere; il costo è il più recente dei due; marca,
--   fornitore abituale, ubicazione, scorta minima e codice esterno si prendono dal doppione se mancano; le note si
--   uniscono con una riga che ricorda l'unione.

-- 1. Codici degli articoli uniti ------------------------------------------------------------------------------

create table public.articoli_codici_uniti (
  id            uuid primary key default gen_random_uuid(),
  articolo_id   uuid not null references public.articoli(id) on delete cascade,
  codice        text not null check (btrim(codice) <> ''),
  descrizione   text not null,
  unito_il      timestamptz not null default now(),
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);
comment on table public.articoli_codici_uniti is
  'Codici di articoli uniti a un altro con unisci_articoli: le loro etichette valgono ancora e portano all''articolo che è '
  'rimasto. Un codice qui non si può dare a un articolo o a un''attrezzatura diversi.';
comment on column public.articoli_codici_uniti.descrizione is 'La descrizione che aveva l''articolo unito, per ricordare cos''era.';

create unique index articoli_codici_uniti_codice on public.articoli_codici_uniti (lower(codice));
create index articoli_codici_uniti_articolo_idx on public.articoli_codici_uniti (articolo_id);

alter table public.articoli_codici_uniti enable row level security;
create policy ufficio_tutto on public.articoli_codici_uniti for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
-- Il terminale legge le etichette vecchie.
create policy magazzino_legge on public.articoli_codici_uniti for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');
grant select, insert, update, delete on public.articoli_codici_uniti to authenticated;
grant all on public.articoli_codici_uniti to service_role;

create trigger articoli_codici_uniti_aggiornato_il
  before update on public.articoli_codici_uniti
  for each row execute function private.imposta_aggiornato_il();

-- 2. Un codice indica una cosa sola, anche quello di un articolo unito ----------------------------------------
-- Prima: un codice di articolo non poteva essere di un'attrezzatura e viceversa. Ora vale anche per i codici uniti.
-- Se un articolo riprende come codice principale il codice di un doppione unito a lui, quel codice esce dai codici uniti.

create or replace function private.codice_magazzino_unico()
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
    delete from public.articoli_codici_uniti where lower(codice) = lower(new.codice) and articolo_id = new.id;
    if exists (select 1 from public.articoli_codici_uniti where lower(codice) = lower(new.codice)) then
      raise exception using errcode = '23505',
        message = format('Il codice %s era di un articolo unito a un altro: le sue etichette valgono ancora', new.codice);
    end if;
  elsif tg_table_name = 'attrezzature' then
    if exists (select 1 from public.articoli where lower(codice) = lower(new.codice)) then
      raise exception using errcode = '23505',
        message = format('Il codice %s è già di un articolo', new.codice);
    end if;
    if exists (select 1 from public.articoli_codici_uniti where lower(codice) = lower(new.codice)) then
      raise exception using errcode = '23505',
        message = format('Il codice %s era di un articolo unito a un altro: le sue etichette valgono ancora', new.codice);
    end if;
  else
    if exists (select 1 from public.articoli where lower(codice) = lower(new.codice)) then
      raise exception using errcode = '23505',
        message = format('Il codice %s è già di un articolo', new.codice);
    end if;
    if exists (select 1 from public.attrezzature where lower(codice) = lower(new.codice)) then
      raise exception using errcode = '23505',
        message = format('Il codice %s è già di un''attrezzatura', new.codice);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.codice_magazzino_unico() from public, anon, authenticated;

create trigger articoli_codici_uniti_codice_unico
  before insert or update of codice on public.articoli_codici_uniti
  for each row execute function private.codice_magazzino_unico();

-- Il codice automatico degli articoli nuovi salta anche i codici uniti.
create or replace function private.assegna_codice_articolo()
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
       or exists (select 1 from public.attrezzature where lower(codice) = lower(new.codice))
       or exists (select 1 from public.articoli_codici_uniti where lower(codice) = lower(new.codice)) then
      new.codice := null;
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.assegna_codice_articolo() from public, anon, authenticated;

-- 3. Unione --------------------------------------------------------------------------------------------------
-- Gira con i permessi di chi la chiama (solo l'ufficio scrive). Tutto in una transazione: se qualcosa non va non cambia
-- niente. Restituisce quante righe sono passate e se il costo è stato preso dal doppione.

create function public.unisci_articoli(p_tieni uuid, p_togli uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.articoli;
  x public.articoli;
  v_costo boolean;
  v_codici integer;
  v_movimenti integer;
  v_bolle integer;
  v_rapportini integer;
  v_extra integer;
  v_righe integer;
  v_uniti integer;
begin
  if (select private.ruolo_corrente()) is distinct from 'ufficio' then
    raise exception 'Solo l''ufficio può unire gli articoli.';
  end if;
  if p_tieni is null or p_togli is null or p_tieni = p_togli then
    raise exception 'Scegli due articoli diversi.';
  end if;
  -- Blocca le due schede sempre nello stesso ordine, così due unioni insieme non si incastrano.
  perform 1 from public.articoli where id in (p_tieni, p_togli) order by id for update;
  select * into t from public.articoli where id = p_tieni;
  select * into x from public.articoli where id = p_togli;
  if t.id is null or x.id is null then
    raise exception 'Articolo non trovato: forse è già stato unito o eliminato. Ricarica la pagina.';
  end if;
  if t.tipo <> x.tipo then
    raise exception 'Un materiale e una lavorazione non si uniscono: % è %, % è %.',
      t.codice, case t.tipo when 'materiale' then 'un materiale' else 'una lavorazione' end,
      x.codice, case x.tipo when 'materiale' then 'un materiale' else 'una lavorazione' end;
  end if;
  if lower(btrim(t.unita_misura)) <> lower(btrim(x.unita_misura)) then
    raise exception 'Unità di misura diverse: % è in %, % è in %. Le quantità non si possono sommare: correggi prima l''unità di uno dei due, poi riprova.',
      t.codice, t.unita_misura, x.codice, x.unita_misura;
  end if;

  -- Per ogni fornitore un codice porta già a un solo articolo: i codici del doppione passano senza doppioni.
  update public.articoli_codici_fornitore set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_codici = row_count;
  update public.movimenti_magazzino set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_movimenti = row_count;
  update public.bolle_righe set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_bolle = row_count;
  update public.rapportini_materiali set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_rapportini = row_count;
  update public.voci_extra set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_extra = row_count;
  update public.righe_da_abbinare set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_righe = row_count;
  update public.articoli_codici_uniti set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_uniti = row_count;

  -- Vale il costo più recente: quello del doppione se quello da tenere non c'è o è più vecchio.
  v_costo := x.costo_acquisto is not null
             and (t.costo_acquisto is null
                  or coalesce(x.costo_aggiornato_il, '-infinity'::date) > coalesce(t.costo_aggiornato_il, '-infinity'::date));

  -- Prima si elimina il doppione (codice e codice esterno sono unici), poi il suo codice diventa un codice unito.
  delete from public.articoli where id = p_togli;
  insert into public.articoli_codici_uniti (articolo_id, codice, descrizione) values (p_tieni, x.codice, x.descrizione);

  update public.articoli
     set costo_acquisto = case when v_costo then x.costo_acquisto else t.costo_acquisto end,
         costo_aggiornato_il = case when v_costo then x.costo_aggiornato_il else t.costo_aggiornato_il end,
         ricarico_percentuale = coalesce(t.ricarico_percentuale, x.ricarico_percentuale),
         marca = coalesce(nullif(btrim(t.marca), ''), x.marca),
         fornitore_id = coalesce(t.fornitore_id, x.fornitore_id),
         ubicazione = coalesce(nullif(btrim(t.ubicazione), ''), x.ubicazione),
         scorta_minima = coalesce(t.scorta_minima, x.scorta_minima),
         codice_esterno = coalesce(t.codice_esterno, x.codice_esterno),
         note = concat_ws(E'\n', nullif(btrim(t.note), ''), nullif(btrim(x.note), ''),
                          format('Unito con %s (%s) il %s.', x.codice, x.descrizione,
                                 to_char(now() at time zone 'Europe/Rome', 'DD/MM/YYYY'))),
         attivo = t.attivo or x.attivo
   where id = p_tieni;

  return jsonb_build_object(
    'codice_unito', x.codice,
    'codici', v_codici,
    'movimenti', v_movimenti,
    'bolle', v_bolle,
    'rapportini', v_rapportini,
    'extra', v_extra,
    'righe', v_righe,
    'uniti', v_uniti,
    'costo_preso', v_costo
  );
end;
$$;

comment on function public.unisci_articoli(uuid, uuid) is
  'Unisce un articolo doppione (p_togli) in quello da tenere (p_tieni): tutto passa al secondo e il codice del doppione '
  'resta valido come codice unito.';

revoke all on function public.unisci_articoli(uuid, uuid) from public, anon;
grant execute on function public.unisci_articoli(uuid, uuid) to authenticated, service_role;

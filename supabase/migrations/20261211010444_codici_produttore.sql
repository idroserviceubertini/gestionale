-- Codici produttore (fase 3, blocco 4, parte 3). Decisione del 4 dicembre 2026: il codice produttore (marca + codice, per
-- esempio Gewiss GW44206) fa da ponte tra fornitori, perché è uguale da qualsiasi distributore. Per ogni articolo una o più
-- coppie marca + codice: servono a riconoscere l'articolo anche nella prima bolla o fattura di un fornitore nuovo.
-- Scelte di Claude dell'11 dicembre, da confermare con la prova di Manu:
-- - una coppia marca + codice porta a un solo articolo (spazi, maiuscole e punteggiatura della marca non contano);
-- - i fornitori che scrivono la sigla della marca all'inizio dei loro codici (EDIF: "GEW GW44206") hanno
--   codici_con_marca: ogni loro codice imparato diventa anche un codice produttore (sigla + resto), e i codici EDIF già
--   presenti si ricopiano qui;
-- - il riconoscimento (nell'app) è automatico solo se il codice del documento è un codice produttore noto e la marca
--   compare nella riga; altrimenti è una proposta in Da abbinare;
-- - unendo due articoli i codici produttore passano all'articolo che resta.

-- 1. Tabella ---------------------------------------------------------------------------------------------------

create table public.articoli_codici_produttore (
  id            uuid primary key default gen_random_uuid(),
  articolo_id   uuid not null references public.articoli(id) on delete cascade,
  marca         text not null check (btrim(marca) <> ''),
  codice        text not null check (btrim(codice) <> ''),
  chiave_marca  text generated always as (upper(regexp_replace(marca, '[^[:alnum:]]', '', 'g'))) stored,
  chiave        text generated always as (upper(regexp_replace(codice, '\s', '', 'g'))) stored,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  constraint articoli_codici_produttore_unico unique (chiave_marca, chiave)
);
comment on table public.articoli_codici_produttore is
  'Codici produttore degli articoli (marca + codice), uguali da qualsiasi fornitore: riconoscono l''articolo anche con un '
  'fornitore nuovo. Una coppia marca + codice porta a un solo articolo.';
comment on column public.articoli_codici_produttore.marca is 'La marca come la scrive chi la inserisce: nome intero (GEWISS) o sigla (GEW).';
comment on column public.articoli_codici_produttore.chiave_marca is 'La marca solo con lettere e cifre, in maiuscolo.';
comment on column public.articoli_codici_produttore.chiave is 'Il codice senza spazi e in maiuscolo, come la chiave dei codici fornitore.';

create index articoli_codici_produttore_articolo_idx on public.articoli_codici_produttore (articolo_id);
create index articoli_codici_produttore_chiave_idx on public.articoli_codici_produttore (chiave);

alter table public.articoli_codici_produttore enable row level security;
create policy ufficio_tutto on public.articoli_codici_produttore for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
create policy magazzino_legge on public.articoli_codici_produttore for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');
grant select, insert, update, delete on public.articoli_codici_produttore to authenticated;
grant all on public.articoli_codici_produttore to service_role;

create trigger articoli_codici_produttore_aggiornato_il
  before update on public.articoli_codici_produttore
  for each row execute function private.imposta_aggiornato_il();

-- 2. Fornitori che scrivono la marca nel codice -------------------------------------------------------------------

alter table public.fornitori add column codici_con_marca boolean not null default false;
comment on column public.fornitori.codici_con_marca is
  'I codici di questo fornitore cominciano con la sigla della marca (EDIF: "GEW GW44206"): ognuno diventa anche un codice '
  'produttore.';

update public.fornitori set codici_con_marca = true where upper(btrim(denominazione)) = 'EDIF';

-- Un codice fornitore nuovo (o cambiato) di questi fornitori diventa anche codice produttore: sigla e resto del codice.
create function private.codice_produttore_da_fornitore()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  m text[];
begin
  if not exists (select 1 from public.fornitori where id = new.fornitore_id and codici_con_marca) then
    return null;
  end if;
  m := regexp_match(btrim(new.codice), '^([[:alnum:]]{2,6})\s+(\S.*)$');
  if m is not null and length(regexp_replace(m[2], '\s', '', 'g')) >= 3 then
    insert into public.articoli_codici_produttore (articolo_id, marca, codice)
    values (new.articolo_id, upper(m[1]), btrim(m[2]))
    on conflict on constraint articoli_codici_produttore_unico do nothing;
  end if;
  return null;
end;
$$;

create trigger articoli_codici_fornitore_produttore
  after insert or update of codice on public.articoli_codici_fornitore
  for each row execute function private.codice_produttore_da_fornitore();

-- I codici EDIF già imparati.
insert into public.articoli_codici_produttore (articolo_id, marca, codice)
select c.articolo_id, upper(m[1]), btrim(m[2])
from public.articoli_codici_fornitore c
join public.fornitori f on f.id = c.fornitore_id and f.codici_con_marca
cross join lateral regexp_match(btrim(c.codice), '^([[:alnum:]]{2,6})\s+(\S.*)$') as m
where m is not null and length(regexp_replace(m[2], '\s', '', 'g')) >= 3
on conflict on constraint articoli_codici_produttore_unico do nothing;

-- 3. Unione degli articoli: passano anche i codici produttore ----------------------------------------------------
-- Uguale a prima, più i codici produttore (e il loro numero nel risultato).

create or replace function public.unisci_articoli(p_tieni uuid, p_togli uuid)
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
  v_produttore integer;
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
  -- Marca e codice produttore sono unici in tutta la tabella: passano senza doppioni.
  update public.articoli_codici_produttore set articolo_id = p_tieni where articolo_id = p_togli;
  get diagnostics v_produttore = row_count;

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
    'produttore', v_produttore,
    'costo_preso', v_costo
  );
end;
$$;

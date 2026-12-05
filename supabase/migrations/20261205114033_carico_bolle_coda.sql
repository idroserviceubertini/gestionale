-- Carico di bolle e fatture: coda da abbinare, righe di bolla senza costo, registrazione in un colpo solo.
-- Decisioni del 5 dicembre 2026: la bolla è l'unica fonte delle quantità, la fattura l'unica fonte dei costi; l'import
-- non crea mai articoli da solo, le righe non riconosciute vanno nella coda e chi le abbina sceglie "è questo articolo"
-- o "crea nuovo". La scelta si salva nei codici fornitore, così la volta dopo l'abbinamento è automatico.

-- 1. Righe di bolla senza costo ----------------------------------------------------------------------------
-- Le bolle di solito non riportano i prezzi: il costo arriva dalla fattura e va sull'articolo.

alter table public.bolle_righe alter column costo_unitario drop not null;
comment on column public.bolle_righe.costo_unitario is
  'Costo netto unitario scritto sulla bolla, se c''è. Solo informativo: il costo dell''articolo lo aggiorna la fattura.';
comment on column public.bolle_righe.articolo_id is
  'Vuoto finché la riga è nella coda da abbinare (righe_da_abbinare): in quel tempo non entra in giacenza né sul lavoro.';

-- 2. Coda da abbinare -------------------------------------------------------------------------------------

create table public.righe_da_abbinare (
  id               uuid primary key default gen_random_uuid(),
  origine          text not null check (origine in ('bolla', 'fattura')),
  fornitore_id     uuid not null references public.fornitori(id),
  documento        text not null check (btrim(documento) <> ''),
  data_documento   date not null,
  bolla_riga_id    uuid unique references public.bolle_righe(id) on delete cascade,
  codice_fornitore text check (btrim(codice_fornitore) <> ''),
  chiave           text generated always as (upper(regexp_replace(codice_fornitore, '\s', '', 'g'))) stored,
  descrizione      text not null,
  unita_misura     text,
  quantita         numeric(12,3),
  costo_unitario   numeric(12,4) check (costo_unitario >= 0),
  stato            text not null default 'da_abbinare' check (stato in ('da_abbinare', 'abbinata', 'scartata')),
  articolo_id      uuid references public.articoli(id),
  abbinata_il      timestamptz,
  creato_il        timestamptz not null default now(),
  aggiornato_il    timestamptz not null default now(),
  check ((origine = 'bolla') = (bolla_riga_id is not null)),
  check (stato <> 'abbinata' or articolo_id is not null)
);
comment on table public.righe_da_abbinare is
  'Righe di bolle e fatture che l''import non ha riconosciuto. Si abbinano a un articolo (o a uno nuovo) con abbina_riga e '
  'crea_articolo_da_riga; le righe di bolla agganciano la loro riga in bolle_righe, quelle di fattura portano il costo.';
comment on column public.righe_da_abbinare.chiave is 'Il codice fornitore senza spazi e in maiuscolo, come in articoli_codici_fornitore.';
comment on column public.righe_da_abbinare.documento is 'Per esempio "bolla 1234 del 31/10/2026" o il numero della fattura.';

create index righe_da_abbinare_fornitore_idx on public.righe_da_abbinare (fornitore_id, chiave);
create index righe_da_abbinare_articolo_idx on public.righe_da_abbinare (articolo_id);
create index righe_da_abbinare_aperte_idx on public.righe_da_abbinare (creato_il) where stato = 'da_abbinare';

alter table public.righe_da_abbinare enable row level security;
-- Solo l'ufficio: il terminale di magazzino non abbina righe.
create policy ufficio_tutto on public.righe_da_abbinare for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
grant select, insert, update, delete on public.righe_da_abbinare to authenticated;
grant all on public.righe_da_abbinare to service_role;

create trigger righe_da_abbinare_aggiornato_il
  before update on public.righe_da_abbinare
  for each row execute function private.imposta_aggiornato_il();

-- 3. Registrazione di un file Carichi in un colpo solo -------------------------------------------------------
-- Riceve quello che l'anteprima dell'app ha preparato. Se qualcosa non va (per esempio una bolla già caricata) non
-- resta scritto niente. Gira con i permessi di chi la chiama: solo l'ufficio può scrivere.
--
-- dati = {
--   "codici": [{ "articolo_id", "fornitore_id", "codice" }],
--   "bolle":  [{ "fornitore_id", "numero", "data", "lavoro_id" | null, "note",
--                "righe": [{ "articolo_id" | null, "codice_fornitore", "descrizione", "unita_misura", "quantita", "costo" | null }] }],
--   "costi":  [{ "articolo_id", "costo", "data" }],
--   "coda":   [{ "fornitore_id", "documento", "data", "codice_fornitore", "descrizione", "unita_misura", "quantita", "costo" }]
-- }

create function public.registra_carichi(dati jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  b jsonb;
  r jsonb;
  v_bolla uuid;
  v_riga uuid;
  v_lavoro uuid;
  v_articolo uuid;
  v_documento text;
  n integer;
  n_bolle integer := 0;
  n_righe integer := 0;
  n_coda integer := 0;
  n_costi integer := 0;
  n_codici integer := 0;
begin
  for r in select * from jsonb_array_elements(coalesce(dati -> 'codici', '[]'::jsonb)) loop
    insert into public.articoli_codici_fornitore (articolo_id, fornitore_id, codice)
    values ((r ->> 'articolo_id')::uuid, (r ->> 'fornitore_id')::uuid, btrim(r ->> 'codice'))
    on conflict on constraint articoli_codici_fornitore_unico do nothing;
    get diagnostics n = row_count;
    n_codici := n_codici + n;
  end loop;

  for b in select * from jsonb_array_elements(coalesce(dati -> 'bolle', '[]'::jsonb)) loop
    v_lavoro := (b ->> 'lavoro_id')::uuid;
    insert into public.bolle (fornitore_id, numero, data, destinazione, lavoro_id, note)
    values ((b ->> 'fornitore_id')::uuid, b ->> 'numero', (b ->> 'data')::date,
            case when v_lavoro is null then 'magazzino' else 'lavoro' end, v_lavoro, nullif(btrim(b ->> 'note'), ''))
    returning id into v_bolla;
    n_bolle := n_bolle + 1;
    v_documento := 'bolla ' || (b ->> 'numero') || ' del ' || to_char((b ->> 'data')::date, 'DD/MM/YYYY');

    for r in select * from jsonb_array_elements(coalesce(b -> 'righe', '[]'::jsonb)) loop
      v_articolo := (r ->> 'articolo_id')::uuid;
      insert into public.bolle_righe (bolla_id, articolo_id, descrizione, quantita, costo_unitario, prezzo_vendita_unitario)
      values (v_bolla, v_articolo, r ->> 'descrizione', (r ->> 'quantita')::numeric, (r ->> 'costo')::numeric,
              case when v_lavoro is not null and v_articolo is not null
                   then (select va.prezzo_vendita from public.v_articoli va where va.id = v_articolo) end)
      returning id into v_riga;
      n_righe := n_righe + 1;
      if v_articolo is null then
        insert into public.righe_da_abbinare (origine, fornitore_id, documento, data_documento, bolla_riga_id,
                                              codice_fornitore, descrizione, unita_misura, quantita, costo_unitario)
        values ('bolla', (b ->> 'fornitore_id')::uuid, v_documento, (b ->> 'data')::date, v_riga,
                nullif(btrim(r ->> 'codice_fornitore'), ''), r ->> 'descrizione', nullif(btrim(r ->> 'unita_misura'), ''),
                (r ->> 'quantita')::numeric, (r ->> 'costo')::numeric);
        n_coda := n_coda + 1;
      end if;
    end loop;
  end loop;

  -- Il costo cambia solo se il documento non è più vecchio dell'ultimo costo registrato.
  for r in select * from jsonb_array_elements(coalesce(dati -> 'costi', '[]'::jsonb)) loop
    update public.articoli
       set costo_acquisto = (r ->> 'costo')::numeric, costo_aggiornato_il = (r ->> 'data')::date
     where id = (r ->> 'articolo_id')::uuid
       and (costo_aggiornato_il is null or costo_aggiornato_il <= (r ->> 'data')::date);
    get diagnostics n = row_count;
    n_costi := n_costi + n;
  end loop;

  -- Righe di fattura non riconosciute: la stessa riga dello stesso documento non entra due volte.
  for r in select * from jsonb_array_elements(coalesce(dati -> 'coda', '[]'::jsonb)) loop
    insert into public.righe_da_abbinare (origine, fornitore_id, documento, data_documento, codice_fornitore,
                                          descrizione, unita_misura, quantita, costo_unitario)
    select 'fattura', (r ->> 'fornitore_id')::uuid, r ->> 'documento', (r ->> 'data')::date,
           nullif(btrim(r ->> 'codice_fornitore'), ''), r ->> 'descrizione', nullif(btrim(r ->> 'unita_misura'), ''),
           (r ->> 'quantita')::numeric, (r ->> 'costo')::numeric
    where not exists (
      select 1 from public.righe_da_abbinare x
      where x.origine = 'fattura' and x.fornitore_id = (r ->> 'fornitore_id')::uuid and x.documento = r ->> 'documento'
        and x.chiave is not distinct from upper(regexp_replace(nullif(btrim(r ->> 'codice_fornitore'), ''), '\s', '', 'g'))
        and x.descrizione = r ->> 'descrizione'
    );
    get diagnostics n = row_count;
    n_coda := n_coda + n;
  end loop;

  return jsonb_build_object('bolle', n_bolle, 'righe', n_righe, 'coda', n_coda, 'costi', n_costi, 'codici', n_codici);
end;
$$;
revoke all on function public.registra_carichi(jsonb) from public, anon;
grant execute on function public.registra_carichi(jsonb) to authenticated, service_role;

-- 4. Abbinamento ------------------------------------------------------------------------------------------
-- Abbina la riga e tutte quelle uguali ancora in coda (stesso fornitore e stesso codice, o senza codice e con la stessa
-- descrizione), impara il codice fornitore, aggiorna il costo con le righe di fattura (la più recente e, nello stesso
-- documento, il prezzo più alto) e aggancia le righe di bolla, che così entrano in giacenza o sul lavoro.
-- Restituisce quante righe ha abbinato.

create function public.abbina_riga(p_riga uuid, p_articolo uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.righe_da_abbinare;
  v_tipo text;
  v_ids uuid[];
  c record;
begin
  select * into v from public.righe_da_abbinare where id = p_riga for update;
  if not found then
    raise exception 'Riga da abbinare non trovata.';
  end if;
  if v.stato <> 'da_abbinare' then
    raise exception 'La riga non è più da abbinare: è già %.', case v.stato when 'abbinata' then 'abbinata' else 'scartata' end;
  end if;
  select tipo into v_tipo from public.articoli where id = p_articolo;
  if v_tipo is null then
    raise exception 'Articolo non trovato.';
  end if;
  if v_tipo <> 'materiale' then
    raise exception 'Le lavorazioni non arrivano con bolle e fatture: scegli un materiale.';
  end if;

  v_ids := array(
    select x.id from public.righe_da_abbinare x
    where x.stato = 'da_abbinare' and x.fornitore_id = v.fornitore_id
      and (x.id = v.id
           or (v.chiave is not null and x.chiave = v.chiave)
           or (v.chiave is null and x.chiave is null and lower(btrim(x.descrizione)) = lower(btrim(v.descrizione))))
    for update of x
  );

  update public.righe_da_abbinare
     set stato = 'abbinata', articolo_id = p_articolo, abbinata_il = now()
   where id = any(v_ids);

  if v.codice_fornitore is not null then
    insert into public.articoli_codici_fornitore (articolo_id, fornitore_id, codice)
    values (p_articolo, v.fornitore_id, btrim(v.codice_fornitore))
    on conflict on constraint articoli_codici_fornitore_unico do nothing;
  end if;

  select x.data_documento, max(x.costo_unitario) as costo into c
  from public.righe_da_abbinare x
  where x.id = any(v_ids) and x.origine = 'fattura' and x.costo_unitario > 0
  group by x.data_documento, x.documento
  order by x.data_documento desc, costo desc
  limit 1;
  if found then
    update public.articoli
       set costo_acquisto = c.costo, costo_aggiornato_il = c.data_documento
     where id = p_articolo and (costo_aggiornato_il is null or costo_aggiornato_il <= c.data_documento);
  end if;

  update public.bolle_righe br
     set articolo_id = p_articolo,
         prezzo_vendita_unitario = case when b.destinazione = 'lavoro'
                                        then (select va.prezzo_vendita from public.v_articoli va where va.id = p_articolo) end
    from public.bolle b
   where b.id = br.bolla_id
     and br.id in (select x.bolla_riga_id from public.righe_da_abbinare x where x.id = any(v_ids) and x.bolla_riga_id is not null);

  return cardinality(v_ids);
end;
$$;
revoke all on function public.abbina_riga(uuid, uuid) from public, anon;
grant execute on function public.abbina_riga(uuid, uuid) to authenticated, service_role;

-- Crea l'articolo (codice automatico, fornitore della riga) e lo abbina. Restituisce id, codice e righe abbinate.
create function public.crea_articolo_da_riga(p_riga uuid, p_descrizione text, p_unita_misura text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.righe_da_abbinare;
  v_id uuid;
  v_codice text;
  n integer;
begin
  select * into v from public.righe_da_abbinare where id = p_riga;
  if not found then
    raise exception 'Riga da abbinare non trovata.';
  end if;
  if v.stato <> 'da_abbinare' then
    raise exception 'La riga non è più da abbinare.';
  end if;
  if nullif(btrim(p_descrizione), '') is null then
    raise exception 'Scrivi la descrizione dell''articolo.';
  end if;
  insert into public.articoli (codice, descrizione, tipo, unita_misura, fornitore_id, note)
  values ('', btrim(p_descrizione), 'materiale', coalesce(nullif(btrim(p_unita_misura), ''), 'pz'), v.fornitore_id,
          'Creato dalla coda da abbinare: ' || v.documento || '.')
  returning id, codice into v_id, v_codice;
  n := public.abbina_riga(p_riga, v_id);
  return jsonb_build_object('id', v_id, 'codice', v_codice, 'righe', n);
end;
$$;
revoke all on function public.crea_articolo_da_riga(uuid, text, text) from public, anon;
grant execute on function public.crea_articolo_da_riga(uuid, text, text) to authenticated, service_role;

-- Unità del fornitore e fattore di conversione sul codice del fornitore (fase 3, blocco 4, parte 2), come previsto dalla
-- decisione del 9 dicembre 2026 sulle unità di bolle e fatture: un fornitore può vendere a confezioni quello che in magazzino si conta a pezzi
-- (per esempio EDIF "KIT 10 DADI" in sf, 1 sf = 10 pz). Sul codice del fornitore si scrivono l'unità del fornitore e
-- quante unità dell'articolo ci sono in una: caricando bolle e fatture l'app converte quantità e costi. Il codice ricorda
-- anche la descrizione del fornitore, l'ultimo acquisto e l'ultimo costo pagato a quel fornitore.
-- Solo aggiunte: abbina_riga, crea_articolo_da_riga e registra_carichi tengono gli stessi argomenti e il codice online
-- continua a funzionare (registra_carichi ignora l'elenco nuovo "acquisti" se non arriva).

-- 1. Colonne del codice fornitore ------------------------------------------------------------------------

alter table public.articoli_codici_fornitore
  add column unita_misura    text check (unita_misura is null or btrim(unita_misura) <> ''),
  add column fattore         numeric(12,4) check (fattore > 0),
  add column descrizione     text,
  add column ultimo_acquisto date,
  add column ultimo_costo    numeric(12,4) check (ultimo_costo >= 0),
  add column ultimo_costo_il date,
  add constraint articoli_codici_fornitore_confezione check ((unita_misura is null) = (fattore is null));

comment on column public.articoli_codici_fornitore.unita_misura is
  'Unità in cui il fornitore vende con questo codice, se è diversa da quella dell''articolo (per esempio sf o conf). Va con fattore.';
comment on column public.articoli_codici_fornitore.fattore is
  'Quante unità dell''articolo ci sono in un''unità del fornitore: 1 sf = 10 pz ha fattore 10. Caricando, la quantità si '
  'moltiplica e il costo si divide per il fattore.';
comment on column public.articoli_codici_fornitore.descrizione is 'Come il fornitore chiama l''articolo, dall''ultimo documento caricato.';
comment on column public.articoli_codici_fornitore.ultimo_acquisto is 'Data dell''ultima bolla o fattura caricata con questo codice.';
comment on column public.articoli_codici_fornitore.ultimo_costo is
  'Ultimo costo netto pagato a questo fornitore, per unità dell''articolo (già diviso per il fattore).';
comment on column public.articoli_codici_fornitore.ultimo_costo_il is 'Data del documento da cui viene ultimo_costo.';

-- 2. Abbinamento con il fattore -------------------------------------------------------------------------------
-- Come abbina_riga, più: con p_fattore la riga è in un'unità diversa da quella dell'articolo. Le righe del gruppo nella
-- stessa unità della riga scelta si convertono (righe di bolla: quantità per il fattore; righe di fattura: costo diviso per
-- il fattore) e il codice del fornitore ricorda unità e fattore. Il codice impara anche descrizione e ultimo acquisto.

create function public.abbina_riga_con_fattore(p_riga uuid, p_articolo uuid, p_fattore numeric)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.righe_da_abbinare;
  v_tipo text;
  v_ids uuid[];
  v_ultimo date;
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
  if p_fattore is not null and p_fattore <= 0 then
    raise exception 'Il fattore di conversione deve essere più di zero, per esempio 10 se una confezione ha 10 pezzi.';
  end if;
  if p_fattore is not null and nullif(btrim(v.unita_misura), '') is null then
    raise exception 'La riga non dice in che unità vende il fornitore: abbinala senza fattore e correggi la quantità a mano.';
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

  -- Costo: documento più recente e, nello stesso documento, il prezzo più alto, per unità dell'articolo.
  select x.data_documento,
         max(round(x.costo_unitario / case when p_fattore is not null and x.unita_misura is not distinct from v.unita_misura
                                           then p_fattore else 1 end, 4)) as costo
    into c
  from public.righe_da_abbinare x
  where x.id = any(v_ids) and x.origine = 'fattura' and x.costo_unitario > 0
  group by x.data_documento, x.documento
  order by x.data_documento desc, costo desc
  limit 1;

  select max(x.data_documento) into v_ultimo from public.righe_da_abbinare x where x.id = any(v_ids);

  if v.codice_fornitore is not null then
    insert into public.articoli_codici_fornitore (articolo_id, fornitore_id, codice, unita_misura, fattore, descrizione,
                                                  ultimo_acquisto, ultimo_costo, ultimo_costo_il)
    values (p_articolo, v.fornitore_id, btrim(v.codice_fornitore),
            case when p_fattore is not null then btrim(v.unita_misura) end, p_fattore, v.descrizione,
            v_ultimo, c.costo, c.data_documento)
    on conflict on constraint articoli_codici_fornitore_unico do update
      set unita_misura = coalesce(excluded.unita_misura, public.articoli_codici_fornitore.unita_misura),
          fattore = coalesce(excluded.fattore, public.articoli_codici_fornitore.fattore),
          descrizione = coalesce(public.articoli_codici_fornitore.descrizione, excluded.descrizione),
          ultimo_acquisto = greatest(public.articoli_codici_fornitore.ultimo_acquisto, excluded.ultimo_acquisto),
          ultimo_costo = case when excluded.ultimo_costo_il is not null
                                   and (public.articoli_codici_fornitore.ultimo_costo_il is null
                                        or public.articoli_codici_fornitore.ultimo_costo_il <= excluded.ultimo_costo_il)
                              then excluded.ultimo_costo else public.articoli_codici_fornitore.ultimo_costo end,
          ultimo_costo_il = case when excluded.ultimo_costo_il is not null
                                      and (public.articoli_codici_fornitore.ultimo_costo_il is null
                                           or public.articoli_codici_fornitore.ultimo_costo_il <= excluded.ultimo_costo_il)
                                 then excluded.ultimo_costo_il else public.articoli_codici_fornitore.ultimo_costo_il end
      where public.articoli_codici_fornitore.articolo_id = excluded.articolo_id;
  end if;

  if c.data_documento is not null then
    update public.articoli
       set costo_acquisto = c.costo, costo_aggiornato_il = c.data_documento
     where id = p_articolo and (costo_aggiornato_il is null or costo_aggiornato_il <= c.data_documento);
  end if;

  -- Le righe di bolla entrano in giacenza nell'unità dell'articolo.
  update public.bolle_righe br
     set articolo_id = p_articolo,
         quantita = case when p_fattore is not null and x.unita_misura is not distinct from v.unita_misura
                         then round(br.quantita * p_fattore, 3) else br.quantita end,
         costo_unitario = case when p_fattore is not null and x.unita_misura is not distinct from v.unita_misura
                               then round(br.costo_unitario / p_fattore, 4) else br.costo_unitario end,
         prezzo_vendita_unitario = case when b.destinazione = 'lavoro'
                                        then (select va.prezzo_vendita from public.v_articoli va where va.id = p_articolo) end
    from public.bolle b, public.righe_da_abbinare x
   where b.id = br.bolla_id
     and x.bolla_riga_id = br.id
     and x.id = any(v_ids);

  return cardinality(v_ids);
end;
$$;
comment on function public.abbina_riga_con_fattore(uuid, uuid, numeric) is
  'Abbina la riga e quelle uguali in coda; con p_fattore converte le righe nell''unità del fornitore e lo ricorda sul codice.';
revoke all on function public.abbina_riga_con_fattore(uuid, uuid, numeric) from public, anon;
grant execute on function public.abbina_riga_con_fattore(uuid, uuid, numeric) to authenticated, service_role;

-- abbina_riga resta per l'app online e per crea_articoli_da_righe: è l'abbinamento senza fattore.
create or replace function public.abbina_riga(p_riga uuid, p_articolo uuid)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select public.abbina_riga_con_fattore(p_riga, p_articolo, null);
$$;

-- Articolo nuovo da una riga, nell'unità scelta: con p_fattore la riga è in un'unità del fornitore diversa.
create function public.crea_articolo_da_riga_con_fattore(p_riga uuid, p_descrizione text, p_unita_misura text, p_fattore numeric)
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
  n := public.abbina_riga_con_fattore(p_riga, v_id, p_fattore);
  return jsonb_build_object('id', v_id, 'codice', v_codice, 'righe', n);
end;
$$;
revoke all on function public.crea_articolo_da_riga_con_fattore(uuid, text, text, numeric) from public, anon;
grant execute on function public.crea_articolo_da_riga_con_fattore(uuid, text, text, numeric) to authenticated, service_role;

create or replace function public.crea_articolo_da_riga(p_riga uuid, p_descrizione text, p_unita_misura text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select public.crea_articolo_da_riga_con_fattore(p_riga, p_descrizione, p_unita_misura, null);
$$;

-- 3. Carico: gli acquisti aggiornano il codice del fornitore ---------------------------------------------------
-- Come prima, più l'elenco facoltativo "acquisti": per ogni codice del fornitore riconosciuto nel documento la descrizione
-- del fornitore, la data e, per le fatture, il costo per unità dell'articolo. Vale il documento più recente.
--   "acquisti": [{ "fornitore_id", "codice", "descrizione", "data", "costo" | null }]

create or replace function public.registra_carichi(dati jsonb)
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

  -- Acquisti con un codice del fornitore riconosciuto: descrizione, ultimo acquisto e ultimo costo del codice.
  for r in select * from jsonb_array_elements(coalesce(dati -> 'acquisti', '[]'::jsonb)) loop
    update public.articoli_codici_fornitore c
       set descrizione = case when c.ultimo_acquisto is null or c.ultimo_acquisto <= (r ->> 'data')::date
                              then coalesce(nullif(btrim(r ->> 'descrizione'), ''), c.descrizione) else c.descrizione end,
           ultimo_acquisto = greatest(c.ultimo_acquisto, (r ->> 'data')::date),
           ultimo_costo = case when (r ->> 'costo') is not null
                                    and (c.ultimo_costo_il is null or c.ultimo_costo_il <= (r ->> 'data')::date)
                               then (r ->> 'costo')::numeric else c.ultimo_costo end,
           ultimo_costo_il = case when (r ->> 'costo') is not null
                                       and (c.ultimo_costo_il is null or c.ultimo_costo_il <= (r ->> 'data')::date)
                                  then (r ->> 'data')::date else c.ultimo_costo_il end
     where c.fornitore_id = (r ->> 'fornitore_id')::uuid
       and c.chiave = upper(regexp_replace(r ->> 'codice', '\s', '', 'g'));
  end loop;

  return jsonb_build_object('bolle', n_bolle, 'righe', n_righe, 'coda', n_coda, 'costi', n_costi, 'codici', n_codici);
end;
$$;

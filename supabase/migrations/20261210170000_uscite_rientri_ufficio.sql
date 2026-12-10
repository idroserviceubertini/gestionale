-- Uscite e rientri in ufficio (fase 3, blocco 2, parte 1b): l'ufficio vede le operazioni del terminale, assegna a un
-- lavoro quelle con il nome del cantiere scritto dal tecnico, corregge le righe sbagliate o elimina un'operazione.
-- Solo una vista e tre funzioni: nessuna colonna nuova, compatibile con la versione online.

-- Un'operazione sono le righe confermate insieme dal terminale (stesso operazione_id); un movimento senza operazione_id
-- è un'operazione da solo. Il valore è il prezzo di vendita copiato all'uscita per la quantità: positivo per le uscite,
-- negativo per i rientri; le righe senza prezzo non contano e si contano a parte.
create view public.v_operazioni_magazzino with (security_invoker = true) as
with o as (
  select coalesce(mv.operazione_id, mv.id) as id,
         min(mv.avvenuto_il) as avvenuto_il,
         min(mv.tipo) as tipo,
         (array_agg(mv.personale_id order by mv.creato_il, mv.id))[1] as personale_id,
         (array_agg(mv.lavoro_id order by mv.creato_il, mv.id))[1] as lavoro_id,
         max(mv.da_assegnare) as da_assegnare,
         max(mv.note) as note,
         count(*)::integer as righe,
         (count(*) filter (where mv.prezzo_vendita_unitario is null))::integer as righe_senza_prezzo,
         coalesce(sum(round(-mv.quantita * mv.prezzo_vendita_unitario, 2)), 0)::numeric(12,2) as valore,
         min(mv.creato_il) as creato_il,
         max(mv.aggiornato_il) as aggiornato_il
  from public.movimenti_magazzino mv
  where mv.tipo in ('uscita', 'rientro')
  group by coalesce(mv.operazione_id, mv.id)
)
select o.id, o.avvenuto_il, o.tipo, o.personale_id,
       nullif(btrim(concat_ws(' ', p.nome, p.cognome)), '') as persona,
       o.lavoro_id, l.codice as lavoro_codice, l.titolo as lavoro_titolo, l.stato as lavoro_stato, l.cliente_id,
       c.denominazione as cliente,
       o.da_assegnare, o.note, o.righe, o.righe_senza_prezzo, o.valore, o.creato_il, o.aggiornato_il
from o
left join public.personale p on p.id = o.personale_id
left join public.lavori l on l.id = o.lavoro_id
left join public.clienti c on c.id = l.cliente_id;

comment on view public.v_operazioni_magazzino is
  'Uscite e rientri del magazzino raggruppati per operazione del terminale, con persona, lavoro o nome da assegnare e valore.';

grant select on public.v_operazioni_magazzino to authenticated, service_role;

-- Corregge un'operazione. p: { operazione_id, tipo: 'uscita' | 'rientro', personale_id, lavoro_id oppure da_assegnare,
-- note, ricorda_nome (aggiunge il nome scritto dal tecnico ai nomi del lavoro, così il terminale lo trova),
-- righe: [{ id, quantita (positiva), prezzo (facoltativo: se manca resta quello di prima, null lo toglie) }],
-- togli: [id delle righe da eliminare] }. Tipo, persona, lavoro e note valgono per tutte le righe; il nome scritto dal
-- tecnico resta quando si sceglie un lavoro. Tutto in una transazione.
create function public.correggi_operazione(p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_operazione uuid := nullif(p->>'operazione_id', '')::uuid;
  v_tipo text := p->>'tipo';
  v_persona uuid := nullif(p->>'personale_id', '')::uuid;
  v_lavoro uuid := nullif(p->>'lavoro_id', '')::uuid;
  v_nome text := nullif(btrim(regexp_replace(coalesce(p->>'da_assegnare', ''), '\s+', ' ', 'g')), '');
  v_note text := nullif(btrim(coalesce(p->>'note', '')), '');
  v_ricorda boolean := coalesce((p->>'ricorda_nome')::boolean, false);
  v_ids uuid[];
  v_togli uuid[];
  v_scritto text;
  v_riga jsonb;
  v_id uuid;
  v_quantita numeric;
  v_prezzo numeric;
  v_restano integer;
begin
  if (select private.ruolo_corrente()) is distinct from 'ufficio' then
    raise exception 'Solo l''ufficio può correggere uscite e rientri.';
  end if;
  if v_operazione is null then
    raise exception 'Operazione non trovata: forse è stata eliminata.';
  end if;
  perform 1 from public.movimenti_magazzino
   where (operazione_id = v_operazione or (operazione_id is null and id = v_operazione)) and tipo in ('uscita', 'rientro')
   for update;
  select array_agg(id), max(da_assegnare) into v_ids, v_scritto
    from public.movimenti_magazzino
   where (operazione_id = v_operazione or (operazione_id is null and id = v_operazione)) and tipo in ('uscita', 'rientro');
  if v_ids is null then
    raise exception 'Operazione non trovata: forse è stata eliminata.';
  end if;
  if v_tipo is null or v_tipo not in ('uscita', 'rientro') then
    raise exception 'Scegli se è un''uscita o un rientro.';
  end if;
  if v_persona is null or not exists (select 1 from public.personale where id = v_persona) then
    raise exception 'Scegli chi ha preso o riportato il materiale.';
  end if;
  if v_lavoro is not null then
    if not exists (select 1 from public.lavori where id = v_lavoro) then
      raise exception 'Il lavoro scelto non c''è più: scegline un altro.';
    end if;
  elsif v_nome is null then
    raise exception 'Scegli il lavoro o scrivi il nome del cantiere da assegnare.';
  elsif length(v_nome) > 200 then
    raise exception 'Il nome da assegnare è troppo lungo: al massimo 200 caratteri.';
  end if;
  if jsonb_typeof(coalesce(p->'togli', '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p->'righe', '[]'::jsonb)) <> 'array' then
    raise exception 'Righe non valide.';
  end if;

  select coalesce(array_agg(value::uuid), '{}') into v_togli from jsonb_array_elements_text(coalesce(p->'togli', '[]'::jsonb));
  if not (v_togli <@ v_ids) then
    raise exception 'Una riga da togliere non è di questa operazione: ricarica la pagina.';
  end if;
  select count(*) into v_restano from unnest(v_ids) x where not (x = any(v_togli));
  if v_restano = 0 then
    raise exception 'Hai tolto tutte le righe: per togliere l''operazione intera usa Elimina l''operazione.';
  end if;
  delete from public.movimenti_magazzino where id = any(v_togli);

  update public.movimenti_magazzino
     set tipo = v_tipo,
         quantita = case when v_tipo = 'uscita' then -abs(quantita) else abs(quantita) end,
         personale_id = v_persona,
         lavoro_id = v_lavoro,
         da_assegnare = case when v_lavoro is null then v_nome else da_assegnare end,
         note = v_note
   where id = any(v_ids) and not (id = any(v_togli));

  for v_riga in select value from jsonb_array_elements(coalesce(p->'righe', '[]'::jsonb)) loop
    v_id := nullif(v_riga->>'id', '')::uuid;
    if v_id is null or not (v_id = any(v_ids)) or v_id = any(v_togli) then
      raise exception 'Una riga non è di questa operazione: ricarica la pagina.';
    end if;
    v_quantita := round((v_riga->>'quantita')::numeric, 3);
    if v_quantita is null or v_quantita <= 0 or v_quantita > 100000 then
      raise exception 'Quantità non valida: deve essere maggiore di zero.';
    end if;
    v_prezzo := round(nullif(v_riga->>'prezzo', '')::numeric, 4);
    if v_prezzo is not null and (v_prezzo < 0 or v_prezzo > 1000000) then
      raise exception 'Prezzo non valido: deve essere zero o più.';
    end if;
    update public.movimenti_magazzino
       set quantita = case when v_tipo = 'uscita' then -v_quantita else v_quantita end,
           prezzo_vendita_unitario = case when v_riga ? 'prezzo' then v_prezzo else prezzo_vendita_unitario end
     where id = v_id;
  end loop;

  v_scritto := nullif(btrim(regexp_replace(coalesce(v_scritto, ''), '\s+', ' ', 'g')), '');
  if v_ricorda and v_lavoro is not null and v_scritto is not null then
    update public.lavori
       set nomi_rapportini = array_append(nomi_rapportini, v_scritto)
     where id = v_lavoro
       and not exists (select 1 from unnest(nomi_rapportini) n where lower(n) = lower(v_scritto));
  end if;

  return jsonb_build_object('righe', v_restano, 'tolte', cardinality(v_togli));
end;
$$;

comment on function public.correggi_operazione(jsonb) is
  'Correzione dall''ufficio di un''operazione del terminale: tipo, persona, lavoro o nome, note, quantità e prezzi, righe tolte.';

revoke all on function public.correggi_operazione(jsonb) from public, anon;
grant execute on function public.correggi_operazione(jsonb) to authenticated, service_role;

-- Assegna una o più operazioni a un lavoro (di solito quelle con lo stesso nome scritto dal tecnico). Con p_ricorda_nomi
-- i nomi scritti dal tecnico si aggiungono ai nomi del lavoro. Restituisce quante righe sono cambiate.
create function public.assegna_operazioni(p_operazioni uuid[], p_lavoro uuid, p_ricorda_nomi boolean default false)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_righe integer;
  v_nome text;
begin
  if (select private.ruolo_corrente()) is distinct from 'ufficio' then
    raise exception 'Solo l''ufficio può assegnare uscite e rientri.';
  end if;
  if coalesce(cardinality(p_operazioni), 0) = 0 then
    raise exception 'Scegli almeno un''operazione.';
  end if;
  if p_lavoro is null or not exists (select 1 from public.lavori where id = p_lavoro) then
    raise exception 'Scegli il lavoro.';
  end if;

  update public.movimenti_magazzino
     set lavoro_id = p_lavoro
   where (operazione_id = any(p_operazioni) or (operazione_id is null and id = any(p_operazioni)))
     and tipo in ('uscita', 'rientro');
  get diagnostics v_righe = row_count;
  if v_righe = 0 then
    raise exception 'Operazioni non trovate: forse sono state eliminate.';
  end if;

  if p_ricorda_nomi then
    for v_nome in
      select distinct nullif(btrim(regexp_replace(da_assegnare, '\s+', ' ', 'g')), '')
        from public.movimenti_magazzino
       where (operazione_id = any(p_operazioni) or (operazione_id is null and id = any(p_operazioni)))
         and da_assegnare is not null
    loop
      continue when v_nome is null;
      update public.lavori
         set nomi_rapportini = array_append(nomi_rapportini, v_nome)
       where id = p_lavoro
         and not exists (select 1 from unnest(nomi_rapportini) n where lower(n) = lower(v_nome));
    end loop;
  end if;

  return v_righe;
end;
$$;

comment on function public.assegna_operazioni(uuid[], uuid, boolean) is
  'Assegna a un lavoro le operazioni del terminale scelte dall''ufficio, di solito quelle con il nome da assegnare.';

revoke all on function public.assegna_operazioni(uuid[], uuid, boolean) from public, anon;
grant execute on function public.assegna_operazioni(uuid[], uuid, boolean) to authenticated, service_role;

-- Elimina un'operazione sbagliata (tutte le sue righe): la giacenza torna come prima. Restituisce le righe eliminate.
create function public.elimina_operazione(p_operazione uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_righe integer;
begin
  if (select private.ruolo_corrente()) is distinct from 'ufficio' then
    raise exception 'Solo l''ufficio può eliminare uscite e rientri.';
  end if;
  delete from public.movimenti_magazzino
   where (operazione_id = p_operazione or (operazione_id is null and id = p_operazione))
     and tipo in ('uscita', 'rientro');
  get diagnostics v_righe = row_count;
  if v_righe = 0 then
    raise exception 'Operazione non trovata: forse è già stata eliminata.';
  end if;
  return v_righe;
end;
$$;

comment on function public.elimina_operazione(uuid) is
  'Elimina dall''ufficio un''operazione del terminale con tutte le sue righe.';

revoke all on function public.elimina_operazione(uuid) from public, anon;
grant execute on function public.elimina_operazione(uuid) to authenticated, service_role;

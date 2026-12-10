-- Fase 2, blocco 4: registro delle fatture emesse e degli incassi, vista dei lavori da fatturare.
-- Le tabelle fatture e fatture_lavori ci sono dallo schema iniziale: qui le funzioni che le scrivono in una transazione
-- e la vista con quello che serve alla schermata Da fatturare.

-- 1. Lavori da fatturare --------------------------------------------------------------------------------------------
-- Come v_da_fatturare (che resta per compatibilità), con numero del lavoro, luogo, cliente e rapportini:
-- quanti sono ancora da verificare (i loro importi non sono nei conti), quanti registrati e non ancora fatturati,
-- la data del più vecchio di questi e dell'ultimo. Comprende anche i lavori con rapportini da verificare e residuo zero.

create view public.v_lavori_da_fatturare with (security_invoker = true) as
select
  c.lavoro_id,
  l.codice,
  c.tipo,
  c.titolo,
  c.cliente_id,
  cl.denominazione as cliente,
  l.indirizzo,
  l.comune,
  l.data_inizio,
  l.data_fine,
  c.stato,
  c.modalita,
  c.importo_preventivo,
  c.ore,
  c.valore_ore,
  c.valore_materiali,
  c.valore_extra,
  c.valore_da_fatturare,
  c.fatturato,
  c.incassato,
  c.residuo_da_fatturare,
  coalesce(r.da_verificare, 0) as rapportini_da_verificare,
  coalesce(r.non_fatturati, 0) as rapportini_non_fatturati,
  r.primo_non_fatturato,
  r.ultimo_rapportino
from public.v_lavori_consuntivo c
join public.lavori l on l.id = c.lavoro_id
join public.clienti cl on cl.id = c.cliente_id
left join lateral (
  select
    count(*) filter (where rp.stato = 'da_verificare') as da_verificare,
    count(*) filter (where rp.stato = 'registrato') as non_fatturati,
    min(rp.data) filter (where rp.stato = 'registrato') as primo_non_fatturato,
    max(rp.data) as ultimo_rapportino
  from public.rapportini rp
  where rp.lavoro_id = c.lavoro_id
) r on true
where c.stato not in ('sopralluogo', 'preventivo')
  and (c.residuo_da_fatturare > 0 or coalesce(r.da_verificare, 0) > 0);

grant select on public.v_lavori_da_fatturare to authenticated, service_role;

-- 2. Registrazione di una fattura emessa -----------------------------------------------------------------------------
-- p = {
--   "id": uuid della fattura da modificare | null per una nuova,
--   "cliente_id", "tipo" (acconto | saldo), "numero", "data", "totale" (IVA compresa, facoltativo), "note",
--   "incassata": true | false, "data_incasso": data | null,
--   "lavori": [{ "lavoro_id", "imponibile" }]  la parte di imponibile di ogni lavoro; la somma è l'imponibile della fattura,
--   "rapportini_fino_al": data | null  segna fatturati i rapportini registrati di quei lavori fino a quel giorno compreso,
--   "lavori_fatturati": true | false   porta a Fatturato i lavori della fattura non ancora fatturati o incassati
-- }
-- Restituisce { "id", "rapportini": quanti segnati fatturati, "lavori": quanti portati a Fatturato }.
-- Modificando una fattura, i rapportini che aveva segnato tornano registrati e si risegnano con la data nuova.

create function public.salva_fattura(p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id          uuid := nullif(p->>'id', '')::uuid;
  v_cliente     uuid := nullif(p->>'cliente_id', '')::uuid;
  v_numero      text := nullif(btrim(regexp_replace(coalesce(p->>'numero', ''), '\s+', ' ', 'g')), '');
  v_data        date := nullif(p->>'data', '')::date;
  v_incassata   boolean := coalesce((p->>'incassata')::boolean, false);
  v_fino        date := nullif(p->>'rapportini_fino_al', '')::date;
  v_imponibile  numeric(12,2) := 0;
  v_lavori      uuid[] := '{}';
  v_lavoro      uuid;
  v_parte       numeric;
  v_rapportini  integer := 0;
  v_cambiati    integer := 0;
  r             jsonb;
begin
  if v_cliente is null then
    raise exception 'Scegli il cliente della fattura.';
  end if;
  if v_numero is null then
    raise exception 'Manca il numero della fattura.';
  end if;
  if v_data is null then
    raise exception 'Manca la data della fattura.';
  end if;
  if coalesce(p->>'tipo', '') not in ('acconto', 'saldo') then
    raise exception 'Scegli se la fattura è un acconto o il saldo.';
  end if;
  if jsonb_array_length(coalesce(p->'lavori', '[]')) = 0 then
    raise exception 'Scegli almeno un lavoro coperto dalla fattura.';
  end if;

  for r in select * from jsonb_array_elements(p->'lavori') loop
    v_lavoro := nullif(r->>'lavoro_id', '')::uuid;
    v_parte := round(coalesce(nullif(r->>'imponibile', '')::numeric, 0), 2);
    if v_lavoro is null then
      raise exception 'Un lavoro della fattura non è indicato.';
    end if;
    if v_lavoro = any(v_lavori) then
      raise exception 'Lo stesso lavoro compare due volte nella fattura.';
    end if;
    if v_parte < 0 then
      raise exception 'La parte di imponibile di un lavoro non può essere negativa.';
    end if;
    if not exists (select 1 from public.lavori where id = v_lavoro and cliente_id = v_cliente) then
      raise exception 'Un lavoro della fattura non è di questo cliente: una fattura copre solo lavori dello stesso cliente.';
    end if;
    v_lavori := v_lavori || v_lavoro;
    v_imponibile := v_imponibile + v_parte;
  end loop;
  if v_imponibile <= 0 then
    raise exception 'L''imponibile della fattura è zero: scrivi la parte di ogni lavoro.';
  end if;

  begin
    if v_id is null then
      insert into public.fatture (cliente_id, tipo, numero, data, imponibile, totale, incassata, data_incasso, note)
      values (v_cliente, p->>'tipo', v_numero, v_data, v_imponibile, nullif(p->>'totale', '')::numeric, v_incassata,
              case when v_incassata then nullif(p->>'data_incasso', '')::date end, nullif(btrim(p->>'note'), ''))
      returning id into v_id;
    else
      update public.fatture
         set cliente_id = v_cliente, tipo = p->>'tipo', numero = v_numero, data = v_data, imponibile = v_imponibile,
             totale = nullif(p->>'totale', '')::numeric, incassata = v_incassata,
             data_incasso = case when v_incassata then nullif(p->>'data_incasso', '')::date end,
             note = nullif(btrim(p->>'note'), '')
       where id = v_id;
      if not found then
        raise exception 'Fattura non trovata: forse è stata eliminata.';
      end if;
      delete from public.fatture_lavori where fattura_id = v_id;
      update public.rapportini set stato = 'registrato', fattura_id = null where fattura_id = v_id;
    end if;
  exception when unique_violation then
    raise exception 'C''è già la fattura numero % del %.', v_numero, extract(year from v_data);
  end;

  for r in select * from jsonb_array_elements(p->'lavori') loop
    insert into public.fatture_lavori (fattura_id, lavoro_id, imponibile)
    values (v_id, (r->>'lavoro_id')::uuid, round(coalesce(nullif(r->>'imponibile', '')::numeric, 0), 2));
  end loop;

  if v_fino is not null then
    update public.rapportini
       set stato = 'fatturato', fattura_id = v_id
     where lavoro_id = any(v_lavori) and stato = 'registrato' and data <= v_fino;
    get diagnostics v_rapportini = row_count;
  end if;

  if coalesce((p->>'lavori_fatturati')::boolean, false) then
    update public.lavori
       set stato = 'fatturato'
     where id = any(v_lavori) and stato not in ('fatturato', 'incassato');
    get diagnostics v_cambiati = row_count;
  end if;

  return jsonb_build_object('id', v_id, 'rapportini', v_rapportini, 'lavori', v_cambiati);
end $$;

revoke all on function public.salva_fattura(jsonb) from public, anon;
grant execute on function public.salva_fattura(jsonb) to authenticated, service_role;

-- 3. Eliminazione di una fattura -------------------------------------------------------------------------------------
-- I rapportini che la fattura aveva segnato tornano registrati; le righe di fatture_lavori se ne vanno a cascata.
-- Lo stato dei lavori non cambia: si corregge a mano se serve. Restituisce quanti rapportini sono tornati registrati.

create function public.elimina_fattura(p_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_rapportini integer;
begin
  perform 1 from public.fatture where id = p_id for update;
  if not found then
    raise exception 'Fattura non trovata: forse è già stata eliminata.';
  end if;
  update public.rapportini set stato = 'registrato', fattura_id = null where fattura_id = p_id;
  get diagnostics v_rapportini = row_count;
  delete from public.fatture where id = p_id;
  return v_rapportini;
end $$;

revoke all on function public.elimina_fattura(uuid) from public, anon;
grant execute on function public.elimina_fattura(uuid) to authenticated, service_role;

-- 4. Incasso di una o più fatture ------------------------------------------------------------------------------------
-- Segna incassate le fatture con la data dell'incasso. Con p_lavori_incassati porta a Incassato i lavori di quelle fatture
-- che sono a Fatturato, hanno tutte le fatture incassate e non hanno più niente da fatturare.
-- Restituisce { "fatture": quante segnate, "lavori": quanti portati a Incassato }.

create function public.segna_incasso(p_fatture uuid[], p_data date, p_lavori_incassati boolean)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fatture integer;
  v_lavori  integer := 0;
begin
  if p_data is null then
    raise exception 'Manca la data dell''incasso.';
  end if;
  update public.fatture set incassata = true, data_incasso = p_data where id = any(p_fatture);
  get diagnostics v_fatture = row_count;

  if p_lavori_incassati then
    update public.lavori l
       set stato = 'incassato'
     where l.stato = 'fatturato'
       and l.id in (select fl.lavoro_id from public.fatture_lavori fl where fl.fattura_id = any(p_fatture))
       and not exists (
         select 1 from public.fatture_lavori fl join public.fatture f on f.id = fl.fattura_id
          where fl.lavoro_id = l.id and not f.incassata)
       and coalesce((select c.residuo_da_fatturare from public.v_lavori_consuntivo c where c.lavoro_id = l.id), 0) <= 0;
    get diagnostics v_lavori = row_count;
  end if;

  return jsonb_build_object('fatture', v_fatture, 'lavori', v_lavori);
end $$;

revoke all on function public.segna_incasso(uuid[], date, boolean) from public, anon;
grant execute on function public.segna_incasso(uuid[], date, boolean) to authenticated, service_role;

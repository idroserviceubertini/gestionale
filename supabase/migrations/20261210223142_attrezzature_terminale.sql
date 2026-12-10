-- Attrezzature dal terminale TC22 (fase 3, blocco 2, parte 2): il tecnico legge l'etichetta di un'attrezzatura nella
-- stessa operazione del materiale. All'uscita si apre il prestito, al rientro si chiude con chi l'ha riportata e, per i
-- gruppi, con quello che mancava. Se non c'è materiale il lavoro è facoltativo ("Solo attrezzature").
-- Compatibile con la versione online: colonne nuove facoltative, funzioni con la stessa firma che accettano in più
-- l'elenco delle attrezzature (la 0.15.0 non lo manda). riportato_da per ora è senza chiave esterna: una seconda chiave
-- verso personale renderebbe ambiguo "personale(...)" nelle letture della versione online. La chiave si aggiunge con
-- una migrazione successiva, dopo la pubblicazione del codice che indica la relazione per nome.

-- 1. Prestiti: operazione del terminale, nome scritto, chi riporta, cosa mancava ----------------------------------------

alter table public.prestiti_attrezzature
  add column operazione_id uuid,
  add column da_assegnare text check (char_length(da_assegnare) <= 200),
  add column riportato_da uuid,
  add column operazione_rientro_id uuid,
  add column mancanti text check (char_length(mancanti) <= 1000),
  add column mancanti_ritrovati_il timestamptz,
  add column aggiornato_il timestamptz not null default now(),
  add constraint prestiti_mancanti_al_rientro check (mancanti is null or riportato_il is not null),
  add constraint prestiti_ritrovati_se_mancanti check (mancanti_ritrovati_il is null or mancanti is not null);

comment on column public.prestiti_attrezzature.operazione_id is
  'Operazione del terminale che ha registrato l''uscita: la stessa delle righe di materiale confermate insieme.';
comment on column public.prestiti_attrezzature.da_assegnare is
  'Nome del cantiere scritto dal tecnico quando non ha trovato il lavoro. Se l''ufficio assegna l''operazione, il prestito prende il lavoro.';
comment on column public.prestiti_attrezzature.riportato_da is
  'Chi ha riportato l''attrezzatura (personale). Vuoto se il rientro l''ha segnato l''ufficio senza dirlo o se il prestito '
  'è stato chiuso da una nuova uscita. Chiave esterna verso personale in una migrazione successiva.';
comment on column public.prestiti_attrezzature.operazione_rientro_id is
  'Operazione del terminale che ha registrato il rientro.';
comment on column public.prestiti_attrezzature.mancanti is
  'Gruppi di attrezzi: cosa mancava al rientro, scritto dal terminale (per esempio "chiave a pappagallo (1 su 2)").';
comment on column public.prestiti_attrezzature.mancanti_ritrovati_il is
  'Quando l''ufficio ha segnato che i pezzi mancanti sono stati ritrovati o sistemati.';

create index prestiti_operazione_idx on public.prestiti_attrezzature (operazione_id) where operazione_id is not null;
create index prestiti_operazione_rientro_idx on public.prestiti_attrezzature (operazione_rientro_id)
  where operazione_rientro_id is not null;
create index prestiti_riportato_da_idx on public.prestiti_attrezzature (riportato_da);

create trigger prestiti_attrezzature_aggiornato_il
  before update on public.prestiti_attrezzature
  for each row execute function private.imposta_aggiornato_il();

-- 2. Un'operazione è registrata se ha righe di materiale o prestiti aperti o chiusi da lei ------------------------------

create or replace function private.operazione_registrata(p_operazione uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.ruolo_corrente()) in ('magazzino', 'ufficio')
    and (exists (select 1 from public.movimenti_magazzino where operazione_id = p_operazione)
      or exists (select 1 from public.prestiti_attrezzature where operazione_id = p_operazione)
      or exists (select 1 from public.prestiti_attrezzature where operazione_rientro_id = p_operazione));
$$;

revoke all on function private.operazione_registrata(uuid) from public, anon;
grant execute on function private.operazione_registrata(uuid) to authenticated, service_role;

-- 3. Registrazione dal terminale: materiale e attrezzature insieme ----------------------------------------------------
-- p: come prima (operazione_id, tipo, personale_id, lavoro_id oppure da_assegnare, note, righe) più
-- attrezzature: [{ attrezzatura_id, mancanti }]. Il lavoro o il nome servono solo se ci sono righe di materiale.
-- Uscita: apre un prestito per ogni attrezzatura; se ne risultava uno aperto (rientro non registrato) lo chiude prima.
-- Rientro: chiude il prestito aperto con chi riporta e cosa mancava; un'attrezzatura già in magazzino si salta e si
-- restituisce in gia_in_magazzino. Tutto in una transazione, con i permessi di chi chiama.

create or replace function public.registra_uscite_rientri(p jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ruolo text := (select private.ruolo_corrente());
  v_tipo text := p->>'tipo';
  v_persona uuid := nullif(p->>'personale_id', '')::uuid;
  v_lavoro uuid := nullif(p->>'lavoro_id', '')::uuid;
  v_nome text := nullif(btrim(coalesce(p->>'da_assegnare', '')), '');
  v_note text := nullif(btrim(coalesce(p->>'note', '')), '');
  v_operazione uuid := coalesce(nullif(p->>'operazione_id', '')::uuid, gen_random_uuid());
  v_quando timestamptz := now();
  v_lista_righe jsonb := case when jsonb_typeof(p->'righe') = 'array' then p->'righe' else '[]'::jsonb end;
  v_lista_attrezzi jsonb := case when jsonb_typeof(p->'attrezzature') = 'array' then p->'attrezzature' else '[]'::jsonb end;
  v_riga jsonb;
  v_articolo public.v_articoli;
  v_quantita numeric;
  v_righe integer := 0;
  v_attrezzo record;
  v_aperto public.prestiti_attrezzature;
  v_mancanti text;
  v_attrezzi integer := 0;
  v_chiusi integer := 0;
  v_gia_dentro text[] := '{}';
begin
  if v_ruolo is null or v_ruolo not in ('magazzino', 'ufficio') then
    raise exception 'Questo accesso non può registrare uscite e rientri.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_operazione::text, 0));
  if (select private.operazione_registrata(v_operazione)) then
    return jsonb_build_object('operazione_id', v_operazione, 'righe', 0, 'attrezzature', 0, 'gia_registrata', true);
  end if;
  if v_tipo is null or v_tipo not in ('uscita', 'rientro') then
    raise exception 'Scegli se è un''uscita o un rientro.';
  end if;
  if v_persona is null or not exists (select 1 from public.personale where id = v_persona and attivo and interno) then
    raise exception 'Scegli chi prende o riporta il materiale.';
  end if;
  if jsonb_array_length(v_lista_righe) = 0 and jsonb_array_length(v_lista_attrezzi) = 0 then
    raise exception 'Leggi almeno un articolo o un''attrezzatura.';
  end if;
  if jsonb_array_length(v_lista_righe) > 300 then
    raise exception 'Troppe righe in una volta: al massimo 300.';
  end if;
  if jsonb_array_length(v_lista_attrezzi) > 100 then
    raise exception 'Troppe attrezzature in una volta: al massimo 100.';
  end if;
  if v_lavoro is not null then
    if not exists (select 1 from public.lavori where id = v_lavoro and stato in ('accettato', 'in_corso')) then
      raise exception 'Il lavoro scelto non è più accettato o in corso: scegline un altro o scrivi il nome da assegnare.';
    end if;
    v_nome := null;
  elsif v_nome is not null and length(v_nome) > 200 then
    raise exception 'Il nome da assegnare è troppo lungo: al massimo 200 caratteri.';
  elsif v_nome is null and jsonb_array_length(v_lista_righe) > 0 then
    raise exception 'Scegli il lavoro o scrivi il nome del cantiere da assegnare.';
  end if;

  for v_riga in select value from jsonb_array_elements(v_lista_righe) loop
    v_quantita := round((v_riga->>'quantita')::numeric, 3);
    if v_quantita is null or v_quantita <= 0 or v_quantita > 100000 then
      raise exception 'Quantità non valida: deve essere maggiore di zero.';
    end if;
    select * into v_articolo from public.v_articoli where id = nullif(v_riga->>'articolo_id', '')::uuid;
    if v_articolo.id is null or not v_articolo.attivo then
      raise exception 'Articolo non trovato o non più attivo.';
    end if;
    if v_articolo.tipo <> 'materiale' then
      raise exception 'L''articolo % è una lavorazione: non esce dal magazzino.', v_articolo.codice;
    end if;
    insert into public.movimenti_magazzino (
      avvenuto_il, tipo, articolo_id, quantita, lavoro_id, da_assegnare, personale_id, prezzo_vendita_unitario, note,
      operazione_id
    ) values (
      v_quando, v_tipo, v_articolo.id, case when v_tipo = 'uscita' then -v_quantita else v_quantita end, v_lavoro,
      v_nome, v_persona, v_articolo.prezzo_vendita, v_note, v_operazione
    );
    v_righe := v_righe + 1;
  end loop;

  if exists (
    select 1 from jsonb_array_elements(v_lista_attrezzi) x
     where not exists (
       select 1 from public.attrezzature a where a.id = nullif(x.value->>'attrezzatura_id', '')::uuid and a.attiva
     )
  ) then
    raise exception 'Attrezzatura non trovata o non più attiva.';
  end if;

  for v_attrezzo in
    select distinct on (a.id) a.id, a.codice, x.value->>'mancanti' as mancanti
      from jsonb_array_elements(v_lista_attrezzi) with ordinality as x(value, n)
      join public.attrezzature a on a.id = (x.value->>'attrezzatura_id')::uuid
     order by a.id, x.n
  loop
    v_aperto := null;
    select * into v_aperto
      from public.prestiti_attrezzature
     where attrezzatura_id = v_attrezzo.id and riportato_il is null
       for update;

    if v_tipo = 'uscita' then
      if v_aperto.id is not null then
        update public.prestiti_attrezzature
           set riportato_il = greatest(v_quando, preso_il),
               note = concat_ws(' · ', nullif(btrim(note), ''), 'Rientro non registrato: chiuso alla nuova uscita')
         where id = v_aperto.id;
        v_chiusi := v_chiusi + 1;
      end if;
      insert into public.prestiti_attrezzature (
        attrezzatura_id, personale_id, lavoro_id, da_assegnare, preso_il, note, operazione_id
      ) values (
        v_attrezzo.id, v_persona, v_lavoro, v_nome, v_quando, v_note, v_operazione
      );
      v_attrezzi := v_attrezzi + 1;
    else
      if v_aperto.id is null then
        v_gia_dentro := array_append(v_gia_dentro, v_attrezzo.codice);
        continue;
      end if;
      v_mancanti := nullif(btrim(coalesce(v_attrezzo.mancanti, '')), '');
      if char_length(v_mancanti) > 1000 then
        raise exception 'L''elenco di cosa manca in % è troppo lungo: al massimo 1000 caratteri.', v_attrezzo.codice;
      end if;
      update public.prestiti_attrezzature
         set riportato_il = greatest(v_quando, preso_il),
             riportato_da = v_persona,
             operazione_rientro_id = v_operazione,
             mancanti = v_mancanti
       where id = v_aperto.id;
      v_attrezzi := v_attrezzi + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'operazione_id', v_operazione,
    'righe', v_righe,
    'attrezzature', v_attrezzi,
    'prestiti_chiusi', v_chiusi,
    'gia_in_magazzino', to_jsonb(v_gia_dentro),
    'gia_registrata', false
  );
end;
$$;

comment on function public.registra_uscite_rientri(jsonb) is
  'Uscita o rientro dal terminale di magazzino: articoli e attrezzature di una persona per un lavoro, un nome da assegnare '
  'o, con le sole attrezzature, senza lavoro.';

revoke all on function public.registra_uscite_rientri(jsonb) from public, anon;
grant execute on function public.registra_uscite_rientri(jsonb) to authenticated, service_role;

-- 4. Assegnare un'operazione a un lavoro assegna anche le attrezzature uscite con lei ----------------------------------

create or replace function public.assegna_operazioni(p_operazioni uuid[], p_lavoro uuid, p_ricorda_nomi boolean default false)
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

  update public.prestiti_attrezzature
     set lavoro_id = p_lavoro
   where operazione_id = any(p_operazioni);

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
  'Assegna a un lavoro le operazioni del terminale scelte dall''ufficio, di solito quelle con il nome da assegnare, '
  'comprese le attrezzature uscite con loro.';

revoke all on function public.assegna_operazioni(uuid[], uuid, boolean) from public, anon;
grant execute on function public.assegna_operazioni(uuid[], uuid, boolean) to authenticated, service_role;

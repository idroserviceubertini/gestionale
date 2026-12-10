-- Terminale TC22 del magazzino (fase 3, blocco 2, parte 1a): uscite e rientri per lavoro o con un nome da assegnare.
-- Il tecnico sceglie chi è, uscita o rientro, il lavoro (o scrive il nome del cantiere se non lo trova), legge le
-- etichette e conferma. Le righe confermate insieme sono un'operazione: hanno lo stesso operazione_id.

alter table public.movimenti_magazzino
  add column da_assegnare text,
  add column operazione_id uuid,
  add column aggiornato_il timestamptz not null default now();

comment on column public.movimenti_magazzino.da_assegnare is
  'Uscita o rientro senza lavoro: il nome del cantiere scritto dal tecnico sul terminale. Resta anche dopo che l''ufficio assegna il lavoro.';
comment on column public.movimenti_magazzino.operazione_id is
  'Righe confermate insieme dal terminale: stessa persona, stesso tipo, stesso lavoro o nome da assegnare.';

-- Prima un'uscita o un rientro chiedeva sempre lavoro e prezzo. Ora basta il lavoro o il nome da assegnare, e il
-- prezzo di vendita si copia solo se l'articolo ne ha uno (senza costo d'acquisto non c'è prezzo).
alter table public.movimenti_magazzino drop constraint movimenti_magazzino_check1;
alter table public.movimenti_magazzino add constraint movimenti_magazzino_lavoro_o_nome check (
  tipo = 'rettifica' or lavoro_id is not null or nullif(btrim(da_assegnare), '') is not null
);

create index movimenti_operazione_idx on public.movimenti_magazzino (operazione_id) where operazione_id is not null;
create index movimenti_da_assegnare_idx on public.movimenti_magazzino (avvenuto_il)
  where lavoro_id is null and tipo <> 'rettifica';

create trigger movimenti_magazzino_aggiornato_il
  before update on public.movimenti_magazzino
  for each row execute function private.imposta_aggiornato_il();

-- Lavori che il terminale può scegliere, con il nome del cliente: il ruolo magazzino non legge i clienti, quindi la
-- lettura passa da una funzione dello schema private che restituisce solo il nome.
create function private.lavori_per_terminale()
returns table (
  id uuid,
  codice text,
  tipo text,
  titolo text,
  cliente text,
  indirizzo text,
  comune text,
  stato text,
  nomi_rapportini text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.codice, l.tipo, l.titolo, c.denominazione, l.indirizzo, l.comune, l.stato, l.nomi_rapportini
  from public.lavori l
  join public.clienti c on c.id = l.cliente_id
  where (select private.ruolo_corrente()) in ('magazzino', 'ufficio')
    and l.stato in ('accettato', 'in_corso')
  order by c.denominazione, l.codice;
$$;

revoke all on function private.lavori_per_terminale() from public, anon;
grant execute on function private.lavori_per_terminale() to authenticated, service_role;

create function public.lavori_terminale()
returns table (
  id uuid,
  codice text,
  tipo text,
  titolo text,
  cliente text,
  indirizzo text,
  comune text,
  stato text,
  nomi_rapportini text[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.lavori_per_terminale();
$$;

comment on function public.lavori_terminale() is
  'Lavori accettati o in corso con il nome del cliente, per la schermata del terminale di magazzino.';

revoke all on function public.lavori_terminale() from public, anon;
grant execute on function public.lavori_terminale() to authenticated, service_role;

-- Il ruolo magazzino non legge i movimenti: questa funzione dice solo se un'operazione è già registrata, così una
-- conferma ripetuta dopo una risposta persa per strada (Wi-Fi) non registra due volte.
create function private.operazione_registrata(p_operazione uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.ruolo_corrente()) in ('magazzino', 'ufficio')
    and exists (select 1 from public.movimenti_magazzino where operazione_id = p_operazione);
$$;

revoke all on function private.operazione_registrata(uuid) from public, anon;
grant execute on function private.operazione_registrata(uuid) to authenticated, service_role;

-- Registra un'operazione del terminale. p: { operazione_id (facoltativo, scelto dal terminale), tipo: 'uscita' |
-- 'rientro', personale_id, lavoro_id oppure da_assegnare, note, righe: [{ articolo_id, quantita }] } con quantità sempre
-- positive: l'uscita si salva negativa. Se l'operazione è già registrata non scrive niente e lo dice.
-- Gira con i permessi di chi chiama: le regole del ruolo magazzino valgono anche qui.
create function public.registra_uscite_rientri(p jsonb)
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
  v_riga jsonb;
  v_articolo public.v_articoli;
  v_quantita numeric;
  v_righe integer := 0;
begin
  if v_ruolo is null or v_ruolo not in ('magazzino', 'ufficio') then
    raise exception 'Questo accesso non può registrare uscite e rientri.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_operazione::text, 0));
  if (select private.operazione_registrata(v_operazione)) then
    return jsonb_build_object('operazione_id', v_operazione, 'righe', 0, 'gia_registrata', true);
  end if;
  if v_tipo is null or v_tipo not in ('uscita', 'rientro') then
    raise exception 'Scegli se è un''uscita o un rientro.';
  end if;
  if v_persona is null or not exists (select 1 from public.personale where id = v_persona and attivo and interno) then
    raise exception 'Scegli chi prende o riporta il materiale.';
  end if;
  if v_lavoro is not null then
    if not exists (select 1 from public.lavori where id = v_lavoro and stato in ('accettato', 'in_corso')) then
      raise exception 'Il lavoro scelto non è più accettato o in corso: scegline un altro o scrivi il nome da assegnare.';
    end if;
    v_nome := null;
  elsif v_nome is null then
    raise exception 'Scegli il lavoro o scrivi il nome del cantiere da assegnare.';
  elsif length(v_nome) > 200 then
    raise exception 'Il nome da assegnare è troppo lungo: al massimo 200 caratteri.';
  end if;
  if jsonb_typeof(p->'righe') is distinct from 'array' or jsonb_array_length(p->'righe') = 0 then
    raise exception 'Leggi almeno un articolo.';
  end if;
  if jsonb_array_length(p->'righe') > 300 then
    raise exception 'Troppe righe in una volta: al massimo 300.';
  end if;

  for v_riga in select value from jsonb_array_elements(p->'righe') loop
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

  return jsonb_build_object('operazione_id', v_operazione, 'righe', v_righe, 'gia_registrata', false);
end;
$$;

comment on function public.registra_uscite_rientri(jsonb) is
  'Uscita o rientro dal terminale di magazzino: più articoli per una persona e un lavoro o un nome da assegnare.';

revoke all on function public.registra_uscite_rientri(jsonb) from public, anon;
grant execute on function public.registra_uscite_rientri(jsonb) to authenticated, service_role;

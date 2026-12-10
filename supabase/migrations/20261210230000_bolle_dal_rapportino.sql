-- Bolle consegnate in cantiere collegate dal rapportino (fase 3, blocco 3, parte 2). Decisioni di Manu del 10/12/2026:
-- l'ufficio carica le bolle con Carica bolle e tutte caricano il magazzino; il tecnico scrive sul rapportino che certi
-- materiali vengono da una bolla ("vedi bolla 5092"), con le quantità usate; la riga del rapportino si collega alla bolla
-- e quelle quantità escono dal magazzino verso il lavoro. Nel conto del lavoro conta la riga del rapportino.
-- Compatibile con la versione online: colonne nuove facoltative, viste con le stesse colonne, salva_rapportino che accetta
-- in più bolla_id e bolla_scritta (la 0.13.0 non li manda). Unico cambio di comportamento: le bolle consegnate in cantiere
-- (destinazione 'lavoro', ora solo un'indicazione) caricano anche loro il magazzino.

-- 1. Righe dei materiali del rapportino che vengono da una bolla --------------------------------------------------------

alter table public.rapportini_materiali
  add column bolla_id uuid references public.bolle(id),
  add column bolla_scritta text check (char_length(bolla_scritta) <= 60);

create index rapportini_materiali_bolla_idx on public.rapportini_materiali (bolla_id);

comment on column public.rapportini_materiali.bolla_id is
  'Bolla da cui viene il materiale (scritto dal tecnico, per esempio "vedi bolla 5092"). La quantità esce dal magazzino '
  'verso il lavoro con un movimento legato alla riga.';
comment on column public.rapportini_materiali.bolla_scritta is
  'Numero della bolla come scritto sul rapportino, anche finché la bolla non è caricata o collegata.';

-- 2. Uscita dal magazzino legata alla riga del rapportino ----------------------------------------------------------------

alter table public.movimenti_magazzino
  add column rapportino_materiale_id uuid references public.rapportini_materiali(id) on delete cascade;

create unique index movimenti_rapportino_materiale_idx on public.movimenti_magazzino (rapportino_materiale_id)
  where rapportino_materiale_id is not null;

comment on column public.movimenti_magazzino.rapportino_materiale_id is
  'Uscita creata da salva_rapportino per una riga del rapportino presa da una bolla: scala la giacenza ma non è '
  'un''operazione del terminale e nel conto del lavoro conta la riga del rapportino. Sparisce con la riga.';

-- 3. Ogni bolla carica il magazzino: la destinazione 'lavoro' dice solo in che cantiere è stata consegnata -------------

create or replace view public.v_articoli with (security_invoker = true) as
with giacenze as (
  select articolo_id, sum(quantita) as giacenza from (
    select articolo_id, quantita from public.movimenti_magazzino
    union all
    select r.articolo_id, r.quantita
    from public.bolle_righe r
    where r.articolo_id is not null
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

comment on column public.bolle.destinazione is
  'magazzino, oppure lavoro = consegnata in quel cantiere (lavoro_id). Dalla versione 0.15.0 tutte le bolle caricano il '
  'magazzino; il materiale va al lavoro quando un rapportino dice che viene dalla bolla.';

-- 4. Le uscite dal rapportino non sono operazioni del terminale e non contano come terminale nel conto: nel conto conta
-- la riga del rapportino. Le bolle consegnate in cantiere restano nell'elenco per riga, fuori dal conto come prima.

create or replace view public.v_materiali_lavoro with (security_invoker = true) as
select 'rapportino'::text as fonte, r.lavoro_id, r.data, m.articolo_id, m.descrizione,
       m.quantita, m.prezzo_unitario, m.importo
from public.rapportini_materiali m
join public.rapportini r on r.id = m.rapportino_id
where r.stato <> 'da_verificare'
union all
select 'magazzino', mv.lavoro_id, (mv.avvenuto_il at time zone 'Europe/Rome')::date, mv.articolo_id, a.descrizione,
       -mv.quantita, mv.prezzo_vendita_unitario, round(-mv.quantita * mv.prezzo_vendita_unitario, 2)
from public.movimenti_magazzino mv
join public.articoli a on a.id = mv.articolo_id
where mv.tipo in ('uscita', 'rientro') and mv.rapportino_materiale_id is null
union all
select 'bolla', b.lavoro_id, b.data, br.articolo_id, br.descrizione,
       br.quantita, br.prezzo_vendita_unitario, round(br.quantita * br.prezzo_vendita_unitario, 2)
from public.bolle_righe br
join public.bolle b on b.id = br.bolla_id
where b.destinazione = 'lavoro';

comment on view public.v_materiali_lavoro is
  'Materiali di ogni lavoro riga per riga: rapportini verificati (anche le righe prese da una bolla), uscite meno rientri '
  'del terminale, bolle consegnate in cantiere. Nel conto del lavoro contano rapportini e terminale. Importo vuoto = riga '
  'senza prezzo.';

create or replace view public.v_operazioni_magazzino with (security_invoker = true) as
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
  where mv.tipo in ('uscita', 'rientro') and mv.rapportino_materiale_id is null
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
  'Uscite e rientri del magazzino raggruppati per operazione del terminale, con persona, lavoro o nome da assegnare e valore. '
  'Senza le uscite create dai rapportini per il materiale preso da una bolla.';

-- 5. Da fatturare: in fondo le bolle da collegare, cioè bolle consegnate nel cantiere che nessun rapportino cita più le
-- bolle scritte sui rapportini e non ancora collegate a una bolla caricata.
create or replace view public.v_lavori_da_fatturare with (security_invoker = true) as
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
  r.ultimo_rapportino,
  c.materiali_senza_prezzo,
  (coalesce(bc.non_citate, 0) + coalesce(bs.scritte, 0))::integer as bolle_da_collegare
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
left join lateral (
  select count(*) as non_citate
  from public.bolle b
  where b.lavoro_id = c.lavoro_id
    and not exists (
      select 1 from public.rapportini_materiali m join public.rapportini rp on rp.id = m.rapportino_id
      where m.bolla_id = b.id and rp.stato <> 'da_verificare')
) bc on true
left join lateral (
  select count(distinct lower(m.bolla_scritta)) as scritte
  from public.rapportini_materiali m
  join public.rapportini rp on rp.id = m.rapportino_id
  where rp.lavoro_id = c.lavoro_id and rp.stato <> 'da_verificare'
    and m.bolla_scritta is not null and m.bolla_id is null
) bs on true
where c.stato not in ('sopralluogo', 'preventivo')
  and (c.residuo_da_fatturare > 0 or coalesce(r.da_verificare, 0) > 0);

-- 6. Salvataggio del rapportino: le righe dei materiali ricordano la bolla e il materiale preso da una bolla esce dal
-- magazzino verso il lavoro con un'uscita legata alla riga.
create or replace function public.salva_rapportino(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id      uuid := nullif(p->>'id', '')::uuid;
  v_tipo    text := coalesce(nullif(p->>'tipo', ''), 'privato');
  v_lavoro  uuid := nullif(p->>'lavoro_id', '')::uuid;
  v_data    date := nullif(p->>'data', '')::date;
  v_numero  bigint;
  v_stato   text;
  v_tariffa numeric(10,2);
  v_nome    text := nullif(btrim(regexp_replace(coalesce(p->>'ricorda_nome', ''), '\s+', ' ', 'g')), '');
  v_ore     numeric;
  v_q       numeric;
  v_prezzo  numeric;
  v_operai  integer;
  v_t       numeric;
  r         jsonb;
  i         integer;
begin
  if v_data is null then
    raise exception 'Manca la data del rapportino.';
  end if;
  if v_tipo = 'magazzino' then
    v_lavoro := null;
    if jsonb_array_length(coalesce(p->'materiali', '[]')) > 0 or jsonb_array_length(coalesce(p->'extra', '[]')) > 0 then
      raise exception 'Un rapportino di magazzino non ha materiali né extra: sono ore interne.';
    end if;
  elsif v_lavoro is null then
    raise exception 'Scegli il cantiere o l''intervento del rapportino.';
  end if;

  select tariffa_oraria into v_tariffa from public.impostazioni;

  if v_id is null then
    insert into public.rapportini (stato, tipo, lavoro_id, data, cliente_scritto, indirizzo_scritto, comune_scritto,
                                   descrizione, extra_scritti, stato_lavoro, note, verificato_il)
    values ('registrato', v_tipo, v_lavoro, v_data, nullif(btrim(p->>'cliente_scritto'), ''),
            nullif(btrim(p->>'indirizzo_scritto'), ''), nullif(btrim(p->>'comune_scritto'), ''),
            nullif(btrim(p->>'descrizione'), ''), nullif(btrim(p->>'extra_scritti'), ''),
            nullif(p->>'stato_lavoro', ''), nullif(btrim(p->>'note'), ''), now())
    returning id, numero into v_id, v_numero;
  else
    select stato, numero into v_stato, v_numero from public.rapportini where id = v_id for update;
    if not found then
      raise exception 'Rapportino non trovato.';
    end if;
    if v_stato = 'fatturato' then
      raise exception 'Il rapportino è già fatturato: non si modifica.';
    end if;
    update public.rapportini
       set stato = 'registrato', tipo = v_tipo, lavoro_id = v_lavoro, data = v_data,
           cliente_scritto = nullif(btrim(p->>'cliente_scritto'), ''),
           indirizzo_scritto = nullif(btrim(p->>'indirizzo_scritto'), ''),
           comune_scritto = nullif(btrim(p->>'comune_scritto'), ''),
           descrizione = nullif(btrim(p->>'descrizione'), ''),
           extra_scritti = nullif(btrim(p->>'extra_scritti'), ''),
           stato_lavoro = nullif(p->>'stato_lavoro', ''),
           note = nullif(btrim(p->>'note'), ''),
           verificato_il = coalesce(verificato_il, now())
     where id = v_id;
    delete from public.ore where rapportino_id = v_id;
    delete from public.rapportini_materiali where rapportino_id = v_id;
    delete from public.voci_extra where rapportino_id = v_id;
  end if;

  i := 0;
  for r in select value from jsonb_array_elements(coalesce(p->'ore', '[]')) loop
    i := i + 1;
    insert into public.ore (personale_id, data, tipo, lavoro_id, rapportino_id, entrata, inizio_pausa, fine_pausa, uscita,
                            tariffa_oraria, riga)
    values ((r->>'personale_id')::uuid, v_data,
            case when v_tipo = 'magazzino' then 'magazzino' else 'lavoro' end,
            v_lavoro, v_id,
            (r->>'entrata')::time, nullif(r->>'inizio_pausa', '')::time, nullif(r->>'fine_pausa', '')::time,
            (r->>'uscita')::time,
            case when v_tipo = 'magazzino' then null else coalesce(nullif(r->>'tariffa_oraria', '')::numeric, v_tariffa) end,
            i);
  end loop;

  i := 0;
  for r in select value from jsonb_array_elements(coalesce(p->'materiali', '[]')) loop
    i := i + 1;
    insert into public.rapportini_materiali (rapportino_id, articolo_id, descrizione, quantita, unita_misura, prezzo_unitario, riga,
                                             bolla_id, bolla_scritta)
    values (v_id, nullif(r->>'articolo_id', '')::uuid, btrim(r->>'descrizione'), (r->>'quantita')::numeric,
            nullif(btrim(r->>'unita_misura'), ''), nullif(r->>'prezzo_unitario', '')::numeric, i,
            nullif(r->>'bolla_id', '')::uuid, nullif(btrim(coalesce(r->>'bolla_scritta', '')), ''));
  end loop;

  -- Il materiale preso da una bolla esce dal magazzino verso il lavoro: un'uscita per riga, legata alla riga del
  -- rapportino (si rifà a ogni salvataggio, perché le righe si rimpiazzano). Solo articoli di tipo materiale. Nel conto
  -- del lavoro conta la riga del rapportino, non l'uscita.
  if v_lavoro is not null then
    insert into public.movimenti_magazzino (avvenuto_il, tipo, articolo_id, quantita, lavoro_id, prezzo_vendita_unitario, note,
                                            rapportino_materiale_id)
    select (v_data + time '12:00') at time zone 'Europe/Rome', 'uscita', m.articolo_id, -m.quantita, v_lavoro, m.prezzo_unitario,
           'Rapportino n. ' || v_numero || ', bolla ' || b.numero, m.id
    from public.rapportini_materiali m
    join public.bolle b on b.id = m.bolla_id
    join public.articoli a on a.id = m.articolo_id
    where m.rapportino_id = v_id and a.tipo = 'materiale';
  end if;

  i := 0;
  for r in select value from jsonb_array_elements(coalesce(p->'extra', '[]')) loop
    i := i + 1;
    v_q      := nullif(r->>'quantita', '')::numeric;
    v_prezzo := nullif(r->>'prezzo_unitario', '')::numeric;
    v_ore    := nullif(r->>'ore', '')::numeric;
    v_operai := nullif(r->>'operai', '')::integer;
    v_t      := case when v_ore is null then null else coalesce(nullif(r->>'tariffa_oraria', '')::numeric, v_tariffa) end;
    insert into public.voci_extra (lavoro_id, rapportino_id, data, descrizione, articolo_id, quantita, unita_misura,
                                   prezzo_unitario, ore, operai, tariffa_oraria, importo, riga)
    values (v_lavoro, v_id, v_data, btrim(r->>'descrizione'), nullif(r->>'articolo_id', '')::uuid, v_q,
            nullif(btrim(r->>'unita_misura'), ''), v_prezzo, v_ore, v_operai, v_t,
            round(coalesce(v_q * v_prezzo, 0) + coalesce(v_ore * coalesce(v_operai, 1) * v_t, 0), 2), i);
  end loop;

  if v_lavoro is not null then
    if v_nome is not null then
      update public.lavori
         set nomi_rapportini = array_append(nomi_rapportini, v_nome)
       where id = v_lavoro
         and not exists (select 1 from unnest(nomi_rapportini) n where lower(n) = lower(v_nome));
    end if;
    if coalesce((p->>'aggiorna_stato_lavoro')::boolean, false) and nullif(p->>'stato_lavoro', '') is not null then
      update public.lavori set stato = p->>'stato_lavoro' where id = v_lavoro and stato <> p->>'stato_lavoro';
    end if;
  end if;

  return v_id;
end $$;

comment on function public.salva_rapportino(jsonb) is
  'Salva un rapportino con squadra, materiali ed extra in una sola transazione; su uno esistente rimpiazza le righe. '
  'Le righe dei materiali possono avere bolla_id e bolla_scritta: il materiale preso da una bolla esce dal magazzino '
  'verso il lavoro con un''uscita legata alla riga.';
revoke all on function public.salva_rapportino(jsonb) from public, anon;
grant execute on function public.salva_rapportino(jsonb) to authenticated, service_role;

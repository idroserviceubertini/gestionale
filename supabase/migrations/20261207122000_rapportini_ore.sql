-- Fase 2, blocco 1: rapportino inserito a mano con i campi del modulo approvato il 7 dicembre 2026 (progetto/rapportini.md),
-- ore alle persone, anche d'ufficio indicate come quantità, e conti del lavoro.
-- Solo aggiunte e vincoli allargati: il codice già pubblicato non usa ancora rapportini, ore e materiali dei rapportini.

-- 1. Rapportini: i campi del modulo nuovo ---------------------------------------------------------------------

alter table public.rapportini
  add column tipo text not null default 'privato' check (tipo in ('privato', 'azienda', 'magazzino')),
  add column comune_scritto text,
  add column extra_scritti text,
  add column stato_lavoro text check (stato_lavoro in ('sopralluogo', 'preventivo', 'in_corso', 'sospeso', 'chiuso'));

comment on column public.rapportini.tipo is
  'Casella Tipo del modulo: privato, azienda o magazzino. Con magazzino il rapportino non ha lavoro e le ore sono attività interna.';
comment on column public.rapportini.comune_scritto is 'Comune come scritto sul foglio, per la verifica.';
comment on column public.rapportini.extra_scritti is 'Extra fuori preventivo descritti a parole sul fronte del modulo.';
comment on column public.rapportini.stato_lavoro is
  'Stato del lavoro dopo la giornata, scritto dal tecnico. Si propone come stato del lavoro con la conferma dell''ufficio.';
comment on column public.rapportini.descrizione is 'Lavoro svolto.';
comment on table public.rapportini is
  'Un rapportino registrato ha sempre data e cantiere o intervento, salvo il tipo magazzino, che non ha lavoro. Il lavoro '
  'può mancare solo finché è da verificare.';

-- Prima: registrato solo con lavoro e data. Ora il tipo magazzino si registra senza lavoro, anzi non può averne uno.
alter table public.rapportini drop constraint rapportini_check;
alter table public.rapportini add constraint rapportini_registrato_completo
  check (stato = 'da_verificare' or (data is not null and (lavoro_id is not null or tipo = 'magazzino')));
alter table public.rapportini add constraint rapportini_magazzino_senza_lavoro
  check (tipo <> 'magazzino' or lavoro_id is null);

-- 2. Ore: con gli orari oppure come quantità -------------------------------------------------------------------
-- Le ore dei rapportini hanno entrata, pausa e uscita. Le ore d'ufficio si indicano come quantità (per esempio 3,5),
-- senza orari: servono a sapere a fine anno quante ore costa l'ufficio.

alter table public.ore
  alter column entrata drop not null,
  alter column uscita drop not null,
  add column ore_indicate numeric(5,2) check (ore_indicate > 0 and ore_indicate <= 24),
  add column riga smallint;

alter table public.ore alter column ore set expression as (
  coalesce(
    ore_indicate,
    round((extract(epoch from (uscita - entrata))
           - coalesce(extract(epoch from (fine_pausa - inizio_pausa)), 0)) / 3600.0, 2)
  )
);

alter table public.ore add constraint ore_orari_o_quantita check (
  (entrata is not null and uscita is not null and ore_indicate is null)
  or (entrata is null and uscita is null and inizio_pausa is null and fine_pausa is null and ore_indicate is not null)
);

comment on column public.ore.ore_indicate is
  'Ore scritte come quantità, senza orari (le ore d''ufficio). Se c''è, la colonna ore la riprende; altrimenti ore si calcola dagli orari.';
comment on column public.ore.riga is 'Posizione nella squadra del rapportino, per rileggerla nello stesso ordine.';
comment on table public.ore is
  'Una riga per persona e fascia oraria: ore di lavoro (fatturabili) e attività interne come magazzino e ufficio (non '
  'fatturate). Le ore dei rapportini hanno gli orari, quelle d''ufficio solo la quantità.';

-- 3. Materiali del rapportino: unità di misura, prezzo che può mancare, ordine delle righe --------------------------

alter table public.rapportini_materiali
  add column unita_misura text,
  add column riga smallint,
  alter column prezzo_unitario drop not null;

comment on column public.rapportini_materiali.prezzo_unitario is
  'Prezzo di vendita copiato dall''articolo alla registrazione, o scritto a mano per le voci libere. Vuoto = prezzo da '
  'indicare: la riga non entra nei conti e l''app la segnala.';

-- 4. Extra: le colonne della tabella sul retro del modulo -----------------------------------------------------------
-- Materiale o lavoro, quantità, unità, ore e numero di operai. L'importo lo calcola salva_rapportino:
-- quantità per prezzo più ore per operai per tariffa.

alter table public.voci_extra
  add column articolo_id uuid references public.articoli(id),
  add column quantita numeric(12,3) check (quantita > 0),
  add column unita_misura text,
  add column prezzo_unitario numeric(12,4) check (prezzo_unitario >= 0),
  add column ore numeric(5,2) check (ore > 0),
  add column operai smallint check (operai > 0),
  add column tariffa_oraria numeric(10,2) check (tariffa_oraria >= 0),
  add column riga smallint;

create index voci_extra_articolo_idx on public.voci_extra (articolo_id);

comment on column public.voci_extra.ore is 'Ore dell''extra per ogni operaio: 4 ore per 2 operai sono 8 ore da fatturare.';
comment on column public.voci_extra.importo is
  'Per gli extra dei rapportini lo calcola salva_rapportino; per quelli aggiunti dalla scheda del lavoro si scrive a mano.';

-- 5. Ore per persona e mese -----------------------------------------------------------------------------------------

create view public.v_ore_mensili with (security_invoker = true) as
select o.personale_id, p.cognome, p.nome,
       extract(year from o.data)::integer as anno,
       extract(month from o.data)::integer as mese,
       coalesce(sum(o.ore) filter (where o.tipo = 'lavoro'), 0) as ore_lavori,
       coalesce(sum(o.ore) filter (where o.tipo = 'magazzino'), 0) as ore_magazzino,
       coalesce(sum(o.ore) filter (where o.tipo = 'ufficio'), 0) as ore_ufficio,
       coalesce(sum(o.ore) filter (where o.tipo = 'altro'), 0) as ore_altro,
       coalesce(sum(o.ore), 0) as ore_totali,
       count(distinct o.data) as giorni
from public.ore o
join public.personale p on p.id = o.personale_id
group by o.personale_id, p.cognome, p.nome, extract(year from o.data), extract(month from o.data);

comment on view public.v_ore_mensili is
  'Ore di ogni persona per mese, divise tra lavori, magazzino, ufficio e altro: base del riepilogo dell''anno.';

grant select on public.v_ore_mensili to authenticated, service_role;

-- 6. Salvataggio del rapportino in un colpo solo ---------------------------------------------------------------------
-- Scrive rapportino, ore della squadra, materiali ed extra in una transazione. Su un rapportino già salvato rimpiazza
-- ore, materiali ed extra con quelli ricevuti: così si aggiungono anche le righe di un secondo modulo. Tariffa e prezzi
-- arrivano dall'app (quelli già registrati restano quelli); una tariffa vuota prende quella delle impostazioni.
--
-- p = {
--   "id": uuid | null, "data", "tipo", "lavoro_id" | null,
--   "cliente_scritto", "indirizzo_scritto", "comune_scritto", "descrizione", "extra_scritti", "stato_lavoro", "note",
--   "ore":       [{ "personale_id", "entrata", "inizio_pausa", "fine_pausa", "uscita", "tariffa_oraria" | null }],
--   "materiali": [{ "articolo_id" | null, "descrizione", "quantita", "unita_misura", "prezzo_unitario" | null }],
--   "extra":     [{ "articolo_id" | null, "descrizione", "quantita", "unita_misura", "prezzo_unitario",
--                   "ore", "operai", "tariffa_oraria" | null }],
--   "ricorda_nome": testo da aggiungere ai nomi del lavoro scritti sui rapportini | null,
--   "aggiorna_stato_lavoro": true se lo stato scritto dal tecnico diventa lo stato del lavoro
-- }

create function public.salva_rapportino(p jsonb)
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
    returning id into v_id;
  else
    select stato into v_stato from public.rapportini where id = v_id for update;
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
    insert into public.rapportini_materiali (rapportino_id, articolo_id, descrizione, quantita, unita_misura, prezzo_unitario, riga)
    values (v_id, nullif(r->>'articolo_id', '')::uuid, btrim(r->>'descrizione'), (r->>'quantita')::numeric,
            nullif(btrim(r->>'unita_misura'), ''), nullif(r->>'prezzo_unitario', '')::numeric, i);
  end loop;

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
  'Salva un rapportino con squadra, materiali ed extra in una sola transazione; su uno esistente rimpiazza le righe.';

revoke all on function public.salva_rapportino(jsonb) from public, anon;
grant execute on function public.salva_rapportino(jsonb) to authenticated, service_role;

-- 7. Eliminazione del rapportino con i suoi extra ---------------------------------------------------------------------
-- Ore e materiali se ne vanno a cascata; gli extra hanno "on delete set null" e resterebbero sul lavoro.

create function public.elimina_rapportino(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_stato text;
begin
  select stato into v_stato from public.rapportini where id = p_id for update;
  if not found then
    raise exception 'Rapportino non trovato.';
  end if;
  if v_stato = 'fatturato' then
    raise exception 'Il rapportino è già fatturato: non si elimina.';
  end if;
  delete from public.voci_extra where rapportino_id = p_id;
  delete from public.rapportini where id = p_id;
end $$;

revoke all on function public.elimina_rapportino(uuid) from public, anon;
grant execute on function public.elimina_rapportino(uuid) to authenticated, service_role;

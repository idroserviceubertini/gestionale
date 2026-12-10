-- Materiali del lavoro (fase 3, blocco 3, parte 1). Regola decisa da Manu il 10/12/2026: per i conti del lavoro fa fede il
-- materiale preso in magazzino con il terminale TC22 (uscite meno rientri); il materiale scritto sul rapportino conta
-- solo quando non passa dal terminale (furgone di scorta, extra). Lo stesso materiale non sta nelle due fonti, quindi si
-- sommano. Le bolle consegnate in cantiere non contano da sole: il tecnico le cita sul rapportino ("vedi bolla") e il
-- collegamento arriva nella parte 2. L'impostazione fonte_materiali non conta più: la colonna resta finché la versione
-- online la scrive e si toglie con una migrazione dopo.
-- Solo viste rifatte con le stesse colonne, più alcune in fondo: compatibile con la versione online.

-- 1. Le righe per lavoro restano le stesse: rapportini verificati, uscite e rientri, bolle in cantiere.
comment on view public.v_materiali_lavoro is
  'Materiali di ogni lavoro riga per riga: rapportini verificati, uscite meno rientri del terminale, bolle in cantiere. '
  'Nel conto del lavoro contano rapportini e terminale. Importo vuoto = riga senza prezzo.';

-- 2. Consuntivo per lavoro: valore_materiali = rapportini + terminale. materiali_da_magazzino resta terminale più bolle
-- in cantiere come prima; in fondo il valore del terminale e quante righe contate sono senza prezzo.
create or replace view public.v_lavori_consuntivo with (security_invoker = true) as
with
o as (
  select lavoro_id, sum(ore) as ore, sum(round(ore * tariffa_oraria, 2)) as valore_ore
  from public.ore where tipo = 'lavoro' group by lavoro_id
),
m as (
  select lavoro_id,
         sum(importo) filter (where fonte = 'rapportino') as da_rapportini,
         sum(importo) filter (where fonte = 'magazzino') as da_terminale,
         sum(importo) filter (where fonte in ('magazzino', 'bolla')) as da_magazzino,
         count(*) filter (where importo is null and fonte in ('rapportino', 'magazzino')) as senza_prezzo
  from public.v_materiali_lavoro group by lavoro_id
),
e as (select lavoro_id, sum(importo) as valore_extra from public.voci_extra group by lavoro_id),
f as (
  select fl.lavoro_id, sum(fl.imponibile) as fatturato,
         coalesce(sum(fl.imponibile) filter (where ft.incassata), 0) as incassato
  from public.fatture_lavori fl join public.fatture ft on ft.id = fl.fattura_id
  group by fl.lavoro_id
),
base as (
  select l.id as lavoro_id, l.numero, l.tipo, l.titolo, l.cliente_id, l.stato, l.modalita, l.importo_preventivo,
         coalesce(o.ore, 0) as ore,
         coalesce(o.valore_ore, 0) as valore_ore,
         coalesce(m.da_rapportini, 0) + coalesce(m.da_terminale, 0) as valore_materiali,
         coalesce(m.da_rapportini, 0) as materiali_da_rapportini,
         coalesce(m.da_magazzino, 0) as materiali_da_magazzino,
         coalesce(e.valore_extra, 0) as valore_extra,
         coalesce(f.fatturato, 0) as fatturato,
         coalesce(f.incassato, 0) as incassato,
         coalesce(m.da_terminale, 0) as materiali_da_terminale,
         coalesce(m.senza_prezzo, 0)::integer as materiali_senza_prezzo
  from public.lavori l
  left join o on o.lavoro_id = l.id
  left join m on m.lavoro_id = l.id
  left join e on e.lavoro_id = l.id
  left join f on f.lavoro_id = l.id
)
select lavoro_id, numero, tipo, titolo, cliente_id, stato, modalita, importo_preventivo, ore, valore_ore,
       valore_materiali, materiali_da_rapportini, materiali_da_magazzino, valore_extra, fatturato, incassato,
       valore_ore + valore_materiali + valore_extra as consuntivo,
       case modalita when 'a_corpo' then coalesce(importo_preventivo, 0) + valore_extra
                     else valore_ore + valore_materiali + valore_extra end as valore_da_fatturare,
       case modalita when 'a_corpo' then coalesce(importo_preventivo, 0) + valore_extra
                     else valore_ore + valore_materiali + valore_extra end - fatturato as residuo_da_fatturare,
       case when modalita = 'a_corpo' then valore_ore + valore_materiali - coalesce(importo_preventivo, 0) end
         as scostamento_dal_preventivo,
       materiali_da_terminale, materiali_senza_prezzo
from base;

comment on view public.v_lavori_consuntivo is
  'Conti di ogni lavoro: ore dai rapportini, materiali dal terminale (uscite meno rientri) e dai rapportini, extra, fatture.';

-- 3. Da fatturare: le stesse colonne, più le righe di materiale senza prezzo in fondo.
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
  c.materiali_senza_prezzo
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

-- 4. L'impostazione non decide più niente.
comment on column public.impostazioni.fonte_materiali is
  'Non usata dalla versione 0.14.0: i materiali del lavoro sono terminale più rapportino. Da togliere.';

-- Pulizie decise da Manu l'11 dicembre 2026.
-- 1. Via lo schema backup_prove (copia delle prove del 7 dicembre, senza accesso).
-- 2. Via la vecchia colonna lavori.numero, sostituita da anno e progressivo (colonna codice) dal 3 dicembre.
--    Le viste che la riportavano si ricreano uguali senza quella colonna; nessun codice la legge.

drop schema backup_prove cascade;

drop view public.v_lavori_da_fatturare;
drop view public.v_da_fatturare;
drop view public.v_lavori_consuntivo;
drop view public.v_certificazioni_da_fare;

alter table public.lavori drop column numero;

create view public.v_lavori_consuntivo with (security_invoker = true) as
with o as (
  select ore.lavoro_id, sum(ore.ore) as ore, sum(round(ore.ore * ore.tariffa_oraria, 2)) as valore_ore
  from public.ore
  where ore.tipo = 'lavoro'
  group by ore.lavoro_id
), m as (
  select v.lavoro_id,
         sum(v.importo) filter (where v.fonte = 'rapportino') as da_rapportini,
         sum(v.importo) filter (where v.fonte = 'magazzino') as da_terminale,
         sum(v.importo) filter (where v.fonte = any (array['magazzino', 'bolla'])) as da_magazzino,
         count(*) filter (where v.importo is null and v.fonte = any (array['rapportino', 'magazzino'])) as senza_prezzo
  from public.v_materiali_lavoro v
  group by v.lavoro_id
), e as (
  select voci_extra.lavoro_id, sum(voci_extra.importo) as valore_extra
  from public.voci_extra
  group by voci_extra.lavoro_id
), f as (
  select fl.lavoro_id, sum(fl.imponibile) as fatturato,
         coalesce(sum(fl.imponibile) filter (where ft.incassata), 0::numeric) as incassato
  from public.fatture_lavori fl
  join public.fatture ft on ft.id = fl.fattura_id
  group by fl.lavoro_id
), base as (
  select l.id as lavoro_id, l.tipo, l.titolo, l.cliente_id, l.stato, l.modalita, l.importo_preventivo,
         coalesce(o.ore, 0::numeric) as ore,
         coalesce(o.valore_ore, 0::numeric) as valore_ore,
         coalesce(m.da_rapportini, 0::numeric) + coalesce(m.da_terminale, 0::numeric) as valore_materiali,
         coalesce(m.da_rapportini, 0::numeric) as materiali_da_rapportini,
         coalesce(m.da_magazzino, 0::numeric) as materiali_da_magazzino,
         coalesce(e.valore_extra, 0::numeric) as valore_extra,
         coalesce(f.fatturato, 0::numeric) as fatturato,
         coalesce(f.incassato, 0::numeric) as incassato,
         coalesce(m.da_terminale, 0::numeric) as materiali_da_terminale,
         coalesce(m.senza_prezzo, 0::bigint)::integer as materiali_senza_prezzo
  from public.lavori l
  left join o on o.lavoro_id = l.id
  left join m on m.lavoro_id = l.id
  left join e on e.lavoro_id = l.id
  left join f on f.lavoro_id = l.id
)
select lavoro_id, tipo, titolo, cliente_id, stato, modalita, importo_preventivo, ore, valore_ore, valore_materiali,
       materiali_da_rapportini, materiali_da_magazzino, valore_extra, fatturato, incassato,
       valore_ore + valore_materiali + valore_extra as consuntivo,
       case modalita when 'a_corpo' then coalesce(importo_preventivo, 0::numeric) + valore_extra
                     else valore_ore + valore_materiali + valore_extra end as valore_da_fatturare,
       case modalita when 'a_corpo' then coalesce(importo_preventivo, 0::numeric) + valore_extra
                     else valore_ore + valore_materiali + valore_extra end - fatturato as residuo_da_fatturare,
       case when modalita = 'a_corpo' then valore_ore + valore_materiali - coalesce(importo_preventivo, 0::numeric)
            else null::numeric end as scostamento_dal_preventivo,
       materiali_da_terminale, materiali_senza_prezzo
from base;
comment on view public.v_lavori_consuntivo is
  'Conti di ogni lavoro: ore dai rapportini, materiali dal terminale (uscite meno rientri) e dai rapportini, extra, fatture.';

create view public.v_da_fatturare with (security_invoker = true) as
select lavoro_id, tipo, titolo, cliente_id, stato, modalita, importo_preventivo, ore, valore_ore, valore_materiali,
       materiali_da_rapportini, materiali_da_magazzino, valore_extra, fatturato, incassato, consuntivo,
       valore_da_fatturare, residuo_da_fatturare, scostamento_dal_preventivo
from public.v_lavori_consuntivo
where residuo_da_fatturare > 0::numeric and stato <> all (array['sopralluogo', 'preventivo']);

create view public.v_lavori_da_fatturare with (security_invoker = true) as
select c.lavoro_id, l.codice, c.tipo, c.titolo, c.cliente_id, cl.denominazione as cliente, l.indirizzo, l.comune,
       l.data_inizio, l.data_fine, c.stato, c.modalita, c.importo_preventivo, c.ore, c.valore_ore, c.valore_materiali,
       c.valore_extra, c.valore_da_fatturare, c.fatturato, c.incassato, c.residuo_da_fatturare,
       coalesce(r.da_verificare, 0::bigint) as rapportini_da_verificare,
       coalesce(r.non_fatturati, 0::bigint) as rapportini_non_fatturati,
       r.primo_non_fatturato, r.ultimo_rapportino, c.materiali_senza_prezzo,
       (coalesce(bc.non_citate, 0::bigint) + coalesce(bs.scritte, 0::bigint))::integer as bolle_da_collegare
from public.v_lavori_consuntivo c
join public.lavori l on l.id = c.lavoro_id
join public.clienti cl on cl.id = c.cliente_id
left join lateral (
  select count(*) filter (where rp.stato = 'da_verificare') as da_verificare,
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
    and not exists (select 1 from public.rapportini_materiali m join public.rapportini rp on rp.id = m.rapportino_id
                    where m.bolla_id = b.id and rp.stato <> 'da_verificare')
) bc on true
left join lateral (
  select count(distinct lower(m.bolla_scritta)) as scritte
  from public.rapportini_materiali m
  join public.rapportini rp on rp.id = m.rapportino_id
  where rp.lavoro_id = c.lavoro_id and rp.stato <> 'da_verificare' and m.bolla_scritta is not null and m.bolla_id is null
) bs on true
where c.stato <> all (array['sopralluogo', 'preventivo'])
  and (c.residuo_da_fatturare > 0::numeric or coalesce(r.da_verificare, 0::bigint) > 0);

create view public.v_certificazioni_da_fare with (security_invoker = true) as
select c.id, c.lavoro_id, c.tipo, c.stato, c.data, c.file_url, c.note, c.creato_il, c.aggiornato_il,
       l.codice as lavoro_codice, l.titolo as lavoro_titolo, l.stato as lavoro_stato, l.cliente_id
from public.certificazioni c
join public.lavori l on l.id = c.lavoro_id
where c.stato <> 'consegnata';

grant select on public.v_lavori_consuntivo, public.v_da_fatturare, public.v_lavori_da_fatturare, public.v_certificazioni_da_fare
  to authenticated, service_role;

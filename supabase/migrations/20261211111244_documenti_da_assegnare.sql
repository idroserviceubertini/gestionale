-- Documenti del personale "da assegnare": la persona si sceglie dopo (per esempio ICIM F-gas dal foglio Automezzi).
-- La vista mantiene le stesse colonne: si sostituisce senza toglierla.

alter table public.personale_documenti alter column personale_id drop not null;
comment on column public.personale_documenti.personale_id is 'La persona. Vuota: documento da assegnare.';

create or replace view public.v_calendario_scadenze with (security_invoker = true) as
select 'scadenza'::text as origine, s.id, s.tipo, t.nome as tipo_nome, t.ambito, s.titolo, s.data_scadenza,
       s.data_scadenza - s.giorni_preavviso as data_avviso, s.ente,
       s.cliente_id, s.lavoro_id, s.mezzo_id, s.attrezzatura_id, null::uuid as personale_id
from public.scadenze s
join public.tipi_scadenza t on t.codice = s.tipo
where not s.fatta
union all
select 'personale', d.id, d.tipo, t.nome, t.ambito,
       coalesce(t.nome || ' (' || d.descrizione || ')', t.nome) || ' - '
         || coalesce(p.nome || coalesce(' ' || p.cognome, ''), 'da assegnare'),
       d.data_scadenza,
       d.data_scadenza - coalesce(d.giorni_preavviso, t.giorni_preavviso, i.giorni_preavviso_predefiniti), d.ente,
       null, null, null, null, d.personale_id
from (
  select pd.*, row_number() over (partition by coalesce(pd.personale_id::text, pd.id::text), pd.tipo
                                  order by pd.data_conseguimento desc nulls last, pd.creato_il desc) as ordine
  from public.personale_documenti pd
) d
join public.tipi_scadenza t on t.codice = d.tipo
left join public.personale p on p.id = d.personale_id
cross join public.impostazioni i
where d.ordine = 1 and d.data_scadenza is not null and (d.personale_id is null or p.attivo);
comment on view public.v_calendario_scadenze is
  'Tutte le scadenze aperte: quelle della tabella scadenze e l''ultimo documento di ogni tipo per persona attiva, più quelli da assegnare. Per avvisi e calendario.';

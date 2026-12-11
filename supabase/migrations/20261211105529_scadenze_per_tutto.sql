-- Fase 4, blocco 2: scadenze per tutto.
-- 1. I tipi di scadenza diventano una tabella che l'ufficio può modificare, divisa per ambito
--    (azienda, mezzo, personale, cliente, attrezzatura), con ripetizione o validità e preavviso proposti.
-- 2. Ente (chi rilascia, certifica o assicura) su scadenze e documenti del personale.
-- 3. I documenti del personale (corsi, patentini, visite) usano gli stessi tipi.
-- 4. v_calendario_scadenze con tipo, ente e, per il personale, solo l'ultimo documento di ogni tipo.

create table public.tipi_scadenza (
  codice            text primary key default ('t_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
                      check (codice ~ '^[a-z0-9_]+$'),
  nome              text not null check (btrim(nome) <> ''),
  ambito            text not null check (ambito in ('azienda', 'mezzo', 'personale', 'cliente', 'attrezzatura')),
  ricorrenza_mesi   integer check (ricorrenza_mesi > 0),
  giorni_preavviso  integer check (giorni_preavviso between 0 and 999),
  ordine            integer not null default 0,
  attivo            boolean not null default true,
  note              text,
  creato_il         timestamptz not null default now(),
  aggiornato_il     timestamptz not null default now()
);
comment on table public.tipi_scadenza is
  'Tipi di scadenza modificabili dall''ufficio. Per il personale ricorrenza_mesi è la validità del corso o del documento.';
comment on column public.tipi_scadenza.ricorrenza_mesi is
  'Ripetizione proposta per le scadenze nuove; per il personale la validità, da cui si calcola la scadenza. Vuoto: non si ripete o non scade.';
comment on column public.tipi_scadenza.giorni_preavviso is 'Preavviso proposto; vuoto vale quello delle Impostazioni.';
create unique index tipi_scadenza_ambito_nome on public.tipi_scadenza (ambito, lower(btrim(nome)));

create trigger tipi_scadenza_aggiornato_il before update on public.tipi_scadenza
  for each row execute function private.imposta_aggiornato_il();

alter table public.tipi_scadenza enable row level security;
create policy ufficio_tutto on public.tipi_scadenza for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
grant select, insert, update, delete on public.tipi_scadenza to authenticated;
grant all on public.tipi_scadenza to service_role;

insert into public.tipi_scadenza (codice, nome, ambito, ricorrenza_mesi, ordine) values
  -- clienti (i codici esistenti restano uguali)
  ('manutenzione_cliente', 'Manutenzione del cliente', 'cliente', null, 10),
  ('contratto_manutenzione', 'Contratto di manutenzione', 'cliente', null, 20),
  ('controllo_f_gas', 'Controllo F-gas', 'cliente', null, 30),
  ('garanzia', 'Garanzia', 'cliente', null, 40),
  -- mezzi
  ('mezzo_assicurazione', 'Assicurazione', 'mezzo', 12, 10),
  ('mezzo_bollo', 'Bollo', 'mezzo', 12, 20),
  ('mezzo_revisione', 'Revisione', 'mezzo', 24, 30),
  ('mezzo_tagliando', 'Tagliando', 'mezzo', null, 40),
  ('mezzo_gomme', 'Gomme', 'mezzo', null, 50),
  ('mezzo_revisione_gru', 'Revisione della gru', 'mezzo', null, 60),
  ('mezzo_revisione_cronotachigrafo', 'Revisione del cronotachigrafo', 'mezzo', null, 70),
  ('mezzo_revisione_decennale', 'Revisione decennale', 'mezzo', null, 80),
  ('mezzo_revisione_ventennale', 'Revisione ventennale', 'mezzo', null, 90),
  ('mezzo_scarico_tessera', 'Scarico dati tessera conducente', 'mezzo', null, 100),
  ('mezzo_scarico_cronotachigrafo', 'Scarico memoria cronotachigrafo', 'mezzo', null, 110),
  -- attrezzature
  ('taratura_strumento', 'Taratura di uno strumento', 'attrezzatura', null, 10),
  -- azienda
  ('azienda_f_gas', 'Certificazione F-gas dell''azienda', 'azienda', null, 10),
  ('azienda_cepas', 'CEPAS (mantenimento o rinnovo)', 'azienda', null, 20),
  ('azienda_assicurazione', 'Assicurazione dell''azienda', 'azienda', 12, 30),
  ('azienda_assicurazione_elettricisti', 'Assicurazione per elettricisti', 'azienda', 12, 40),
  ('azienda_durc', 'DURC', 'azienda', null, 50),
  ('azienda_visura', 'Visura camerale', 'azienda', null, 60),
  ('azienda_antimafia', 'Iscrizione all''anagrafe antimafia', 'azienda', null, 70),
  ('azienda_taratura_f_gas', 'Taratura degli strumenti F-gas', 'azienda', null, 80),
  ('azienda_taratura_cercafughe', 'Taratura del cercafughe', 'azienda', null, 90),
  ('azienda_cassette_pronto_soccorso', 'Rinnovo delle cassette di pronto soccorso', 'azienda', null, 100),
  ('azienda_permesso_sosta', 'Permesso di sosta parcheggio centro', 'azienda', null, 110),
  ('azienda_antivirus', 'Antivirus dei computer', 'azienda', null, 120),
  ('altro', 'Altro', 'azienda', null, 1000),
  -- personale: ricorrenza_mesi è la validità (dal foglio Fabbisogno formativo)
  ('visita_medica', 'Visita medica', 'personale', null, 10),
  ('patentino_f_gas', 'Patentino F-gas', 'personale', null, 20),
  ('icim', 'ICIM (rinnovo o mantenimento)', 'personale', null, 30),
  ('corso_fer', 'Corso FER', 'personale', null, 40),
  ('corso_generale', 'Formazione generale', 'personale', null, 50),
  ('corso_specifica', 'Formazione specifica', 'personale', 60, 60),
  ('corso_preposto', 'Preposto', 'personale', 24, 70),
  ('corso_rspp', 'RSPP', 'personale', 60, 80),
  ('corso_rls', 'RLS', 'personale', 12, 90),
  ('corso_antincendio_2', 'Antincendio livello 2', 'personale', 60, 100),
  ('corso_primo_soccorso', 'Primo soccorso', 'personale', 36, 110),
  ('corso_lavori_in_quota', 'Lavori in quota', 'personale', 60, 120),
  ('corso_carrelli_elevatori', 'Carrelli elevatori', 'personale', 60, 130),
  ('corso_ple', 'PLE', 'personale', 60, 140),
  ('corso_gru', 'Gru', 'personale', 60, 150),
  ('corso_movimento_terra', 'Macchine movimento terra', 'personale', 60, 160),
  ('corso_pav_pes_pei', 'PAV PES PEI', 'personale', 60, 170),
  ('corso_diisocianati', 'Diisocianati', 'personale', 60, 180);

-- Scadenze: il tipo viene dalla tabella; l'ente
alter table public.scadenze drop constraint scadenze_tipo_check;
alter table public.scadenze
  add constraint scadenze_tipo_fkey foreign key (tipo) references public.tipi_scadenza(codice) on update cascade;
create index scadenze_tipo_idx on public.scadenze (tipo);
alter table public.scadenze add column ente text;
comment on column public.scadenze.ente is 'Chi rilascia, certifica, assicura o fa il controllo.';
comment on table public.scadenze is
  'Scadenze di azienda, mezzi, clienti e attrezzature. Corsi, patentini e visite del personale stanno in personale_documenti; le due fonti si uniscono in v_calendario_scadenze.';

-- Documenti del personale: stessi tipi, ente, descrizione facoltativa
alter table public.personale_documenti drop constraint personale_documenti_tipo_check;
alter table public.personale_documenti
  add constraint personale_documenti_tipo_fkey foreign key (tipo) references public.tipi_scadenza(codice) on update cascade;
create index personale_documenti_tipo_idx on public.personale_documenti (tipo);
alter table public.personale_documenti alter column descrizione drop not null;
alter table public.personale_documenti add column ente text;
alter table public.personale_documenti add constraint personale_documenti_date_check
  check (data_scadenza is null or data_conseguimento is null or data_scadenza >= data_conseguimento);
comment on column public.personale_documenti.tipo is 'Tipo con ambito personale da tipi_scadenza.';
comment on column public.personale_documenti.descrizione is 'Precisazione facoltativa, per esempio il livello o la categoria del patentino.';
comment on column public.personale_documenti.ente is 'Chi ha fatto il corso o rilasciato il documento.';
comment on column public.personale_documenti.data_scadenza is
  'Vuota se non scade. Proposta dalla data di conseguimento più la validità del tipo. Un rinnovo è un documento nuovo: vale il più recente.';

-- Calendario: scadenze aperte e, per il personale, l'ultimo documento di ogni tipo
drop view public.v_calendario_scadenze;
create view public.v_calendario_scadenze with (security_invoker = true) as
select 'scadenza'::text as origine, s.id, s.tipo, t.nome as tipo_nome, t.ambito, s.titolo, s.data_scadenza,
       s.data_scadenza - s.giorni_preavviso as data_avviso, s.ente,
       s.cliente_id, s.lavoro_id, s.mezzo_id, s.attrezzatura_id, null::uuid as personale_id
from public.scadenze s
join public.tipi_scadenza t on t.codice = s.tipo
where not s.fatta
union all
select 'personale', d.id, d.tipo, t.nome, t.ambito,
       coalesce(t.nome || ' (' || d.descrizione || ')', t.nome) || ' - ' || p.nome || coalesce(' ' || p.cognome, ''),
       d.data_scadenza,
       d.data_scadenza - coalesce(d.giorni_preavviso, t.giorni_preavviso, i.giorni_preavviso_predefiniti), d.ente,
       null, null, null, null, d.personale_id
from (
  select pd.*, row_number() over (partition by pd.personale_id, pd.tipo
                                  order by pd.data_conseguimento desc nulls last, pd.creato_il desc) as ordine
  from public.personale_documenti pd
) d
join public.tipi_scadenza t on t.codice = d.tipo
join public.personale p on p.id = d.personale_id
cross join public.impostazioni i
where d.ordine = 1 and d.data_scadenza is not null and p.attivo;
comment on view public.v_calendario_scadenze is
  'Tutte le scadenze aperte: quelle della tabella scadenze e l''ultimo documento di ogni tipo per persona attiva. Per avvisi e calendario.';
grant select on public.v_calendario_scadenze to authenticated;
grant select on public.v_calendario_scadenze to service_role;

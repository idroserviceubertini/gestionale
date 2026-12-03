-- Fase 1, sessione cantieri e interventi, dopo la prima prova.
--
-- 1. Il cliente del lavoro è chi paga: niente cliente finale separato.
-- 2. I link a Drive diventano più di uno, ognuno con il suo titolo (documenti_lavoro, tipo "cartella").
-- 3. Certificazioni e pratiche come specchietto: tipo di impianto o di prodotto (variante) e spunte di cosa
--    c'è per poterle rilasciare (requisiti). Nuova pratica: estensione della garanzia.
--
-- Le colonne tolte non sono lette dal codice pubblicato (versione 0.2.0).

-- 1. Cliente finale --------------------------------------------------------------------------------------

drop index if exists public.lavori_cliente_finale_idx;
alter table public.lavori drop column cliente_finale_id;
comment on column public.lavori.cliente_id is 'Cliente: chi paga il lavoro (privato, azienda o ente).';

-- 2. Link a Drive ----------------------------------------------------------------------------------------

alter table public.documenti_lavoro drop constraint documenti_lavoro_tipo_check;
alter table public.documenti_lavoro add constraint documenti_lavoro_tipo_check check (tipo in
  ('cartella', 'preventivo', 'dichiarazione_conformita', 'foto', 'schema', 'libretto_impianto', 'sicurezza', 'altro'));
alter table public.documenti_lavoro alter column tipo set default 'cartella';
comment on table public.documenti_lavoro is 'Link del lavoro su Google Drive (cartelle e file), ognuno con il suo titolo.';

insert into public.documenti_lavoro (lavoro_id, tipo, titolo, url)
select id, 'cartella', 'Cartella Drive', cartella_drive_url
from public.lavori
where cartella_drive_url is not null;

alter table public.lavori drop column cartella_drive_url;

-- 3. Certificazioni e pratiche ---------------------------------------------------------------------------

alter table public.certificazioni drop constraint certificazioni_tipo_check;
alter table public.certificazioni add constraint certificazioni_tipo_check check (tipo in
  ('dichiarazione_conformita', 'libretto_impianto', 'curmit', 'f_gas', 'estensione_garanzia'));

alter table public.certificazioni
  add column variante text,
  add column requisiti jsonb not null default '{}',
  add constraint certificazioni_variante_check check (
    variante is null
    or (tipo = 'dichiarazione_conformita' and variante in ('idrico', 'elettrico', 'termico', 'condizionamento', 'gas'))
    or (tipo = 'curmit' and variante in ('caldaia', 'pompa_di_calore'))
    or (tipo = 'estensione_garanzia' and variante in ('caldaia', 'condizionatore'))
  ),
  add constraint certificazioni_requisiti_check check (jsonb_typeof(requisiti) = 'object');

comment on table public.certificazioni is
  'Certificazioni e pratiche del lavoro: dichiarazioni di conformità, libretto, CURMIT, F-gas, estensione della garanzia.';
comment on column public.certificazioni.variante is
  'Dichiarazione di conformità: tipo di impianto. CURMIT: caldaia o pompa di calore. Estensione garanzia: caldaia o condizionatore.';
comment on column public.certificazioni.requisiti is
  'Cosa c''è per rilasciarla, come spunte (chiave: true). Solo se l''informazione c''è, non il suo valore. Le voci le definisce l''app.';

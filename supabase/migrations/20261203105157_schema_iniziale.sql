-- =====================================================================
-- Web app gestionale Idroservice: schema iniziale del database
-- Versione 0.2 del 3 dicembre 2026 (fase 1). Destinazione: Supabase (Postgres 15 o superiore).
-- Riferimento: documento mastro, sezione "Struttura del database".
-- Novità della 0.2: permessi dichiarati qui (il progetto non li dà in automatico alle tabelle nuove),
-- funzioni di servizio nello schema "private" (non esposto all'API), estensione pg_trgm nello schema
-- "extensions", indici sulle chiavi esterne, policy scritte per essere valutate una volta per query.
--
-- Convenzioni
-- - Nomi in italiano, minuscolo con trattino basso.
-- - Stati e tipi sono testo con CHECK, non enum: si cambiano con una migrazione semplice,
--   utile finché il prototipo si migliora strada facendo.
-- - Importi in euro IVA esclusa, numeric(12,2); quantità numeric(12,3).
-- - Tariffa oraria e prezzi di vendita si copiano sulla riga quando la si registra:
--   se domani cambiano, i consuntivi già registrati restano quelli.
-- - La giacenza non si salva: si calcola da movimenti di magazzino e bolle.
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- 0. Utilità. Lo schema "private" non è esposto all'API: le sue funzioni
-- si usano nelle regole di sicurezza ma non si possono chiamare dall'esterno.
-- ---------------------------------------------------------------------
create schema if not exists private;

create or replace function private.imposta_aggiornato_il()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.aggiornato_il := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 1. Accesso e impostazioni (modulo 1)
-- ---------------------------------------------------------------------
create table public.profili (
  id            uuid primary key references auth.users(id) on delete cascade,
  ruolo         text not null default 'ufficio' check (ruolo in ('ufficio', 'magazzino')),
  nome          text not null,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);
comment on table public.profili is
  'ufficio = accesso unico di amministrazione e titolare; magazzino = terminale Zebra TC22 con permessi limitati.';

create or replace function private.ruolo_corrente()
returns text language sql stable security definer set search_path = '' as $$
  select ruolo from public.profili where id = (select auth.uid())
$$;

create table public.impostazioni (
  id                           boolean primary key default true check (id),
  tariffa_oraria               numeric(10,2) not null default 40.00,
  ricarico_predefinito         numeric(6,2) check (ricarico_predefinito >= 0),  -- percentuale, da decidere
  fonte_materiali              text not null default 'rapportino'
                               check (fonte_materiali in ('rapportino', 'magazzino')),
  giorni_preavviso_predefiniti integer not null default 30 check (giorni_preavviso_predefiniti >= 0),
  aggiornato_il                timestamptz not null default now()
);
comment on column public.impostazioni.fonte_materiali is
  'rapportino: fanno fede i materiali scritti sul rapportino (fase 2). magazzino: fanno fede uscite e rientri del TC22 più le bolle consegnate in cantiere (dalla fase 3); i materiali del rapportino servono a segnalare le differenze.';
insert into public.impostazioni (id) values (true);

create table public.campi_personalizzati (
  id            uuid primary key default gen_random_uuid(),
  entita        text not null check (entita in ('lavori', 'clienti')),
  chiave        text not null check (chiave ~ '^[a-z][a-z0-9_]*$'),
  etichetta     text not null,
  tipo          text not null check (tipo in ('testo', 'numero', 'data', 'si_no', 'scelta')),
  opzioni       text[],
  ordine        integer not null default 0,
  attivo        boolean not null default true,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  unique (entita, chiave),
  check (tipo <> 'scelta' or opzioni is not null)
);
comment on table public.campi_personalizzati is
  'Definizione dei campi creati dall''amministrazione; i valori stanno nella colonna campi_extra della tabella indicata.';

-- ---------------------------------------------------------------------
-- 2. Clienti (modulo 2)
-- ---------------------------------------------------------------------
create table public.clienti (
  id              uuid primary key default gen_random_uuid(),
  categoria       text not null check (categoria in
                    ('privato', 'azienda_collaboratrice', 'azienda_finale', 'amministratore_condominio')),
  denominazione   text not null,  -- cognome e nome per i privati, ragione sociale per le aziende
  partita_iva     text,
  codice_fiscale  text,
  indirizzo       text,
  cap             text,
  comune          text,
  provincia       text,
  telefono        text,
  email           text,
  pec             text,
  referente       text,
  note            text,
  campi_extra     jsonb not null default '{}',
  codice_esterno  text unique,    -- codice Levante, per l'import della fase 5
  archiviato      boolean not null default false,
  creato_il       timestamptz not null default now(),
  aggiornato_il   timestamptz not null default now()
);
create index clienti_denominazione_trgm on public.clienti using gin (denominazione extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------
-- 3. Personale (modulo 6)
-- ---------------------------------------------------------------------
create table public.personale (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null,
  cognome         text,
  interno         boolean not null default true,  -- i tecnici esterni non registrano ore
  qualifica       text,
  telefono        text,
  email           text,
  attivo          boolean not null default true,
  note            text,
  codice_esterno  text unique,
  creato_il       timestamptz not null default now(),
  aggiornato_il   timestamptz not null default now()
);

create table public.personale_alias (
  alias         text primary key check (alias = lower(btrim(alias)) and alias <> ''),
  personale_id  uuid not null references public.personale(id) on delete cascade
);
comment on table public.personale_alias is 'Soprannomi scritti sui rapportini (Manu, Ste, Nico...), in minuscolo e unici.';

create table public.personale_documenti (
  id                  uuid primary key default gen_random_uuid(),
  personale_id        uuid not null references public.personale(id) on delete cascade,
  tipo                text not null check (tipo in ('qualifica', 'patentino', 'corso_sicurezza', 'visita_medica')),
  descrizione         text not null,
  data_conseguimento  date,
  data_scadenza       date,
  giorni_preavviso    integer check (giorni_preavviso >= 0),
  file_url            text,
  note                text,
  creato_il           timestamptz not null default now(),
  aggiornato_il       timestamptz not null default now()
);
comment on table public.personale_documenti is
  'Per le visite mediche si registrano solo date e scadenze, nessun dato sanitario.';

create table public.dpi_consegnati (
  id             uuid primary key default gen_random_uuid(),
  personale_id   uuid not null references public.personale(id) on delete cascade,
  dpi            text not null,
  quantita       integer not null default 1 check (quantita > 0),
  data_consegna  date not null,
  note           text,
  creato_il      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Cantieri e interventi (modulo 3)
-- Una sola tabella: hanno gli stessi dati e lo stesso ciclo, cambia solo il tipo.
-- ---------------------------------------------------------------------
create table public.lavori (
  id                  uuid primary key default gen_random_uuid(),
  numero              bigint generated always as identity unique,
  tipo                text not null check (tipo in ('cantiere', 'intervento')),
  titolo              text not null,
  cliente_id          uuid not null references public.clienti(id),  -- committente
  indirizzo           text,   -- luogo dei lavori, separato dall'indirizzo del committente
  comune              text,
  provincia           text,
  stato               text not null check (stato in
                        ('sopralluogo', 'preventivo', 'accettato', 'in_corso', 'sospeso', 'chiuso', 'fatturato', 'incassato')),
  modalita            text not null default 'ore_materiali' check (modalita in ('ore_materiali', 'a_corpo')),
  importo_preventivo  numeric(12,2) check (importo_preventivo >= 0),
  data_inizio         date,
  data_fine           date,
  cartella_drive_url  text,
  descrizione         text,
  note                text,
  campi_extra         jsonb not null default '{}',
  creato_il           timestamptz not null default now(),
  aggiornato_il       timestamptz not null default now(),
  check (modalita <> 'a_corpo' or stato in ('sopralluogo', 'preventivo') or importo_preventivo is not null),
  check (data_fine is null or data_inizio is null or data_fine >= data_inizio)
);
create index lavori_cliente_idx on public.lavori (cliente_id);
create index lavori_stato_idx on public.lavori (stato);
create index lavori_indirizzo_trgm on public.lavori using gin (indirizzo extensions.gin_trgm_ops);

-- ---------------------------------------------------------------------
-- 5. Fatture e incassi (modulo 9). Le fatture si emettono altrove: qui c'è solo il registro.
-- Una fattura può coprire più lavori (es. più interventi dello stesso cliente).
-- ---------------------------------------------------------------------
create table public.fatture (
  id             uuid primary key default gen_random_uuid(),
  cliente_id     uuid not null references public.clienti(id),
  tipo           text not null check (tipo in ('acconto', 'saldo')),
  numero         text not null,
  data           date not null,
  imponibile     numeric(12,2) not null check (imponibile >= 0),  -- confrontabile con il consuntivo, IVA esclusa
  totale         numeric(12,2) check (totale >= 0),               -- IVA inclusa, facoltativo
  incassata      boolean not null default false,
  data_incasso   date,
  note           text,
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now(),
  check (data_incasso is null or incassata)
);
create unique index fatture_numero_anno on public.fatture (numero, (extract(year from data)));

create table public.fatture_lavori (
  fattura_id  uuid not null references public.fatture(id) on delete cascade,
  lavoro_id   uuid not null references public.lavori(id),
  imponibile  numeric(12,2) not null check (imponibile >= 0),
  primary key (fattura_id, lavoro_id)
);

-- ---------------------------------------------------------------------
-- 6. Rapportini e ore (moduli 4 e 5)
-- ---------------------------------------------------------------------
create table public.rapportini (
  id                     uuid primary key default gen_random_uuid(),
  numero                 bigint generated always as identity unique,
  stato                  text not null default 'da_verificare'
                         check (stato in ('da_verificare', 'registrato', 'fatturato')),
  lavoro_id              uuid references public.lavori(id),
  data                   date,
  descrizione            text,
  esito                  text check (esito in ('concluso', 'da_ripassare')),
  ripasso_fatto          boolean not null default false,
  materiale_da_ordinare  text,
  matricola_impianto     text,
  note                   text,
  foto_path              text,   -- file nell'archivio dell'app (bucket "rapportini")
  cliente_scritto        text,   -- come scritto sul foglio, per la verifica
  indirizzo_scritto      text,
  lettura_ia             jsonb,  -- risposta completa dell'IA, per controlli e miglioramenti
  fattura_id             uuid references public.fatture(id),
  verificato_il          timestamptz,
  creato_il              timestamptz not null default now(),
  aggiornato_il          timestamptz not null default now(),
  check (stato = 'da_verificare' or (lavoro_id is not null and data is not null)),
  check (stato <> 'fatturato' or fattura_id is not null)
);
comment on table public.rapportini is
  'Nessun rapportino resta senza cantiere o intervento: il lavoro può mancare solo finché è da verificare.';
create index rapportini_lavoro_idx on public.rapportini (lavoro_id);
create index rapportini_stato_idx on public.rapportini (stato);

create table public.ore (
  id              uuid primary key default gen_random_uuid(),
  personale_id    uuid not null references public.personale(id),
  data            date not null,
  tipo            text not null check (tipo in ('lavoro', 'magazzino', 'ufficio', 'altro')),
  lavoro_id       uuid references public.lavori(id),
  rapportino_id   uuid references public.rapportini(id) on delete cascade,
  entrata         time not null,
  inizio_pausa    time,
  fine_pausa      time,
  uscita          time not null,
  ore             numeric(5,2) generated always as (
                    round((extract(epoch from (uscita - entrata))
                           - coalesce(extract(epoch from (fine_pausa - inizio_pausa)), 0)) / 3600.0, 2)
                  ) stored,
  tariffa_oraria  numeric(10,2),  -- copiata alla registrazione; vuota per le attività interne
  descrizione     text,
  creato_il       timestamptz not null default now(),
  aggiornato_il   timestamptz not null default now(),
  check (uscita > entrata),
  check ((inizio_pausa is null) = (fine_pausa is null)),
  check (inizio_pausa is null or (inizio_pausa >= entrata and fine_pausa > inizio_pausa and fine_pausa <= uscita)),
  check ((tipo = 'lavoro') = (lavoro_id is not null)),
  check (tipo <> 'lavoro' or tariffa_oraria is not null)
);
comment on table public.ore is
  'Una riga per operaio e fascia oraria: ore di lavoro (fatturabili) e attività interne come magazzino e ufficio (non fatturate).';
create index ore_lavoro_idx on public.ore (lavoro_id);
create index ore_personale_data_idx on public.ore (personale_id, data);

create table public.fornitori (
  id              uuid primary key default gen_random_uuid(),
  denominazione   text not null,
  partita_iva     text,
  telefono        text,
  email           text,
  note            text,
  codice_esterno  text unique,
  creato_il       timestamptz not null default now(),
  aggiornato_il   timestamptz not null default now()
);

create table public.articoli (
  id                    uuid primary key default gen_random_uuid(),
  codice                text not null unique,  -- codice dell'etichetta interna letta dal TC22
  descrizione           text not null,
  unita_misura          text not null default 'pz',
  costo_acquisto        numeric(12,4) check (costo_acquisto >= 0),  -- costo di partenza (import), usato finché non ci sono bolle
  ricarico_percentuale  numeric(6,2) check (ricarico_percentuale >= 0),  -- vuoto = ricarico predefinito
  attivo                boolean not null default true,
  note                  text,
  codice_esterno        text unique,
  creato_il             timestamptz not null default now(),
  aggiornato_il         timestamptz not null default now()
);
create index articoli_descrizione_trgm on public.articoli using gin (descrizione extensions.gin_trgm_ops);

create table public.rapportini_materiali (
  id               uuid primary key default gen_random_uuid(),
  rapportino_id    uuid not null references public.rapportini(id) on delete cascade,
  articolo_id      uuid references public.articoli(id),  -- vuoto = voce libera
  descrizione      text not null,
  quantita         numeric(12,3) not null check (quantita > 0),
  prezzo_unitario  numeric(12,4) not null check (prezzo_unitario >= 0),  -- prezzo di vendita copiato, o scritto a mano per le voci libere
  importo          numeric(12,2) generated always as (round(quantita * prezzo_unitario, 2)) stored,
  importo_scritto  numeric(12,2),  -- importo come scritto sul foglio, solo per la verifica
  creato_il        timestamptz not null default now()
);

create table public.voci_extra (
  id             uuid primary key default gen_random_uuid(),
  lavoro_id      uuid not null references public.lavori(id),
  rapportino_id  uuid references public.rapportini(id) on delete set null,
  data           date not null default current_date,
  descrizione    text not null,
  importo        numeric(12,2) not null,
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now()
);
create index voci_extra_lavoro_idx on public.voci_extra (lavoro_id);

-- ---------------------------------------------------------------------
-- 7. Magazzino e bolle (modulo 7)
-- ---------------------------------------------------------------------
create table public.bolle (
  id             uuid primary key default gen_random_uuid(),
  fornitore_id   uuid not null references public.fornitori(id),
  numero         text not null,
  data           date not null,
  destinazione   text not null check (destinazione in ('magazzino', 'lavoro')),
  lavoro_id      uuid references public.lavori(id),
  file_path      text,
  note           text,
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now(),
  unique (fornitore_id, numero, data),
  check ((destinazione = 'lavoro') = (lavoro_id is not null))
);

create table public.bolle_righe (
  id                       uuid primary key default gen_random_uuid(),
  bolla_id                 uuid not null references public.bolle(id) on delete cascade,
  articolo_id              uuid references public.articoli(id),  -- vuoto = voce libera, non entra in giacenza
  descrizione              text not null,
  quantita                 numeric(12,3) not null check (quantita > 0),
  costo_unitario           numeric(12,4) not null check (costo_unitario >= 0),
  prezzo_vendita_unitario  numeric(12,4) check (prezzo_vendita_unitario >= 0),  -- copiato alla registrazione, per le bolle in cantiere
  creato_il                timestamptz not null default now()
);
create index bolle_righe_articolo_idx on public.bolle_righe (articolo_id);

create table public.movimenti_magazzino (
  id                       uuid primary key default gen_random_uuid(),
  avvenuto_il              timestamptz not null default now(),
  tipo                     text not null check (tipo in ('uscita', 'rientro', 'rettifica')),
  articolo_id              uuid not null references public.articoli(id),
  quantita                 numeric(12,3) not null,  -- variazione della giacenza: negativa in uscita, positiva al rientro
  lavoro_id                uuid references public.lavori(id),
  personale_id             uuid references public.personale(id),
  prezzo_vendita_unitario  numeric(12,4) check (prezzo_vendita_unitario >= 0),  -- copiato all'uscita
  note                     text,
  creato_il                timestamptz not null default now(),
  check (case tipo when 'uscita' then quantita < 0 when 'rientro' then quantita > 0 else quantita <> 0 end),
  check (tipo = 'rettifica' or (lavoro_id is not null and prezzo_vendita_unitario is not null))
);
comment on table public.movimenti_magazzino is
  'Uscite e rientri per lavoro dal TC22; rettifiche per inventario iniziale e periodico. I carichi da bolla stanno in bolle_righe.';
create index movimenti_articolo_idx on public.movimenti_magazzino (articolo_id);
create index movimenti_lavoro_idx on public.movimenti_magazzino (lavoro_id);

-- ---------------------------------------------------------------------
-- 8. Attrezzature e mezzi (modulo 8)
-- ---------------------------------------------------------------------
create table public.attrezzature (
  id             uuid primary key default gen_random_uuid(),
  codice         text unique,
  descrizione    text not null,
  numero_serie   text,
  attiva         boolean not null default true,
  note           text,
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now()
);

create table public.prestiti_attrezzature (
  id               uuid primary key default gen_random_uuid(),
  attrezzatura_id  uuid not null references public.attrezzature(id),
  personale_id     uuid not null references public.personale(id),
  lavoro_id        uuid references public.lavori(id),
  preso_il         timestamptz not null default now(),
  riportato_il     timestamptz,
  note             text,
  check (riportato_il is null or riportato_il >= preso_il)
);
create unique index prestiti_aperti_unici on public.prestiti_attrezzature (attrezzatura_id) where riportato_il is null;

create table public.mezzi (
  id             uuid primary key default gen_random_uuid(),
  targa          text not null unique,
  descrizione    text,
  attivo         boolean not null default true,
  note           text,
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 9. Certificazioni, documenti, scadenze (moduli 10, 11, 12)
-- ---------------------------------------------------------------------
create table public.certificazioni (
  id             uuid primary key default gen_random_uuid(),
  lavoro_id      uuid not null references public.lavori(id) on delete cascade,
  tipo           text not null check (tipo in ('dichiarazione_conformita', 'f_gas', 'curmit')),
  stato          text not null default 'da_fare' check (stato in ('da_fare', 'fatta', 'consegnata')),
  data           date,
  file_url       text,
  note           text,
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now()
);

create table public.documenti_lavoro (
  id          uuid primary key default gen_random_uuid(),
  lavoro_id   uuid not null references public.lavori(id) on delete cascade,
  tipo        text not null check (tipo in
                ('preventivo', 'dichiarazione_conformita', 'foto', 'schema', 'libretto_impianto', 'sicurezza', 'altro')),
  titolo      text not null,
  url         text not null,  -- link al file su Google Drive o Google Docs
  uso_social  boolean not null default false,
  creato_il   timestamptz not null default now()
);

create table public.scadenze (
  id                uuid primary key default gen_random_uuid(),
  tipo              text not null check (tipo in
                      ('manutenzione_cliente', 'controllo_f_gas', 'contratto_manutenzione', 'mezzo_tagliando',
                       'mezzo_gomme', 'mezzo_assicurazione', 'taratura_strumento', 'garanzia', 'altro')),
  titolo            text not null,
  data_scadenza     date not null,
  giorni_preavviso  integer not null default 30 check (giorni_preavviso >= 0),
  ricorrenza_mesi   integer check (ricorrenza_mesi > 0),
  cliente_id        uuid references public.clienti(id),
  lavoro_id         uuid references public.lavori(id),
  mezzo_id          uuid references public.mezzi(id),
  attrezzatura_id   uuid references public.attrezzature(id),
  fatta             boolean not null default false,
  fatta_il          date,
  avviso_inviato_il timestamptz,
  note              text,
  creato_il         timestamptz not null default now(),
  aggiornato_il     timestamptz not null default now()
);
comment on table public.scadenze is
  'Patentini, corsi e visite stanno in personale_documenti e confluiscono nella vista v_calendario_scadenze.';

-- ---------------------------------------------------------------------
-- 10. Viste di lavoro
-- ---------------------------------------------------------------------

-- Articoli con costo medio tra i fornitori (ultimo prezzo di ciascuno), ricarico, prezzo di vendita e giacenza.
create view public.v_articoli with (security_invoker = true) as
with ultimi_prezzi as (
  select distinct on (r.articolo_id, b.fornitore_id) r.articolo_id, b.fornitore_id, r.costo_unitario
  from public.bolle_righe r
  join public.bolle b on b.id = r.bolla_id
  where r.articolo_id is not null
  order by r.articolo_id, b.fornitore_id, b.data desc, r.creato_il desc
),
costi as (
  select articolo_id, avg(costo_unitario) as costo_medio, count(*) as fornitori
  from ultimi_prezzi group by articolo_id
),
giacenze as (
  select articolo_id, sum(quantita) as giacenza from (
    select articolo_id, quantita from public.movimenti_magazzino
    union all
    select r.articolo_id, r.quantita
    from public.bolle_righe r join public.bolle b on b.id = r.bolla_id
    where b.destinazione = 'magazzino' and r.articolo_id is not null
  ) m group by articolo_id
)
select a.id, a.codice, a.descrizione, a.unita_misura, a.attivo,
       round(coalesce(c.costo_medio, a.costo_acquisto), 4) as costo_medio,
       coalesce(c.fornitori, 0) as fornitori_con_prezzo,
       coalesce(a.ricarico_percentuale, i.ricarico_predefinito) as ricarico_percentuale,
       round(coalesce(c.costo_medio, a.costo_acquisto)
             * (1 + coalesce(a.ricarico_percentuale, i.ricarico_predefinito) / 100), 2) as prezzo_vendita,
       coalesce(g.giacenza, 0) as giacenza
from public.articoli a
cross join public.impostazioni i
left join costi c on c.articolo_id = a.id
left join giacenze g on g.articolo_id = a.id;

-- Materiali per lavoro da tutte e tre le fonti; l'impostazione fonte_materiali decide quale fa fede.
create view public.v_materiali_lavoro with (security_invoker = true) as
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
where mv.tipo in ('uscita', 'rientro')
union all
select 'bolla', b.lavoro_id, b.data, br.articolo_id, br.descrizione,
       br.quantita, br.prezzo_vendita_unitario, round(br.quantita * br.prezzo_vendita_unitario, 2)
from public.bolle_righe br
join public.bolle b on b.id = br.bolla_id
where b.destinazione = 'lavoro';

-- Consuntivo per lavoro: il cuore della vista "da fatturare".
create view public.v_lavori_consuntivo with (security_invoker = true) as
with
o as (
  select lavoro_id, sum(ore) as ore, sum(round(ore * tariffa_oraria, 2)) as valore_ore
  from public.ore where tipo = 'lavoro' group by lavoro_id
),
m as (
  select lavoro_id,
         sum(importo) filter (where fonte = 'rapportino') as da_rapportini,
         sum(importo) filter (where fonte in ('magazzino', 'bolla')) as da_magazzino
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
         coalesce(case i.fonte_materiali when 'rapportino' then m.da_rapportini else m.da_magazzino end, 0) as valore_materiali,
         coalesce(m.da_rapportini, 0) as materiali_da_rapportini,
         coalesce(m.da_magazzino, 0) as materiali_da_magazzino,
         coalesce(e.valore_extra, 0) as valore_extra,
         coalesce(f.fatturato, 0) as fatturato,
         coalesce(f.incassato, 0) as incassato
  from public.lavori l
  cross join public.impostazioni i
  left join o on o.lavoro_id = l.id
  left join m on m.lavoro_id = l.id
  left join e on e.lavoro_id = l.id
  left join f on f.lavoro_id = l.id
)
select base.*,
       valore_ore + valore_materiali + valore_extra as consuntivo,
       case modalita when 'a_corpo' then coalesce(importo_preventivo, 0) + valore_extra
                     else valore_ore + valore_materiali + valore_extra end as valore_da_fatturare,
       case modalita when 'a_corpo' then coalesce(importo_preventivo, 0) + valore_extra
                     else valore_ore + valore_materiali + valore_extra end - fatturato as residuo_da_fatturare,
       case when modalita = 'a_corpo' then valore_ore + valore_materiali - coalesce(importo_preventivo, 0) end
         as scostamento_dal_preventivo
from base;

create view public.v_da_fatturare with (security_invoker = true) as
select * from public.v_lavori_consuntivo
where residuo_da_fatturare > 0 and stato not in ('sopralluogo', 'preventivo');

-- Ore per operaio e giornata, base dell'export mensile per il consulente paghe.
create view public.v_ore_giornaliere with (security_invoker = true) as
select o.personale_id, p.cognome, p.nome, o.data,
       min(o.entrata) as prima_entrata,
       max(o.uscita) as ultima_uscita,
       sum(o.ore) as ore_totali,
       coalesce(sum(o.ore) filter (where o.tipo = 'lavoro'), 0) as ore_lavori,
       coalesce(sum(o.ore) filter (where o.tipo <> 'lavoro'), 0) as ore_interne
from public.ore o
join public.personale p on p.id = o.personale_id
group by o.personale_id, p.cognome, p.nome, o.data;

create view public.v_certificazioni_da_fare with (security_invoker = true) as
select c.*, l.numero as lavoro_numero, l.titolo as lavoro_titolo, l.stato as lavoro_stato, l.cliente_id
from public.certificazioni c
join public.lavori l on l.id = c.lavoro_id
where c.stato <> 'consegnata';

create view public.v_da_ripassare with (security_invoker = true) as
select r.id, r.numero, r.data, r.lavoro_id, r.descrizione, r.note
from public.rapportini r
where r.esito = 'da_ripassare' and not r.ripasso_fatto and r.stato <> 'da_verificare';

create view public.v_calendario_scadenze with (security_invoker = true) as
select 'scadenza'::text as origine, s.id, s.tipo, s.titolo, s.data_scadenza,
       s.data_scadenza - s.giorni_preavviso as data_avviso,
       s.cliente_id, s.lavoro_id, s.mezzo_id, s.attrezzatura_id, null::uuid as personale_id
from public.scadenze s
where not s.fatta
union all
select 'personale', d.id, d.tipo, d.descrizione || ' - ' || p.nome || coalesce(' ' || p.cognome, ''), d.data_scadenza,
       d.data_scadenza - coalesce(d.giorni_preavviso, i.giorni_preavviso_predefiniti),
       null, null, null, null, d.personale_id
from public.personale_documenti d
join public.personale p on p.id = d.personale_id
cross join public.impostazioni i
where d.data_scadenza is not null and p.attivo;

-- ---------------------------------------------------------------------
-- 11. Aggiornamento automatico di aggiornato_il
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'aggiornato_il' and tb.table_type = 'BASE TABLE'
  loop
    execute format('create trigger %I before update on public.%I for each row execute function private.imposta_aggiornato_il()',
                   t || '_aggiornato_il', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 12. Sicurezza: Row Level Security su tutte le tabelle
-- Ufficio: tutto. Magazzino (TC22): legge articoli, lavori aperti, personale e attrezzature;
-- scrive solo uscite, rientri e prestiti di attrezzature.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  for t in
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy ufficio_tutto on public.%I for all to authenticated '
                   'using ((select private.ruolo_corrente()) = ''ufficio'') '
                   'with check ((select private.ruolo_corrente()) = ''ufficio'')', t);
  end loop;
end $$;

create policy profilo_proprio on public.profili for select to authenticated using (id = (select auth.uid()));

create policy magazzino_legge on public.articoli for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino' and attivo);
create policy magazzino_legge on public.lavori for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino' and stato in ('accettato', 'in_corso'));
create policy magazzino_legge on public.personale for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino' and attivo and interno);
create policy magazzino_legge on public.personale_alias for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');
create policy magazzino_legge on public.attrezzature for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino' and attiva);
create policy magazzino_legge on public.prestiti_attrezzature for select to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino');
create policy magazzino_registra on public.movimenti_magazzino for insert to authenticated
  with check ((select private.ruolo_corrente()) = 'magazzino' and tipo in ('uscita', 'rientro'));
create policy magazzino_presta on public.prestiti_attrezzature for insert to authenticated
  with check ((select private.ruolo_corrente()) = 'magazzino');
create policy magazzino_restituisce on public.prestiti_attrezzature for update to authenticated
  using ((select private.ruolo_corrente()) = 'magazzino' and riportato_il is null)
  with check ((select private.ruolo_corrente()) = 'magazzino');

-- ---------------------------------------------------------------------
-- 13. Archivio file per le foto dei rapportini (solo su Supabase)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public) values ('rapportini', 'rapportini', false)
      on conflict (id) do nothing;
    execute 'create policy rapportini_ufficio on storage.objects for all to authenticated '
            'using (bucket_id = ''rapportini'' and (select private.ruolo_corrente()) = ''ufficio'') '
            'with check (bucket_id = ''rapportini'' and (select private.ruolo_corrente()) = ''ufficio'')';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 14. Indici sulle chiavi esterne non ancora coperte
-- ---------------------------------------------------------------------
create index personale_alias_personale_idx on public.personale_alias (personale_id);
create index personale_documenti_personale_idx on public.personale_documenti (personale_id);
create index dpi_consegnati_personale_idx on public.dpi_consegnati (personale_id);
create index fatture_cliente_idx on public.fatture (cliente_id);
create index fatture_lavori_lavoro_idx on public.fatture_lavori (lavoro_id);
create index rapportini_fattura_idx on public.rapportini (fattura_id);
create index ore_rapportino_idx on public.ore (rapportino_id);
create index rapportini_materiali_rapportino_idx on public.rapportini_materiali (rapportino_id);
create index rapportini_materiali_articolo_idx on public.rapportini_materiali (articolo_id);
create index voci_extra_rapportino_idx on public.voci_extra (rapportino_id);
create index bolle_lavoro_idx on public.bolle (lavoro_id);
create index bolle_righe_bolla_idx on public.bolle_righe (bolla_id);
create index movimenti_personale_idx on public.movimenti_magazzino (personale_id);
create index prestiti_personale_idx on public.prestiti_attrezzature (personale_id);
create index prestiti_lavoro_idx on public.prestiti_attrezzature (lavoro_id);
create index certificazioni_lavoro_idx on public.certificazioni (lavoro_id);
create index documenti_lavoro_lavoro_idx on public.documenti_lavoro (lavoro_id);
create index scadenze_cliente_idx on public.scadenze (cliente_id);
create index scadenze_lavoro_idx on public.scadenze (lavoro_id);
create index scadenze_mezzo_idx on public.scadenze (mezzo_id);
create index scadenze_attrezzatura_idx on public.scadenze (attrezzatura_id);

-- ---------------------------------------------------------------------
-- 15. Permessi. Il progetto non dà permessi automatici alle tabelle nuove:
-- li diamo qui agli utenti con login (le regole RLS decidono le righe)
-- e al ruolo di servizio usato dalle funzioni lato server. Nessun permesso
-- agli utenti senza login. Ogni migrazione futura che crea tabelle o viste
-- deve ripetere questo blocco per i propri oggetti.
-- ---------------------------------------------------------------------
grant usage on schema private to authenticated, service_role;
revoke all on all functions in schema private from public;
grant execute on function private.ruolo_corrente() to authenticated, service_role;

do $$
declare r record;
begin
  for r in
    select table_name, table_type from information_schema.tables where table_schema = 'public'
  loop
    if r.table_type = 'BASE TABLE' then
      execute format('grant select, insert, update, delete on public.%I to authenticated', r.table_name);
      execute format('grant all on public.%I to service_role', r.table_name);
    else
      execute format('grant select on public.%I to authenticated, service_role', r.table_name);
    end if;
  end loop;
end $$;

grant usage, select on all sequences in schema public to authenticated, service_role;

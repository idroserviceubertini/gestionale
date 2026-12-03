-- Fase 1, sessione cantieri e interventi.
--
-- 1. Numerazione per anno, per esempio 2026/001: un solo contatore per cantieri e interventi, che riparte
--    ogni anno; almeno 3 cifre, di più se servono (2026/1250). Il numero si assegna alla creazione e non
--    cambia più. La colonna numero resta finché il codice già pubblicato la legge: si toglie più avanti.
-- 2. Nomi del lavoro come li scrivono gli operai sui rapportini, per riconoscerlo alla lettura.
-- 3. Cliente finale, quando chi paga è un'azienda collaboratrice e il lavoro si fa per un suo cliente.
-- 4. Un lavoro a preventivo senza importo non è più rifiutato: l'app lo segnala tra i controlli.
-- 5. Libretto di impianto tra le certificazioni.

-- 1. Numerazione --------------------------------------------------------------------------------------

create table private.contatori_lavori (
  anno    smallint primary key,
  ultimo  integer not null check (ultimo >= 0)
);
comment on table private.contatori_lavori is
  'Ultimo progressivo assegnato ai lavori di ogni anno. Lo aggiorna solo il trigger lavori_numero.';
revoke all on private.contatori_lavori from public, anon, authenticated;

alter table public.lavori
  add column anno smallint,
  add column progressivo integer,
  add column codice text generated always as (
    anno::text || '/' || lpad(progressivo::text, greatest(3, length(progressivo::text)), '0')
  ) stored;

-- Anno: quello della data di inizio se c'è già alla creazione, altrimenti l'anno corrente in Italia.
-- Il contatore si aggiorna con una sola istruzione, quindi due lavori creati insieme non prendono lo stesso numero.
create function private.assegna_numero_lavoro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.anno := extract(year from coalesce(new.data_inizio, (now() at time zone 'Europe/Rome')::date))::smallint;
    insert into private.contatori_lavori as c (anno, ultimo)
    values (new.anno, 1)
    on conflict (anno) do update set ultimo = c.ultimo + 1
    returning c.ultimo into new.progressivo;
  else
    new.anno := old.anno;
    new.progressivo := old.progressivo;
  end if;
  return new;
end;
$$;
revoke all on function private.assegna_numero_lavoro() from public, anon, authenticated;

create trigger lavori_numero
  before insert or update on public.lavori
  for each row execute function private.assegna_numero_lavoro();

alter table public.lavori
  alter column anno set not null,
  alter column progressivo set not null;
create unique index lavori_anno_progressivo on public.lavori (anno, progressivo);

comment on column public.lavori.numero is
  'Vecchio numero progressivo unico. Sostituito da anno e progressivo (colonna codice): da togliere quando il codice non lo legge più.';
comment on column public.lavori.anno is 'Anno della numerazione: data di inizio alla creazione, altrimenti anno di creazione.';
comment on column public.lavori.progressivo is 'Progressivo nell''anno, comune a cantieri e interventi. Lo assegna il trigger lavori_numero.';
comment on column public.lavori.codice is 'Numero del lavoro come si mostra: anno/progressivo, per esempio 2026/007.';

-- 2. Nomi usati sui rapportini ------------------------------------------------------------------------

alter table public.lavori add column nomi_rapportini text[] not null default '{}';
comment on column public.lavori.nomi_rapportini is
  'Come gli operai scrivono cliente o luogo sui rapportini (es. "Serena (Edil 2)"): aiutano a riconoscere il lavoro.';

-- 3. Cliente finale -----------------------------------------------------------------------------------

alter table public.lavori add column cliente_finale_id uuid references public.clienti(id);
create index lavori_cliente_finale_idx on public.lavori (cliente_finale_id);
comment on column public.lavori.cliente_id is 'Committente: chi paga il lavoro.';
comment on column public.lavori.cliente_finale_id is
  'Cliente presso cui si lavora, quando è diverso dal committente (per esempio il privato di un''azienda collaboratrice).';

-- 4. Preventivo senza importo: avviso nell'app, non più errore ---------------------------------------

alter table public.lavori drop constraint lavori_check;
comment on column public.lavori.modalita is
  'a_corpo: a preventivo, si fattura l''importo del preventivo più gli extra. ore_materiali: a consuntivo, ore e materiali voce per voce.';

-- 5. Libretto di impianto -----------------------------------------------------------------------------

alter table public.certificazioni drop constraint certificazioni_tipo_check;
alter table public.certificazioni add constraint certificazioni_tipo_check
  check (tipo in ('dichiarazione_conformita', 'libretto_impianto', 'f_gas', 'curmit'));

-- Fase 4, blocco 3: avvisi delle scadenze via email con Resend.
-- Impostazioni degli avvisi; ogni ora pg_cron chiama la Edge Function avvisi-scadenze, che decide se è il momento di mandare
-- la mail (ora e frequenza delle Impostazioni) e la manda solo se c'è qualcosa da guardare.
-- La chiamata porta un gettone generato qui e mai mostrato: la funzione lo controlla con token_avvisi_valido.
-- La chiave di Resend sta nel segreto RESEND_API_KEY delle Edge Functions, mai nel repository.

alter table public.impostazioni
  add column avvisi_attivi boolean not null default false,
  add column avvisi_destinatari text not null default 'idroservicesrlubertini@gmail.com',
  add column avvisi_ogni_giorni integer not null default 1 check (avvisi_ogni_giorni between 1 and 31),
  add column avvisi_ora integer not null default 7 check (avvisi_ora between 0 and 23),
  add column avvisi_mittente text,
  add column avvisi_ultimo_invio timestamptz,
  add column avvisi_ultimo_esito text;

comment on column public.impostazioni.avvisi_attivi is 'Se vero, la mail delle scadenze parte da sola.';
comment on column public.impostazioni.avvisi_destinatari is 'Indirizzi della mail delle scadenze, separati da virgola.';
comment on column public.impostazioni.avvisi_ogni_giorni is 'Ogni quanti giorni parte la mail: 1 ogni giorno, 7 una volta a settimana.';
comment on column public.impostazioni.avvisi_ora is 'Da che ora (ora italiana) parte la mail nel giorno in cui tocca.';
comment on column public.impostazioni.avvisi_mittente is 'Mittente, per esempio Gestionale <avvisi@dominio.it> con il dominio verificato in Resend. Vuoto: indirizzo di prova di Resend.';
comment on column public.impostazioni.avvisi_ultimo_invio is 'Ultima mail programmata mandata (le prove non contano).';
comment on column public.impostazioni.avvisi_ultimo_esito is 'Esito dell''ultimo invio o dell''ultima prova, da mostrare nelle Impostazioni.';

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create table private.avvisi_gettone (
  id boolean primary key default true check (id),
  gettone text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
insert into private.avvisi_gettone default values;
alter table private.avvisi_gettone enable row level security;
revoke all on private.avvisi_gettone from public, anon, authenticated;

create function public.token_avvisi_valido(gettone text)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (select 1 from private.avvisi_gettone g where g.gettone = token_avvisi_valido.gettone)
$$;
revoke execute on function public.token_avvisi_valido(text) from public, anon, authenticated;
grant execute on function public.token_avvisi_valido(text) to service_role;

create function private.chiama_avvisi_scadenze()
returns bigint
language sql
security definer
set search_path to ''
as $$
  select net.http_post(
    url := 'https://sdclptqtaxwvmwtcmutn.supabase.co/functions/v1/avvisi-scadenze',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-avvisi-gettone', (select gettone from private.avvisi_gettone)),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
$$;
revoke execute on function private.chiama_avvisi_scadenze() from public, anon, authenticated;

select cron.schedule('avvisi-scadenze', '5 * * * *', 'select private.chiama_avvisi_scadenze()');

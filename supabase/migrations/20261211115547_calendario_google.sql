-- Fase 4, blocco 4: scadenze nel calendario Google.
-- Ogni 15 minuti pg_cron chiama la Edge Function calendario-scadenze (stesso gettone degli avvisi), che allinea il calendario
-- condiviso con l'account di servizio alle scadenze aperte di v_calendario_scadenze: crea, aggiorna e toglie gli eventi.
-- La chiave dell'account di servizio sta nel segreto GOOGLE_SERVICE_ACCOUNT delle Edge Functions, mai nel repository.

alter table public.impostazioni
  add column calendario_attivo boolean not null default true,
  add column calendario_id text default 'c4f5bec4ddc8f6cefd49134cdc16cae6d506cfa6145111c4f8447ff458427587@group.calendar.google.com',
  add column calendario_ultima_sincronizzazione timestamptz,
  add column calendario_ultimo_esito text;

comment on column public.impostazioni.calendario_attivo is 'Se vero, le scadenze aperte si copiano da sole nel calendario Google.';
comment on column public.impostazioni.calendario_id is 'ID del calendario Google "Scadenze Idroservice", condiviso con l''account di servizio del gestionale.';
comment on column public.impostazioni.calendario_ultima_sincronizzazione is 'Ultima sincronizzazione riuscita del calendario.';
comment on column public.impostazioni.calendario_ultimo_esito is 'Esito dell''ultima sincronizzazione, da mostrare nelle Impostazioni.';

create function private.chiama_calendario_scadenze()
returns bigint
language sql
security definer
set search_path to ''
as $$
  select net.http_post(
    url := 'https://sdclptqtaxwvmwtcmutn.supabase.co/functions/v1/calendario-scadenze',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-avvisi-gettone', (select gettone from private.avvisi_gettone)),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
$$;
revoke execute on function private.chiama_calendario_scadenze() from public, anon, authenticated;

select cron.schedule('calendario-scadenze', '*/15 * * * *', 'select private.chiama_calendario_scadenze()');

-- Fase 2, blocco 2: foto dei rapportini e lettura con l'IA.
-- Solo aggiunte: il codice già pubblicato non usa le colonne nuove. rapportini.foto_path (una sola foto, mai usata)
-- resta per ora e si toglierà in una migrazione successiva.

-- 1. Più foto per rapportino: fronte, retro ed eventuale secondo foglio, in ordine -------------------------------

alter table public.rapportini
  add column foto text[] not null default '{}';

comment on column public.rapportini.foto is
  'Percorsi delle foto nel bucket "rapportini" (<id del rapportino>/<n>.jpg), nell''ordine in cui sono state caricate. '
  'Le foto si riducono nel browser prima del caricamento (lato lungo 1600 px, JPEG).';
comment on column public.rapportini.lettura_ia is
  'Ultima lettura delle foto con l''IA: modello, token usati, costo stimato in dollari e campi letti. La scrive la Edge '
  'Function leggi-rapportino; i dati veri sono quelli salvati dall''ufficio dopo la verifica.';

-- 2. Modello usato per la lettura, scelto nelle Impostazioni ---------------------------------------------------------

alter table public.impostazioni
  add column modello_lettura text not null default 'claude-sonnet-5-5'
    check (modello_lettura in ('claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'));

comment on column public.impostazioni.modello_lettura is
  'Modello di Claude che legge le foto dei rapportini: Haiku (il più economico), Sonnet (predefinito), Opus (il più preciso).';

-- 3. Archivio delle foto: solo immagini, al massimo 10 MB l'una (l'app le carica già ridotte) -----------------------

update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'rapportini';

-- 4. Spazio occupato dalle foto, per le Impostazioni ----------------------------------------------------------------
-- security invoker: valgono le regole dell'archivio, quindi i numeri li vede solo l'ufficio.

create function public.spazio_foto_rapportini()
returns table (file bigint, byte bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::bigint, coalesce(sum((o.metadata->>'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id = 'rapportini'
$$;

comment on function public.spazio_foto_rapportini() is 'Numero e peso in byte delle foto dei rapportini nell''archivio.';

revoke all on function public.spazio_foto_rapportini() from public, anon;
grant execute on function public.spazio_foto_rapportini() to authenticated, service_role;

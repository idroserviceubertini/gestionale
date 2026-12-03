-- =====================================================================
-- Pulizia dei permessi lasciati dalla configurazione del progetto Supabase.
-- 1. rls_auto_enable() è la funzione creata da Supabase per attivare la RLS
--    sulle tabelle nuove: resta attiva come trigger, ma non deve essere
--    chiamabile dall'API (avviso 0028/0029 del controllo di sicurezza).
-- 2. Gli utenti senza login (anon) e con login (authenticated) avevano
--    TRUNCATE, REFERENCES e TRIGGER sulle tabelle: non servono a nessuno
--    dei due e TRUNCATE non passa dalle regole RLS. Si tolgono anche per le
--    tabelle future.
-- =====================================================================

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

revoke truncate, references, trigger on all tables in schema public from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;

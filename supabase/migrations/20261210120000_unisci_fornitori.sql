-- Unire due fornitori: quello creato per sbaglio (p_togli) passa tutto a quello da tenere (p_tieni) e viene eliminato.
-- Il nome resta quello scelto tra i due. Passano articoli (fornitore abituale), codici fornitore, bolle e righe in Da
-- abbinare. Si blocca se le partite IVA sono diverse o se tutti e due hanno una bolla con lo stesso numero e la stessa
-- data. Un codice fornitore presente in tutti e due resta quello del fornitore da tenere.

create function public.unisci_fornitori(p_tieni uuid, p_togli uuid, p_nome text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.fornitori;
  x public.fornitori;
  v_nome text := btrim(coalesce(p_nome, ''));
  v_piva_t text;
  v_piva_x text;
  v_bolla record;
  v_codici_doppi integer;
  v_codici integer;
  v_articoli integer;
  v_bolle integer;
  v_righe integer;
begin
  if (select private.ruolo_corrente()) is distinct from 'ufficio' then
    raise exception 'Solo l''ufficio può unire i fornitori.';
  end if;
  if p_tieni is null or p_togli is null or p_tieni = p_togli then
    raise exception 'Scegli due fornitori diversi.';
  end if;
  select * into t from public.fornitori where id = p_tieni for update;
  select * into x from public.fornitori where id = p_togli for update;
  if t.id is null or x.id is null then
    raise exception 'Fornitore non trovato.';
  end if;
  if lower(v_nome) not in (lower(t.denominazione), lower(x.denominazione)) then
    raise exception 'Il nome da tenere deve essere quello di uno dei due fornitori.';
  end if;

  v_piva_t := nullif(upper(regexp_replace(coalesce(t.partita_iva, ''), '[^A-Za-z0-9]', '', 'g')), '');
  v_piva_x := nullif(upper(regexp_replace(coalesce(x.partita_iva, ''), '[^A-Za-z0-9]', '', 'g')), '');
  if v_piva_t is not null and v_piva_x is not null and regexp_replace(v_piva_t, '^IT', '') <> regexp_replace(v_piva_x, '^IT', '') then
    raise exception 'I due fornitori hanno partite IVA diverse (% e %): probabilmente non sono lo stesso fornitore.', t.partita_iva, x.partita_iva;
  end if;

  select b1.numero, b1.data into v_bolla
    from public.bolle b1
    join public.bolle b2 on b2.fornitore_id = p_tieni and b2.numero = b1.numero and b2.data = b1.data
   where b1.fornitore_id = p_togli
   limit 1;
  if found then
    raise exception 'Tutti e due hanno la bolla % del %: controlla che non sia caricata due volte, poi riprova.',
      v_bolla.numero, to_char(v_bolla.data, 'DD/MM/YYYY');
  end if;

  -- Codici fornitore: quelli già presenti nel fornitore da tenere vincono, gli altri passano.
  delete from public.articoli_codici_fornitore c
   where c.fornitore_id = p_togli
     and exists (select 1 from public.articoli_codici_fornitore k where k.fornitore_id = p_tieni and k.chiave = c.chiave);
  get diagnostics v_codici_doppi = row_count;
  update public.articoli_codici_fornitore set fornitore_id = p_tieni where fornitore_id = p_togli;
  get diagnostics v_codici = row_count;

  update public.articoli set fornitore_id = p_tieni where fornitore_id = p_togli;
  get diagnostics v_articoli = row_count;
  update public.bolle set fornitore_id = p_tieni where fornitore_id = p_togli;
  get diagnostics v_bolle = row_count;
  update public.righe_da_abbinare set fornitore_id = p_tieni where fornitore_id = p_togli;
  get diagnostics v_righe = row_count;

  -- Prima si elimina il doppione (nome e codice esterno sono unici), poi si completa la scheda da tenere.
  delete from public.fornitori where id = p_togli;
  update public.fornitori
     set denominazione = v_nome,
         partita_iva = coalesce(t.partita_iva, x.partita_iva),
         telefono = coalesce(t.telefono, x.telefono),
         email = coalesce(t.email, x.email),
         codice_esterno = coalesce(t.codice_esterno, x.codice_esterno),
         note = case
                  when nullif(btrim(coalesce(x.note, '')), '') is null then t.note
                  when nullif(btrim(coalesce(t.note, '')), '') is null then x.note
                  else t.note || E'\n' || x.note
                end,
         attivo = t.attivo or x.attivo
   where id = p_tieni;

  return jsonb_build_object(
    'articoli', v_articoli,
    'codici', v_codici,
    'codici_doppi', v_codici_doppi,
    'bolle', v_bolle,
    'righe', v_righe
  );
end;
$$;

comment on function public.unisci_fornitori(uuid, uuid, text) is
  'Unisce un fornitore doppione (p_togli) in quello da tenere (p_tieni), con il nome scelto tra i due.';

revoke all on function public.unisci_fornitori(uuid, uuid, text) from public, anon;
grant execute on function public.unisci_fornitori(uuid, uuid, text) to authenticated, service_role;

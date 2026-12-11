-- Fase 4, blocco 1: scadenze in ufficio.
-- Tipi nuovi per i furgoni (revisione e bollo), collegamento alla scadenza precedente
-- e funzione che segna fatta una scadenza e, se serve, prepara la successiva.

alter table public.scadenze drop constraint scadenze_tipo_check;
alter table public.scadenze add constraint scadenze_tipo_check check (tipo in
  ('manutenzione_cliente', 'controllo_f_gas', 'contratto_manutenzione', 'mezzo_tagliando',
   'mezzo_gomme', 'mezzo_assicurazione', 'mezzo_revisione', 'mezzo_bollo',
   'taratura_strumento', 'garanzia', 'altro'));

alter table public.scadenze
  add column precedente_id uuid references public.scadenze(id) on delete set null;
comment on column public.scadenze.precedente_id is
  'La scadenza di cui questa è la successiva, creata con Segna fatta.';
create index scadenze_precedente_idx on public.scadenze (precedente_id);
create index scadenze_aperte_data_idx on public.scadenze (data_scadenza) where not fatta;

alter table public.scadenze add constraint scadenze_fatta_il_check check (fatta or fatta_il is null);

-- Segna fatta una scadenza aperta. Con p_prossima crea la successiva, uguale ma con la data nuova.
-- Restituisce l'id della successiva, o null.
create function public.segna_scadenza_fatta(p_scadenza uuid, p_fatta_il date, p_prossima date default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.scadenze;
  v_nuova uuid;
begin
  if (select private.ruolo_corrente()) is distinct from 'ufficio' then
    raise exception 'Solo l''ufficio può segnare fatte le scadenze.';
  end if;
  update public.scadenze
     set fatta = true, fatta_il = coalesce(p_fatta_il, current_date)
   where id = p_scadenza and not fatta
  returning * into v;
  if not found then
    raise exception 'Scadenza non trovata o già segnata fatta.';
  end if;
  if p_prossima is not null then
    if p_prossima <= v.data_scadenza then
      raise exception 'La prossima scadenza deve venire dopo quella fatta.';
    end if;
    insert into public.scadenze (tipo, titolo, data_scadenza, giorni_preavviso, ricorrenza_mesi,
                                 cliente_id, lavoro_id, mezzo_id, attrezzatura_id, note, precedente_id)
    values (v.tipo, v.titolo, p_prossima, v.giorni_preavviso, v.ricorrenza_mesi,
            v.cliente_id, v.lavoro_id, v.mezzo_id, v.attrezzatura_id, v.note, v.id)
    returning id into v_nuova;
  end if;
  return v_nuova;
end;
$$;

comment on function public.segna_scadenza_fatta(uuid, date, date) is
  'Segna fatta una scadenza e, con la data, crea la successiva collegata (precedente_id).';

revoke all on function public.segna_scadenza_fatta(uuid, date, date) from public, anon;
grant execute on function public.segna_scadenza_fatta(uuid, date, date) to authenticated, service_role;

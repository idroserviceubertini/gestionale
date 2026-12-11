-- Ripetizione anche in settimane (richiesta di Manu dalle prove dell'11 dicembre) e Segna fatta che copia anche l'ente.
-- Una scadenza o un tipo si ripete ogni tot mesi oppure ogni tot settimane, non tutti e due.

alter table public.scadenze
  add column ricorrenza_settimane integer check (ricorrenza_settimane between 1 and 520),
  add constraint scadenze_una_ricorrenza_check check (ricorrenza_mesi is null or ricorrenza_settimane is null);
comment on column public.scadenze.ricorrenza_settimane is 'Si ripete ogni tot settimane (in alternativa a ricorrenza_mesi).';

alter table public.tipi_scadenza
  add column ricorrenza_settimane integer check (ricorrenza_settimane between 1 and 520),
  add constraint tipi_scadenza_una_ricorrenza_check check (ricorrenza_mesi is null or ricorrenza_settimane is null);
comment on column public.tipi_scadenza.ricorrenza_settimane is 'Ripetizione proposta in settimane (in alternativa a ricorrenza_mesi). Non per il personale.';

create or replace function public.segna_scadenza_fatta(p_scadenza uuid, p_fatta_il date, p_prossima date default null)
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
    insert into public.scadenze (tipo, titolo, data_scadenza, giorni_preavviso, ricorrenza_mesi, ricorrenza_settimane, ente,
                                 cliente_id, lavoro_id, mezzo_id, attrezzatura_id, note, precedente_id)
    values (v.tipo, v.titolo, p_prossima, v.giorni_preavviso, v.ricorrenza_mesi, v.ricorrenza_settimane, v.ente,
            v.cliente_id, v.lavoro_id, v.mezzo_id, v.attrezzatura_id, v.note, v.id)
    returning id into v_nuova;
  end if;
  return v_nuova;
end;
$$;

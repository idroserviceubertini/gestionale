-- Creazione in blocco dalla coda da abbinare: un articolo nuovo per ogni riga scelta, con descrizione e unità del
-- fornitore, in una sola transazione (tutto o niente). Ogni articolo passa da crea_articolo_da_riga, quindi impara il
-- codice fornitore e abbina anche le righe uguali ancora in coda. Le righe già abbinate nel frattempo si saltano.

create function public.crea_articoli_da_righe(p_righe uuid[])
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v public.righe_da_abbinare;
  v_creato jsonb;
  v_creati jsonb := '[]'::jsonb;
  v_id uuid;
begin
  foreach v_id in array coalesce(p_righe, '{}') loop
    select * into v from public.righe_da_abbinare where id = v_id;
    if not found or v.stato <> 'da_abbinare' then
      continue;
    end if;
    v_creato := public.crea_articolo_da_riga(v.id, v.descrizione, v.unita_misura);
    v_creati := v_creati || jsonb_build_array(v_creato || jsonb_build_object('descrizione', btrim(v.descrizione)));
  end loop;
  return v_creati;
end;
$$;
revoke all on function public.crea_articoli_da_righe(uuid[]) from public, anon;
grant execute on function public.crea_articoli_da_righe(uuid[]) to authenticated, service_role;

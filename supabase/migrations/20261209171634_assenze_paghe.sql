-- Assenze e mese delle ore per le buste paga (fase 2, blocco 3).
-- Ferie, permessi, malattia, maternità e paternità, corsi e fiere si segnano per persona e giorno, come le parole che
-- Martina scrive oggi nelle celle del suo Excel. Le ore lavorate restano in "ore" (rapportini e ufficio): un'assenza non
-- aggiunge ore. Il mese per le paghe calcola straordinari e buoni pasto con le due regole nuove delle impostazioni.
-- Solo aggiunte: il codice già pubblicato non cambia comportamento.

-- 1. Assenze -----------------------------------------------------------------------------------------------

create table public.assenze (
  id             uuid primary key default gen_random_uuid(),
  personale_id   uuid not null references public.personale(id),
  data           date not null,
  tipo           text not null
                 check (tipo in ('ferie', 'permesso', 'malattia', 'maternita', 'paternita', 'corso', 'fiera', 'altro')),
  ore            numeric(4, 2) check (ore is null or (ore > 0 and ore <= 24)),
  descrizione    text,
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now(),
  constraint assenze_permesso_a_ore check (tipo <> 'permesso' or ore is not null),
  constraint assenze_altro_descritto check (tipo <> 'altro' or nullif(btrim(descrizione), '') is not null),
  constraint assenze_una_per_tipo unique (personale_id, data, tipo)
);
comment on table public.assenze is
  'Assenze e giornate fuori dai lavori per persona e giorno (ferie, permessi, malattia, maternità, paternità, corsi, '
  'fiere, altro). Non sono ore lavorate: servono al mese per le buste paga. Una sola riga per persona, giorno e tipo.';
comment on column public.assenze.ore is
  'Vuoto = giornata intera. Con un numero: solo quelle ore (obbligatorio per i permessi, per esempio 0,5).';
comment on column public.assenze.descrizione is 'Facoltativa; obbligatoria per il tipo altro, e diventa la parola nella cella.';

-- L'indice unico parte da personale_id e serve anche alla chiave esterna; questo serve alle letture per mese.
create index assenze_data_idx on public.assenze (data);

alter table public.assenze enable row level security;
-- Solo l'ufficio: il terminale di magazzino non vede né segna assenze.
create policy ufficio_tutto on public.assenze for all to authenticated
  using ((select private.ruolo_corrente()) = 'ufficio')
  with check ((select private.ruolo_corrente()) = 'ufficio');
grant select, insert, update, delete on public.assenze to authenticated;
grant all on public.assenze to service_role;

create trigger assenze_aggiornato_il
  before update on public.assenze
  for each row execute function private.imposta_aggiornato_il();

-- 2. Regole del mese per le paghe ---------------------------------------------------------------------------

alter table public.impostazioni
  add column ore_giornata_normale numeric(4, 2) not null default 8
    check (ore_giornata_normale > 0 and ore_giornata_normale <= 24),
  add column ore_minime_buono_pasto numeric(4, 2) not null default 6
    check (ore_minime_buono_pasto >= 0 and ore_minime_buono_pasto <= 24);
comment on column public.impostazioni.ore_giornata_normale is
  'Straordinari: dal lunedì al venerdì le ore oltre questa soglia (8); il sabato, la domenica e i festivi tutte.';
comment on column public.impostazioni.ore_minime_buono_pasto is
  'Buono pasto: un giorno dal lunedì al venerdì, non festivo, con almeno queste ore lavorate (6).';

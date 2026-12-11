-- Secondo passaggio delle attrezzature dal terminale: chi riporta un'attrezzatura (riportato_da) diventa una chiave
-- esterna verso personale. La 0.16.0, online dall'11/12, indica per nome la relazione di chi prende
-- (personale!prestiti_attrezzature_personale_id_fkey), quindi una seconda chiave verso personale non la rompe.
-- L'indice su riportato_da c'è già (prestiti_riportato_da_idx).

alter table public.prestiti_attrezzature
  add constraint prestiti_attrezzature_riportato_da_fkey
  foreign key (riportato_da) references public.personale(id);

comment on column public.prestiti_attrezzature.riportato_da is
  'Chi ha riportato l''attrezzatura (personale). Vuoto se il rientro l''ha segnato l''ufficio senza dirlo o se il prestito '
  'è stato chiuso da una nuova uscita.';

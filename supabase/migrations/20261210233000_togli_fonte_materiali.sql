-- Toglie impostazioni.fonte_materiali, secondo passaggio della rimozione. Dalla versione 0.14.0 i materiali del lavoro
-- sono le uscite del terminale meno i rientri più i materiali del rapportino, e l'impostazione non decide più niente:
-- nessuna vista o funzione la legge (controllato il 10/12/2026) e la 0.15.0, online dal 10 dicembre, non la legge e non
-- la scrive. Con la colonna se ne va anche il suo controllo sui valori ammessi.

alter table public.impostazioni drop column fonte_materiali;

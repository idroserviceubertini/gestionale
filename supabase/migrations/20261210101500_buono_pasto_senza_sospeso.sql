-- Buono pasto solo a chi ha lavorato la giornata intera, 8 ore (Manu, 10/12/2026): soglia e valore di partenza da 6 a 8.
-- Lo stato Sospeso dei lavori non si usa più (Manu, 10/12/2026): i lavori e i rapportini sospesi passano a in corso.
-- I vincoli su lavori.stato e rapportini.stato_lavoro accettano ancora 'sospeso', per il codice già pubblicato: si tolgono
-- con una migrazione successiva, dopo la pubblicazione della versione che non lo propone più.

alter table public.impostazioni alter column ore_minime_buono_pasto set default 8;
update public.impostazioni set ore_minime_buono_pasto = 8 where ore_minime_buono_pasto = 6;

update public.lavori set stato = 'in_corso' where stato = 'sospeso';
update public.rapportini set stato_lavoro = 'in_corso' where stato_lavoro = 'sospeso';

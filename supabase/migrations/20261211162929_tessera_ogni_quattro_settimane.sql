-- Lo scarico della tessera conducente va fatto ogni 28 giorni: ora che la ripetizione si può scrivere in settimane, 4 settimane.
update public.tipi_scadenza
   set ricorrenza_mesi = null,
       ricorrenza_settimane = 4,
       note = 'Per legge ogni 28 giorni: la ripetizione è di 4 settimane.'
 where codice = 'mezzo_scarico_tessera';

update public.scadenze
   set ricorrenza_mesi = null,
       ricorrenza_settimane = 4
 where tipo = 'mezzo_scarico_tessera'
   and fatta_il is null
   and ricorrenza_mesi = 1;

import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'

interface SchermataInArrivo {
  titolo: string
  fase: string
  testo: string
}

// Cosa farà ogni schermata e in quale fase arriva (documento mastro, sezione Fasi di sviluppo).
export const SCHERMATE_IN_ARRIVO = {
  clienti: {
    titolo: 'Clienti',
    fase: 'Fase 1, prossima sessione',
    testo:
      'Elenco filtrabile e ordinabile per colonne, scheda di ogni cliente con i suoi cantieri e interventi, fatture e incassi. Import, export e aggiornamento in massa da Excel e Google Sheets.',
  },
  lavori: {
    titolo: 'Cantieri e interventi',
    fase: 'Fase 1',
    testo:
      'Cantieri e interventi con stato, committente e indirizzo dei lavori separati, lavori a ore e materiali o a corpo con il preventivo, campi personalizzati, certificazioni richieste e cartella Drive.',
  },
  rapportini: {
    titolo: 'Rapportini',
    fase: 'Fase 2',
    testo:
      "Foto del rapportino, lettura con l'IA e verifica con foto e dati affiancati. Alla conferma le ore vanno al registro presenze e materiali ed extra al cantiere.",
  },
  'da-fatturare': {
    titolo: 'Da fatturare',
    fase: 'Fase 2',
    testo:
      'Per ogni cantiere e intervento: ore per la tariffa oraria, materiali, extra, già fatturato e residuo. Per i lavori a corpo, il confronto con il preventivo.',
  },
  certificazioni: {
    titolo: 'Certificazioni',
    fase: 'Fase 2',
    testo:
      'Dichiarazioni di conformità, F-gas e CURMIT ancora da fare o da consegnare, anche sui cantieri già incassati.',
  },
  scadenze: {
    titolo: 'Scadenze',
    fase: 'Fase 4',
    testo:
      'Manutenzioni dei clienti, controlli F-gas, contratti di manutenzione, furgoni, tarature, garanzie e scadenze del personale, con avvisi via email e calendario Google.',
  },
  personale: {
    titolo: 'Ore e personale',
    fase: 'Personale nella fase 1, ore nella fase 2',
    testo:
      'Anagrafica del personale con i soprannomi scritti sui rapportini. Poi le ore per operaio e giornata, con l\'export mensile per il consulente paghe.',
  },
  magazzino: {
    titolo: 'Magazzino',
    fase: 'Articoli nella fase 1, movimenti nella fase 3',
    testo:
      'Articoli con il codice delle etichette, costo medio tra i fornitori, ricarico e prezzo di vendita. Poi uscite e rientri dal terminale TC22, bolle dei fornitori e attrezzature.',
  },
} satisfies Record<string, SchermataInArrivo>

export type ChiaveSchermata = keyof typeof SCHERMATE_IN_ARRIVO

/** Segnaposto onesto per le schermate non ancora costruite. */
export function InArrivo({ schermata }: { schermata: ChiaveSchermata }) {
  const s: SchermataInArrivo = SCHERMATE_IN_ARRIVO[schermata]
  return (
    <>
      <IntestazionePagina titolo={s.titolo} guida="uso/02-schermate" />
      <section className="scheda scheda--in-arrivo">
        <span className="etichetta etichetta--attesa">{s.fase}</span>
        <h2>Cosa farà questa schermata</h2>
        <p>{s.testo}</p>
        <p className="testo-tenue">
          Il database per questa parte è già pronto. L'ordine di costruzione è nella{' '}
          <Link to="/guida/uso/02-schermate">Guida</Link>.
        </p>
      </section>
    </>
  )
}

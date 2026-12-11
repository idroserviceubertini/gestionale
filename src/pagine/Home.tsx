import { Link } from 'react-router'
import { IntestazionePagina } from '../componenti/IntestazionePagina'
import { ScadenzeHome } from '../componenti/ScadenzeHome'
import { formattaDataEstesa, formattaEuro, saluto } from '../lib/formato'
import { useImpostazioni } from '../lib/useImpostazioni'

const FASI = [
  { nome: 'Fase 1: fondamenta', cosa: 'Accesso, clienti, cantieri e interventi, personale, magazzino', stato: 'Completata' },
  { nome: 'Fase 2: rapportini e ore', cosa: 'Rapportini, ore, conti del lavoro, lettura con IA, da fatturare, fatture', stato: 'Completata' },
  { nome: 'Fase 3: magazzino', cosa: 'Fattura elettronica dei fornitori, terminale TC22, uscite e rientri, attrezzature, materiali del lavoro, bolle in cantiere, anagrafica degli articoli', stato: 'In corso' },
  { nome: 'Fase 4: scadenze e personale', cosa: 'Scadenze di azienda, mezzi e clienti, corsi e visite del personale, avvisi via email, calendario Google', stato: 'In corso' },
  { nome: 'Fase 5: integrazione e avvio', cosa: 'Import dei dati reali, inventario, prova con la carta', stato: 'Da iniziare' },
]

export function Home() {
  const oggi = new Date()
  const impostazioni = useImpostazioni()

  return (
    <>
      <IntestazionePagina titolo={saluto(oggi)} sopra={formattaDataEstesa(oggi)} guida="uso/02-schermate" />

      <div className="griglia">
        <ScadenzeHome />

        <section className="scheda">
          <h2>Cosa è pronto</h2>
          <p>
            Clienti con elenco, scheda, import ed export in Excel; cantieri e interventi con numerazione per anno,
            controlli, extra, certificazioni, documenti e conti; rapportini inseriti a mano o letti dalle foto; ore per persona,
            anche d'ufficio, assenze e mese per le buste paga; lavori da fatturare, registro di fatture e incassi, certificazioni
            da fare; scadenze di azienda, mezzi, clienti e attrezzature; personale con i soprannomi dei rapportini, corsi e visite; magazzino con articoli, prezzi, inventario, bolle anche dalle
            foto, attrezzature e fornitori; terminale di magazzino TC22 per uscite e rientri di materiale e attrezzature;
            campi personalizzati e Impostazioni.
          </p>
          <Link to="/guida/uso/02-schermate" className="collegamento-forte">
            Schermate e fasi
          </Link>
        </section>

        <section className="scheda">
          <h2>Collegamento al database</h2>
          {impostazioni.stato === 'caricamento' && <p className="testo-tenue">Verifica in corso</p>}
          {impostazioni.stato === 'errore' && (
            <>
              <span className="etichetta etichetta--errore">Non collegato</span>
              <p>Il database non risponde: {impostazioni.messaggio}</p>
            </>
          )}
          {impostazioni.stato === 'pronto' && (
            <>
              <span className="etichetta etichetta--ok">Collegato</span>
              <p>
                Tariffa oraria registrata: {formattaEuro(impostazioni.impostazioni.tariffa_oraria)} più IVA per
                operaio.
              </p>
            </>
          )}
        </section>

        <section className="scheda">
          <h2>Prossima sessione</h2>
          <p>Fase 4 costruita: prove di scadenze, avvisi e calendario. Poi la fase 5, con l'avvio.</p>
        </section>
      </div>

      <section className="scheda">
        <h2>Fasi di sviluppo</h2>
        <div className="tabella-scorrevole">
          <table className="tabella">
            <thead>
              <tr>
                <th>Fase</th>
                <th>Cosa contiene</th>
                <th>Stato</th>
              </tr>
            </thead>
            <tbody>
              {FASI.map((fase) => (
                <tr key={fase.nome}>
                  <td className="forte">{fase.nome}</td>
                  <td>{fase.cosa}</td>
                  <td>
                    <span className={fase.stato === 'In corso' ? 'etichetta etichetta--attesa' : fase.stato === 'Completata' ? 'etichetta etichetta--ok' : 'etichetta'}>
                      {fase.stato}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

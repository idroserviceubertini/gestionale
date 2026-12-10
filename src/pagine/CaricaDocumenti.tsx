import { Link } from 'react-router'
import { EtichettaIa } from '../componenti/EtichettaIa'
import { IntestazionePagina } from '../componenti/IntestazionePagina'

/**
 * Da dove si caricano bolle e fatture: prima cosa è il documento (bolla o fattura), poi come arriva (foto o PDF, file
 * Excel), con l'indicazione di quali strade usano l'IA.
 */
export function CaricaDocumenti() {
  return (
    <>
      <p className="briciole">
        <Link to="/magazzino">Magazzino</Link>
      </p>
      <IntestazionePagina titolo="Carica bolle e fatture" guida="uso/06-magazzino" />

      <div className="griglia griglia--due">
        <section className="scheda">
          <h2>Bolla</h2>
          <p className="testo-tenue">Carica le quantità in magazzino, anche se è consegnata in cantiere. Il costo degli articoli non cambia.</p>
          <ul className="scelte-carico">
            <li>
              <Link to="/magazzino/bolle" className="scelta-carico">
                <span className="scelta-carico__titolo">
                  Da foto o PDF <EtichettaIa conIa />
                </span>
                <span className="sotto">
                  Fotografi la bolla dal telefono o carichi il PDF: la legge Claude, tu controlli accanto alla foto e carichi.
                </span>
              </Link>
            </li>
            <li>
              <Link to="/magazzino/carichi?tipo=bolle" className="scelta-carico">
                <span className="scelta-carico__titolo">
                  Da file Excel <EtichettaIa conIa={false} />
                </span>
                <span className="sotto">
                  Il foglio Carichi con le righe di una o più bolle: l'app usa i dati così come sono scritti.
                </span>
              </Link>
            </li>
          </ul>
        </section>

        <section className="scheda">
          <h2>Fattura</h2>
          <p className="testo-tenue">Aggiorna solo il costo degli articoli. Le quantità non cambiano.</p>
          <ul className="scelte-carico">
            <li>
              <Link to="/magazzino/fattura-xml" className="scelta-carico">
                <span className="scelta-carico__titolo">
                  File XML della fattura elettronica <EtichettaIa conIa={false} />
                </span>
                <span className="sotto">
                  Il file della fattura elettronica, anche firmato (.p7m) o in un archivio .zip: l'app legge fornitore, righe e
                  prezzi esatti e controlla che le sue bolle siano caricate.
                </span>
              </Link>
            </li>
            <li>
              <Link to="/magazzino/carichi?tipo=fattura" className="scelta-carico">
                <span className="scelta-carico__titolo">
                  Da file Excel <EtichettaIa conIa={false} />
                </span>
                <span className="sotto">Il foglio Carichi con le righe della fattura: l'app usa i prezzi così come sono scritti.</span>
              </Link>
            </li>
            <li>
              <div className="scelta-carico scelta-carico--spenta" aria-disabled="true">
                <span className="scelta-carico__titolo">
                  Da foto o PDF <span className="etichetta">Non serve</span>
                </span>
                <span className="sotto">Usa il file XML della fattura elettronica: ha già i prezzi esatti.</span>
              </div>
            </li>
          </ul>
        </section>
      </div>

      <p className="testo-tenue">
        <EtichettaIa conIa />: legge Claude, con un piccolo costo per ogni lettura che vedi nella scheda; controlla sempre i dati
        sulla foto prima di caricare. <EtichettaIa conIa={false} />: l'app usa i dati del file così come sono.
      </p>
    </>
  )
}

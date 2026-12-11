import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Layout } from './componenti/Layout'
import { Caricamento, SchermataSemplice } from './componenti/SchermataSemplice'
import { FornitoreAccesso, useAccesso } from './lib/auth'
import { Accesso } from './pagine/Accesso'
import { Home } from './pagine/Home'
import { ReimpostaPassword } from './pagine/ReimpostaPassword'
import { NonAbilitato, NonTrovata } from './pagine/Stati'

// Ogni schermata si scarica quando si apre (la Suspense è nel Layout): il pacchetto iniziale resta leggero.
const ClienteScheda = lazy(() => import('./pagine/ClienteScheda').then((modulo) => ({ default: modulo.ClienteScheda })))
const ClientiElenco = lazy(() => import('./pagine/ClientiElenco').then((modulo) => ({ default: modulo.ClientiElenco })))
const CaricaDocumenti = lazy(() => import('./pagine/CaricaDocumenti').then((modulo) => ({ default: modulo.CaricaDocumenti })))
const DaAbbinare = lazy(() => import('./pagine/DaAbbinare').then((modulo) => ({ default: modulo.DaAbbinare })))
const ArticoliElenco = lazy(() => import('./pagine/ArticoliElenco').then((modulo) => ({ default: modulo.ArticoliElenco })))
const ArticoloScheda = lazy(() => import('./pagine/ArticoloScheda').then((modulo) => ({ default: modulo.ArticoloScheda })))
const AttrezzatureElenco = lazy(() => import('./pagine/AttrezzatureElenco').then((modulo) => ({ default: modulo.AttrezzatureElenco })))
const AttrezzaturaScheda = lazy(() => import('./pagine/AttrezzaturaScheda').then((modulo) => ({ default: modulo.AttrezzaturaScheda })))
const FornitoreScheda = lazy(() => import('./pagine/FornitoreScheda').then((modulo) => ({ default: modulo.FornitoreScheda })))
const FornitoriElenco = lazy(() => import('./pagine/FornitoriElenco').then((modulo) => ({ default: modulo.FornitoriElenco })))
const Impostazioni = lazy(() => import('./pagine/Impostazioni').then((modulo) => ({ default: modulo.Impostazioni })))
const LavoriElenco = lazy(() => import('./pagine/LavoriElenco').then((modulo) => ({ default: modulo.LavoriElenco })))
const LavoroScheda = lazy(() => import('./pagine/LavoroScheda').then((modulo) => ({ default: modulo.LavoroScheda })))
const PersonaleElenco = lazy(() => import('./pagine/PersonaleElenco').then((modulo) => ({ default: modulo.PersonaleElenco })))
const PersonaScheda = lazy(() => import('./pagine/PersonaScheda').then((modulo) => ({ default: modulo.PersonaScheda })))
const TipiScadenza = lazy(() => import('./pagine/TipiScadenza').then((modulo) => ({ default: modulo.TipiScadenza })))
const CorsiPersonale = lazy(() => import('./pagine/CorsiPersonale').then((modulo) => ({ default: modulo.CorsiPersonale })))
const DocumentoPersonaleScheda = lazy(() =>
  import('./pagine/DocumentoPersonaleScheda').then((modulo) => ({ default: modulo.DocumentoPersonaleScheda })),
)
// La Guida porta con sé il lettore Markdown e tutti i testi: si scarica solo quando la si apre.
const Guida = lazy(() => import('./pagine/Guida').then((modulo) => ({ default: modulo.Guida })))
// Anche l'import porta con sé le librerie per leggere Excel e CSV.
const ClientiImporta = lazy(() => import('./pagine/ClientiImporta').then((modulo) => ({ default: modulo.ClientiImporta })))
const ArticoliImporta = lazy(() => import('./pagine/ArticoliImporta').then((modulo) => ({ default: modulo.ArticoliImporta })))
const FatturaXml = lazy(() => import('./pagine/FatturaXml').then((modulo) => ({ default: modulo.FatturaXml })))
// Rapportini e ore si scaricano quando si aprono, per non appesantire il pacchetto principale.
const RapportiniElenco = lazy(() => import('./pagine/RapportiniElenco').then((modulo) => ({ default: modulo.RapportiniElenco })))
const RapportinoScheda = lazy(() => import('./pagine/RapportinoScheda').then((modulo) => ({ default: modulo.RapportinoScheda })))
const RapportinoDaFoto = lazy(() => import('./pagine/RapportinoDaFoto').then((modulo) => ({ default: modulo.RapportinoDaFoto })))
const OreElenco = lazy(() => import('./pagine/OreElenco').then((modulo) => ({ default: modulo.OreElenco })))
const AssenzeElenco = lazy(() => import('./pagine/AssenzeElenco').then((modulo) => ({ default: modulo.AssenzeElenco })))
const OreMese = lazy(() => import('./pagine/OreMese').then((modulo) => ({ default: modulo.OreMese })))
const DaFatturare = lazy(() => import('./pagine/DaFatturare').then((modulo) => ({ default: modulo.DaFatturare })))
const FattureElenco = lazy(() => import('./pagine/FattureElenco').then((modulo) => ({ default: modulo.FattureElenco })))
const FatturaScheda = lazy(() => import('./pagine/FatturaScheda').then((modulo) => ({ default: modulo.FatturaScheda })))
const CertificazioniElenco = lazy(() =>
  import('./pagine/CertificazioniElenco').then((modulo) => ({ default: modulo.CertificazioniElenco })),
)
const BolleDaFoto = lazy(() => import('./pagine/BolleDaFoto').then((modulo) => ({ default: modulo.BolleDaFoto })))
const BollaScheda = lazy(() => import('./pagine/BollaScheda').then((modulo) => ({ default: modulo.BollaScheda })))
const BolleCaricate = lazy(() => import('./pagine/BolleCaricate').then((modulo) => ({ default: modulo.BolleCaricate })))
const BollaCaricataScheda = lazy(() => import('./pagine/BollaCaricataScheda').then((modulo) => ({ default: modulo.BollaCaricataScheda })))
// Il terminale di magazzino: per il ruolo magazzino è l'unica schermata, per l'ufficio si apre da /terminale.
const Terminale = lazy(() => import('./pagine/Terminale').then((modulo) => ({ default: modulo.Terminale })))
const UsciteRientri = lazy(() => import('./pagine/UsciteRientri').then((modulo) => ({ default: modulo.UsciteRientri })))
const OperazioneScheda = lazy(() => import('./pagine/OperazioneScheda').then((modulo) => ({ default: modulo.OperazioneScheda })))
const ScadenzeElenco = lazy(() => import('./pagine/ScadenzeElenco').then((modulo) => ({ default: modulo.ScadenzeElenco })))
const ScadenzaScheda = lazy(() => import('./pagine/ScadenzaScheda').then((modulo) => ({ default: modulo.ScadenzaScheda })))
const MezziElenco = lazy(() => import('./pagine/MezziElenco').then((modulo) => ({ default: modulo.MezziElenco })))
const MezzoScheda = lazy(() => import('./pagine/MezzoScheda').then((modulo) => ({ default: modulo.MezzoScheda })))
const CarichiImporta = lazy(() => import('./pagine/CarichiImporta').then((modulo) => ({ default: modulo.CarichiImporta })))

export default function App() {
  return (
    <FornitoreAccesso>
      <BrowserRouter>
        <Instradamento />
      </BrowserRouter>
    </FornitoreAccesso>
  )
}

/** Dopo il login riporta alla pagina che si voleva aprire. */
function DopoAccesso() {
  const posizione = useLocation()
  const destinazione = (posizione.state as { da?: string } | null)?.da
  return <Navigate to={destinazione && destinazione !== '/accesso' ? destinazione : '/'} replace />
}

function Instradamento() {
  const { accesso } = useAccesso()
  const posizione = useLocation()

  if (accesso.stato === 'caricamento') {
    return (
      <SchermataSemplice>
        <Caricamento />
      </SchermataSemplice>
    )
  }

  if (accesso.stato === 'anonimo') {
    return (
      <Routes>
        <Route path="/accesso" element={<Accesso />} />
        <Route
          path="*"
          element={<Navigate to="/accesso" replace state={{ da: posizione.pathname + posizione.search }} />}
        />
      </Routes>
    )
  }

  // Link di recupero password, o cambio password da Impostazioni.
  if (accesso.recuperoPassword || posizione.pathname === '/reimposta-password') {
    return <ReimpostaPassword />
  }

  if (!accesso.profilo) return <NonAbilitato />
  if (accesso.profilo.ruolo === 'magazzino') {
    return (
      <Suspense fallback={<Caricamento />}>
        <Terminale />
      </Suspense>
    )
  }

  return (
    <Routes>
      <Route path="/accesso" element={<DopoAccesso />} />
      <Route
        path="terminale"
        element={
          <Suspense fallback={<Caricamento />}>
            <Terminale />
          </Suspense>
        }
      />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="clienti" element={<ClientiElenco />} />
        <Route path="clienti/nuovo" element={<ClienteScheda />} />
        <Route path="clienti/importa" element={<ClientiImporta />} />
        <Route path="clienti/:id" element={<ClienteScheda />} />
        <Route path="lavori" element={<LavoriElenco />} />
        <Route path="lavori/nuovo" element={<LavoroScheda />} />
        <Route path="lavori/:id" element={<LavoroScheda />} />
        <Route path="rapportini" element={<RapportiniElenco />} />
        <Route path="rapportini/nuovo" element={<RapportinoScheda />} />
        <Route path="rapportini/da-foto" element={<RapportinoDaFoto />} />
        <Route path="rapportini/:id" element={<RapportinoScheda />} />
        <Route path="da-fatturare" element={<DaFatturare />} />
        <Route path="da-fatturare/fatture" element={<FattureElenco />} />
        <Route path="da-fatturare/fatture/nuova" element={<FatturaScheda />} />
        <Route path="da-fatturare/fatture/:id" element={<FatturaScheda />} />
        <Route path="certificazioni" element={<CertificazioniElenco />} />
        <Route path="scadenze" element={<ScadenzeElenco />} />
        <Route path="scadenze/nuova" element={<ScadenzaScheda />} />
        <Route path="scadenze/mezzi" element={<MezziElenco />} />
        <Route path="scadenze/furgoni/*" element={<Navigate to="/scadenze/mezzi" replace />} />
        <Route path="scadenze/mezzi/nuovo" element={<MezzoScheda />} />
        <Route path="scadenze/mezzi/:id" element={<MezzoScheda />} />
        <Route path="scadenze/tipi" element={<TipiScadenza />} />
        <Route path="scadenze/:id" element={<ScadenzaScheda />} />
        <Route path="personale" element={<PersonaleElenco />} />
        <Route path="personale/ore" element={<OreElenco />} />
        <Route path="personale/assenze" element={<AssenzeElenco />} />
        <Route path="personale/mese" element={<OreMese />} />
        <Route path="personale/corsi" element={<CorsiPersonale />} />
        <Route path="personale/documenti/nuovo" element={<DocumentoPersonaleScheda />} />
        <Route path="personale/documenti/:id" element={<DocumentoPersonaleScheda />} />
        <Route path="personale/nuovo" element={<PersonaScheda />} />
        <Route path="personale/:id" element={<PersonaScheda />} />
        <Route path="magazzino" element={<ArticoliElenco />} />
        <Route path="magazzino/importa" element={<ArticoliImporta />} />
        <Route path="magazzino/carica" element={<CaricaDocumenti />} />
        <Route path="magazzino/fattura-xml" element={<FatturaXml />} />
        <Route path="magazzino/carichi" element={<CarichiImporta />} />
        <Route path="magazzino/bolle" element={<BolleDaFoto />} />
        <Route path="magazzino/bolle/:id" element={<BollaScheda />} />
        <Route path="magazzino/bolle-caricate" element={<BolleCaricate />} />
        <Route path="magazzino/bolle-caricate/:id" element={<BollaCaricataScheda />} />
        <Route path="magazzino/da-abbinare" element={<DaAbbinare />} />
        <Route path="magazzino/uscite" element={<UsciteRientri />} />
        <Route path="magazzino/uscite/:id" element={<OperazioneScheda />} />
        <Route path="magazzino/articoli/nuovo" element={<ArticoloScheda />} />
        <Route path="magazzino/articoli/:id" element={<ArticoloScheda />} />
        <Route path="magazzino/attrezzature" element={<AttrezzatureElenco />} />
        <Route path="magazzino/attrezzature/nuova" element={<AttrezzaturaScheda />} />
        <Route path="magazzino/attrezzature/:id" element={<AttrezzaturaScheda />} />
        <Route path="magazzino/fornitori" element={<FornitoriElenco />} />
        <Route path="magazzino/fornitori/nuovo" element={<FornitoreScheda />} />
        <Route path="magazzino/fornitori/:id" element={<FornitoreScheda />} />
        <Route path="impostazioni" element={<Impostazioni />} />
        <Route path="guida/*" element={<Guida />} />
        <Route path="*" element={<NonTrovata />} />
      </Route>
    </Routes>
  )
}

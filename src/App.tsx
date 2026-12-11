import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { Layout } from './componenti/Layout'
import { Caricamento, SchermataSemplice } from './componenti/SchermataSemplice'
import { FornitoreAccesso, useAccesso } from './lib/auth'
import { Accesso } from './pagine/Accesso'
import { ClienteScheda } from './pagine/ClienteScheda'
import { ClientiElenco } from './pagine/ClientiElenco'
import { CaricaDocumenti } from './pagine/CaricaDocumenti'
import { DaAbbinare } from './pagine/DaAbbinare'
import { ArticoliElenco } from './pagine/ArticoliElenco'
import { ArticoloScheda } from './pagine/ArticoloScheda'
import { AttrezzatureElenco } from './pagine/AttrezzatureElenco'
import { AttrezzaturaScheda } from './pagine/AttrezzaturaScheda'
import { FornitoreScheda } from './pagine/FornitoreScheda'
import { FornitoriElenco } from './pagine/FornitoriElenco'
import { Home } from './pagine/Home'
import { Impostazioni } from './pagine/Impostazioni'
import { LavoriElenco } from './pagine/LavoriElenco'
import { LavoroScheda } from './pagine/LavoroScheda'
import { PersonaleElenco } from './pagine/PersonaleElenco'
import { PersonaScheda } from './pagine/PersonaScheda'
import { ReimpostaPassword } from './pagine/ReimpostaPassword'
import { NonAbilitato, NonTrovata } from './pagine/Stati'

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
        <Route
          path="clienti/importa"
          element={
            <Suspense fallback={<Caricamento />}>
              <ClientiImporta />
            </Suspense>
          }
        />
        <Route path="clienti/:id" element={<ClienteScheda />} />
        <Route path="lavori" element={<LavoriElenco />} />
        <Route path="lavori/nuovo" element={<LavoroScheda />} />
        <Route path="lavori/:id" element={<LavoroScheda />} />
        <Route
          path="rapportini"
          element={
            <Suspense fallback={<Caricamento />}>
              <RapportiniElenco />
            </Suspense>
          }
        />
        <Route
          path="rapportini/nuovo"
          element={
            <Suspense fallback={<Caricamento />}>
              <RapportinoScheda />
            </Suspense>
          }
        />
        <Route
          path="rapportini/da-foto"
          element={
            <Suspense fallback={<Caricamento />}>
              <RapportinoDaFoto />
            </Suspense>
          }
        />
        <Route
          path="rapportini/:id"
          element={
            <Suspense fallback={<Caricamento />}>
              <RapportinoScheda />
            </Suspense>
          }
        />
        <Route
          path="da-fatturare"
          element={
            <Suspense fallback={<Caricamento />}>
              <DaFatturare />
            </Suspense>
          }
        />
        <Route
          path="da-fatturare/fatture"
          element={
            <Suspense fallback={<Caricamento />}>
              <FattureElenco />
            </Suspense>
          }
        />
        <Route
          path="da-fatturare/fatture/nuova"
          element={
            <Suspense fallback={<Caricamento />}>
              <FatturaScheda />
            </Suspense>
          }
        />
        <Route
          path="da-fatturare/fatture/:id"
          element={
            <Suspense fallback={<Caricamento />}>
              <FatturaScheda />
            </Suspense>
          }
        />
        <Route
          path="certificazioni"
          element={
            <Suspense fallback={<Caricamento />}>
              <CertificazioniElenco />
            </Suspense>
          }
        />
        <Route
          path="scadenze"
          element={
            <Suspense fallback={<Caricamento />}>
              <ScadenzeElenco />
            </Suspense>
          }
        />
        <Route
          path="scadenze/nuova"
          element={
            <Suspense fallback={<Caricamento />}>
              <ScadenzaScheda />
            </Suspense>
          }
        />
        <Route
          path="scadenze/furgoni"
          element={
            <Suspense fallback={<Caricamento />}>
              <MezziElenco />
            </Suspense>
          }
        />
        <Route
          path="scadenze/furgoni/nuovo"
          element={
            <Suspense fallback={<Caricamento />}>
              <MezzoScheda />
            </Suspense>
          }
        />
        <Route
          path="scadenze/furgoni/:id"
          element={
            <Suspense fallback={<Caricamento />}>
              <MezzoScheda />
            </Suspense>
          }
        />
        <Route
          path="scadenze/:id"
          element={
            <Suspense fallback={<Caricamento />}>
              <ScadenzaScheda />
            </Suspense>
          }
        />
        <Route path="personale" element={<PersonaleElenco />} />
        <Route
          path="personale/ore"
          element={
            <Suspense fallback={<Caricamento />}>
              <OreElenco />
            </Suspense>
          }
        />
        <Route
          path="personale/assenze"
          element={
            <Suspense fallback={<Caricamento />}>
              <AssenzeElenco />
            </Suspense>
          }
        />
        <Route
          path="personale/mese"
          element={
            <Suspense fallback={<Caricamento />}>
              <OreMese />
            </Suspense>
          }
        />
        <Route path="personale/nuovo" element={<PersonaScheda />} />
        <Route path="personale/:id" element={<PersonaScheda />} />
        <Route path="magazzino" element={<ArticoliElenco />} />
        <Route
          path="magazzino/importa"
          element={
            <Suspense fallback={<Caricamento />}>
              <ArticoliImporta />
            </Suspense>
          }
        />
        <Route path="magazzino/carica" element={<CaricaDocumenti />} />
        <Route
          path="magazzino/fattura-xml"
          element={
            <Suspense fallback={<Caricamento />}>
              <FatturaXml />
            </Suspense>
          }
        />
        <Route
          path="magazzino/carichi"
          element={
            <Suspense fallback={<Caricamento />}>
              <CarichiImporta />
            </Suspense>
          }
        />
        <Route
          path="magazzino/bolle"
          element={
            <Suspense fallback={<Caricamento />}>
              <BolleDaFoto />
            </Suspense>
          }
        />
        <Route
          path="magazzino/bolle/:id"
          element={
            <Suspense fallback={<Caricamento />}>
              <BollaScheda />
            </Suspense>
          }
        />
        <Route path="magazzino/da-abbinare" element={<DaAbbinare />} />
        <Route
          path="magazzino/uscite"
          element={
            <Suspense fallback={<Caricamento />}>
              <UsciteRientri />
            </Suspense>
          }
        />
        <Route
          path="magazzino/uscite/:id"
          element={
            <Suspense fallback={<Caricamento />}>
              <OperazioneScheda />
            </Suspense>
          }
        />
        <Route path="magazzino/articoli/nuovo" element={<ArticoloScheda />} />
        <Route path="magazzino/articoli/:id" element={<ArticoloScheda />} />
        <Route path="magazzino/attrezzature" element={<AttrezzatureElenco />} />
        <Route path="magazzino/attrezzature/nuova" element={<AttrezzaturaScheda />} />
        <Route path="magazzino/attrezzature/:id" element={<AttrezzaturaScheda />} />
        <Route path="magazzino/fornitori" element={<FornitoriElenco />} />
        <Route path="magazzino/fornitori/nuovo" element={<FornitoreScheda />} />
        <Route path="magazzino/fornitori/:id" element={<FornitoreScheda />} />
        <Route path="impostazioni" element={<Impostazioni />} />
        <Route
          path="guida/*"
          element={
            <Suspense fallback={<Caricamento />}>
              <Guida />
            </Suspense>
          }
        />
        <Route path="*" element={<NonTrovata />} />
      </Route>
    </Routes>
  )
}

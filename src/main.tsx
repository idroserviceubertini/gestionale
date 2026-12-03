import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/600.css'
import '@fontsource/space-grotesk/700.css'
import './styles.css'
import App from './App'

// Un link di recupero password scaduto torna con l'errore nell'indirizzo (#error_description=...).
// Lo conservo prima che il router cambi pagina, così la schermata di accesso può spiegarlo.
const parametriLink = new URLSearchParams(window.location.hash.slice(1))
const erroreLink = parametriLink.get('error_description')
if (erroreLink) sessionStorage.setItem('erroreAccesso', erroreLink)

const radice = document.getElementById('root')
if (!radice) throw new Error('Elemento #root mancante in index.html')

createRoot(radice).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

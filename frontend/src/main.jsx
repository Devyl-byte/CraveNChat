import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/karla'
import '@fontsource/playfair-display-sc/latin-700.css'
import '@fontsource-variable/bricolage-grotesque'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

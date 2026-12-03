import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './app.css'
import App from './App.jsx'

// Enlace de recuperación de contraseña: Supabase puede devolver al inicio; lo llevamos a su pantalla.
if (/type=recovery|error_code=otp_expired/.test(location.hash) && location.pathname !== '/nueva-clave') {
  history.replaceState(null, '', '/nueva-clave' + location.hash)
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

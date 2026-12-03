import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes, Link } from 'react-router-dom'
import { AppProvider } from './lib/store'
import { Nav, Footer, Toaster, ScrollTop } from './components/Shell'
import Bolsa from './components/Bolsa'
import Paleta from './components/Paleta'
import Inicio from './pages/Inicio'
import Catalogo from './pages/Catalogo'
import Ingresar from './pages/Ingresar'
import Cuenta from './pages/Cuenta'
import NuevaClave from './pages/NuevaClave'

const Admin = lazy(() => import('./pages/Admin'))

function NoEncontrado() {
  return (
    <main className="wrap cuenta">
      <div className="vacio">
        <p className="vacio-t">Esta página no existe.</p>
        <p className="muted">Puede que el enlace esté incompleto.</p>
        <Link className="btn btn-primary" to="/">Volver al inicio</Link>
      </div>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <ScrollTop />
        <a href="#contenido" className="skip">Saltar al contenido</a>
        <Nav />
        <div id="contenido">
          <Suspense fallback={<main className="wrap cuenta"><div className="skel" style={{ height: 300 }} /></main>}>
            <Routes>
              <Route path="/" element={<Inicio />} />
              <Route path="/catalogo" element={<Catalogo />} />
              <Route path="/ingresar" element={<Ingresar />} />
              <Route path="/nueva-clave" element={<NuevaClave />} />
              <Route path="/cuenta/*" element={<Cuenta />} />
              <Route path="/admin/*" element={<Admin />} />
              <Route path="*" element={<NoEncontrado />} />
            </Routes>
          </Suspense>
        </div>
        <Footer />
        <Bolsa />
        <Paleta />
        <Toaster />
      </AppProvider>
    </BrowserRouter>
  )
}

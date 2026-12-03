import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Search, ShoppingBag, User, X, LayoutDashboard } from 'lucide-react'
import { useApp } from '../lib/store'
import Instalar from './Instalar'
import { NEGOCIO, estadoHorario } from '../config/negocio'

export function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--primary)" />
      <path d="M13 7h6v6h6v6h-6v6h-6v-6H7v-6h6z" fill="white" />
      <circle cx="25" cy="25" r="3.2" fill="var(--accent)" />
    </svg>
  )
}

export function EstadoTienda({ compacto = false }) {
  const [e, setE] = useState(() => estadoHorario())
  useEffect(() => { const t = setInterval(() => setE(estadoHorario()), 60000); return () => clearInterval(t) }, [])
  return (
    <span className={`estado ${e.abierto ? 'on' : 'off'}`} title={NEGOCIO.direccion}>
      <span className="pulso" aria-hidden="true" />
      {compacto ? (e.abierto ? 'Abierto' : 'Cerrado') : e.texto}
    </span>
  )
}

export function Nav() {
  const { unidades, setBolsaAbierta, setPaleta, user, admin } = useApp()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 8)
    f(); window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone/.test(navigator.platform)
  return (
    <header className={`nav ${scrolled ? 'scrolled' : ''}`}>
      <div className="wrap nav-in">
        <Link to="/" className="brand" aria-label={`${NEGOCIO.nombre}, inicio`}>
          <Logo />
          <span className="brand-name">{NEGOCIO.corto}<small>botica</small></span>
        </Link>
        <nav className="nav-links" aria-label="Principal">
          <NavLink to="/catalogo">Catálogo</NavLink>
          <NavLink to="/cuenta/pastillero">Pastillero</NavLink>
          <NavLink to="/cuenta" end>Mis reservas</NavLink>
          {admin && <NavLink to="/admin" className="nav-admin"><LayoutDashboard size={15} /> Panel</NavLink>}
        </nav>
        <div className="nav-actions">
          <EstadoTienda />
          <button className="searchbtn" onClick={() => setPaleta(true)} aria-label="Buscar medicamento">
            <Search size={17} />
            <span className="searchbtn-t">Buscar</span>
            <kbd>{mac ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <Link to={user ? '/cuenta' : '/ingresar'} className="btn btn-quiet btn-icon" aria-label={user ? 'Mi cuenta' : 'Ingresar'}>
            <User size={19} />
          </Link>
          <button className="btn btn-dark bagbtn" onClick={() => setBolsaAbierta(true)} aria-label={`Abrir bolsa de reserva, ${unidades} unidades`}>
            <ShoppingBag size={17} />
            <span className="num bag-count" key={unidades}>{unidades}</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap foot-in">
        <div className="foot-big" aria-hidden="true">{NEGOCIO.corto}</div>
        <div className="foot-cols">
          <div>
            <p className="foot-h">Visítanos</p>
            <p>{NEGOCIO.direccion}</p>
            <p className="muted-inv">{NEGOCIO.referencia}</p>
          </div>
          <div>
            <p className="foot-h">Horario</p>
            {NEGOCIO.horario.map((h) => <p key={h.etiqueta}>{h.etiqueta}: {h.abre} – {h.cierra}</p>)}
          </div>
          <div>
            <p className="foot-h">Contacto</p>
            <p><a href={`https://wa.me/${NEGOCIO.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp {NEGOCIO.telefono}</a></p>
            <p className="muted-inv">{NEGOCIO.quimico}</p>
          </div>
          <div>
            <p className="foot-h">La app</p>
            <p><Link to="/catalogo">Catálogo con stock</Link></p>
            <p><Link to="/cuenta/pastillero">Pastillero</Link></p>
            <p><Link to="/admin">Acceso farmacéutico</Link></p>
            <Instalar className="btn btn-accent btn-sm" />
          </div>
        </div>
        <p className="foot-legal">© {new Date().getFullYear()} {NEGOCIO.nombre} · RUC {NEGOCIO.ruc} · Los medicamentos con receta se dispensan solo presentando la receta original en tienda. No te automediques.</p>
      </div>
    </footer>
  )
}

export function Toaster() {
  const { toasts, cerrarToast } = useApp()
  return (
    <div className="toaster" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            className={`toast toast-${t.tipo}`}
            initial={{ opacity: 0, transform: 'translateY(100%) scale(0.96)' }}
            animate={{ opacity: 1, transform: 'translateY(0%) scale(1)' }}
            exit={{ opacity: 0, transform: 'translateY(30%) scale(0.96)', transition: { duration: 0.16 } }}
            transition={{ duration: 0.36, ease: [0.23, 1, 0.32, 1] }}
          >
            <span>{t.texto}</span>
            {t.accion && <button className="toast-act" onClick={() => { t.accion.fn(); cerrarToast(t.id) }}>{t.accion.label}</button>}
            <button className="toast-x" onClick={() => cerrarToast(t.id)} aria-label="Cerrar aviso"><X size={15} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

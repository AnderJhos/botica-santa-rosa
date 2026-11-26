import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { asegurarPerfil, escucharProductos, esAdmin, onSesion, salir as salirApi } from './api'
import { NEGOCIO } from '../config/negocio'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* modo privado */ } }

export function AppProvider({ children }) {
  /* Sesión */
  const [user, setUser] = useState(undefined) // undefined = cargando
  const [perfil, setPerfil] = useState(null)
  const [admin, setAdmin] = useState(false)
  useEffect(() => onSesion(async (u) => {
    if (!u) { setPerfil(null); setAdmin(false); setUser(null); return }
    try {
      const [pf, ad] = await Promise.all([asegurarPerfil(u), esAdmin(u.uid)])
      setPerfil(pf); setAdmin(ad)
    } catch (e) { console.error(e) }
    setUser(u)
  }), [])
  const salir = useCallback(() => salirApi(), [])

  /* Catálogo en vivo */
  const [productos, setProductos] = useState(null)
  const [errorDatos, setErrorDatos] = useState(null)
  useEffect(() => escucharProductos(setProductos, (e) => { setErrorDatos(e); setProductos([]) }), [])
  const porId = useMemo(() => Object.fromEntries((productos || []).map((p) => [p.id, p])), [productos])

  /* Bolsa de reserva (persistida por navegador) */
  const [bolsa, setBolsa] = useState(() => leer('sr-bolsa', []))
  useEffect(() => guardar('sr-bolsa', bolsa), [bolsa])
  const [bolsaAbierta, setBolsaAbierta] = useState(false)
  const agregar = useCallback((p, n = 1) => {
    let resultado = 'ok'
    setBolsa((b) => {
      const ya = b.find((i) => i.id === p.id)
      const tope = Math.min(NEGOCIO.maxPorProducto, p.stock)
      if (ya) {
        if (ya.cantidad + n > tope) { resultado = 'tope'; return b.map((i) => i.id === p.id ? { ...i, cantidad: tope } : i) }
        return b.map((i) => i.id === p.id ? { ...i, cantidad: i.cantidad + n } : i)
      }
      return [...b, { id: p.id, nombre: p.nombre, presentacion: p.presentacion, precio: p.precio, tono: p.tono, forma: p.forma, cantidad: Math.min(n, tope) }]
    })
    return resultado
  }, [])
  const cambiarCantidad = useCallback((id, cantidad) => {
    setBolsa((b) => cantidad <= 0 ? b.filter((i) => i.id !== id) : b.map((i) => i.id === id ? { ...i, cantidad } : i))
  }, [])
  const vaciar = useCallback(() => setBolsa([]), [])
  const unidades = bolsa.reduce((s, i) => s + i.cantidad, 0)

  /* Toasts */
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)
  const toast = useCallback((texto, opts = {}) => {
    const id = ++idRef.current
    setToasts((t) => [...t.slice(-2), { id, texto, tipo: opts.tipo || 'info', accion: opts.accion }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts.duracion || 3600)
  }, [])
  const cerrarToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  /* Buscador ⌘K */
  const [paleta, setPaleta] = useState(false)

  const value = {
    user, perfil, setPerfil, admin, salir,
    productos, porId, errorDatos,
    bolsa, agregar, cambiarCantidad, vaciar, unidades, bolsaAbierta, setBolsaAbierta,
    toasts, toast, cerrarToast,
    paleta, setPaleta,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

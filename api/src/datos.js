// Fuente de datos: Supabase (PostgreSQL) si hay credenciales; si no, catálogo en memoria (modo demo).
import { CATALOGO_INICIAL } from './catalogo.js'

let sb = null
export let modo = 'demo'

export async function iniciarDatos() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) { console.log('[datos] Sin SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY: modo demo en memoria'); return }
  const { createClient } = await import('@supabase/supabase-js')
  sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  modo = 'supabase'
  console.log('[datos] Conectado a Supabase')
}

const aProducto = (r) => ({
  id: r.id, nombre: r.nombre, principio: r.principio, presentacion: r.presentacion, laboratorio: r.laboratorio,
  categoria: r.categoria, forma: r.forma, precio: Number(r.precio), stock: r.stock, stockMinimo: r.stock_minimo,
  requiereReceta: r.requiere_receta, lote: r.lote, vencimiento: r.vencimiento, descripcion: r.descripcion, activo: r.activo,
})
const memoria = { productos: CATALOGO_INICIAL.map((p) => ({ ...p, activo: true })), reservas: [] }

export async function listarProductos() {
  if (!sb) return memoria.productos
  const { data, error } = await sb.from('productos').select('*')
  if (error) throw error
  return data.map(aProducto)
}
export async function obtenerProducto(id) {
  if (!sb) return memoria.productos.find((p) => p.id === id) || null
  const { data, error } = await sb.from('productos').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? aProducto(data) : null
}
export async function listarReservas() {
  if (!sb) return memoria.reservas
  const { data, error } = await sb.from('reservas').select('*')
  if (error) throw error
  return data.map((r) => ({ ...r, total: Number(r.total), creadoEn: Date.parse(r.creado_en), expiraEn: Date.parse(r.expira_en) }))
}

/** Verifica el JWT de Supabase Auth y que el usuario esté en la tabla `admins`. */
export async function verificarAdmin(token) {
  if (!sb) return null
  const { data, error } = await sb.auth.getUser(token)
  if (error || !data.user) return null
  const a = await sb.from('admins').select('uid').eq('uid', data.user.id).maybeSingle()
  return a.data ? data.user : null
}

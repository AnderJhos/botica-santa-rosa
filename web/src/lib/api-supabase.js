// Capa de datos (API interna) sobre Supabase: PostgreSQL + Auth + Realtime.
import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config'

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

const err = (e) => { if (e) throw new Error(e.message) }

/* ── Mapeo filas (snake_case) ⇄ objetos de la app (camelCase) ── */
const aProducto = (r) => ({
  id: r.id, nombre: r.nombre, principio: r.principio, presentacion: r.presentacion, laboratorio: r.laboratorio,
  categoria: r.categoria, forma: r.forma, precio: Number(r.precio), stock: r.stock, stockMinimo: r.stock_minimo,
  requiereReceta: r.requiere_receta, lote: r.lote, vencimiento: r.vencimiento, tono: r.tono, descripcion: r.descripcion,
  activo: r.activo, creadoEn: Date.parse(r.creado_en),
})
const deProducto = (p) => ({
  nombre: p.nombre, principio: p.principio, presentacion: p.presentacion, laboratorio: p.laboratorio,
  categoria: p.categoria, forma: p.forma, precio: Number(p.precio), stock: Number(p.stock), stock_minimo: Number(p.stockMinimo),
  requiere_receta: !!p.requiereReceta, lote: p.lote, vencimiento: p.vencimiento, tono: Number(p.tono ?? 240),
  descripcion: p.descripcion || '', activo: p.activo !== false, actualizado_en: new Date().toISOString(),
})
const aReserva = (r) => ({
  id: r.id, codigo: r.codigo, uid: r.uid, cliente: r.cliente, items: r.items, total: Number(r.total), receta: r.receta,
  nota: r.nota, estado: r.estado, historial: r.historial || [], creadoEn: Date.parse(r.creado_en), expiraEn: Date.parse(r.expira_en),
})
const aTratamiento = (r) => ({
  id: r.id, medicamento: r.medicamento, dosis: r.dosis, horas: r.horas, dias: r.dias, inicio: r.inicio, tomas: r.tomas || {},
  creadoEn: Date.parse(r.creado_en),
})

/** Suscripción en vivo: carga inicial + recarga ante cualquier cambio (Realtime). */
function enVivo(tabla, filtro, cargar, cb, onError) {
  let vivo = true
  const refrescar = () => cargar().then((d) => vivo && cb(d)).catch((e) => onError?.(e))
  refrescar()
  const canal = sb.channel(`${tabla}-${filtro || 'all'}-${Math.random().toString(36).slice(2, 7)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: tabla, ...(filtro ? { filter: filtro } : {}) }, refrescar)
    .subscribe()
  return () => { vivo = false; sb.removeChannel(canal) }
}

/* ── Perfil y roles ── */
export async function asegurarPerfil(user, extra = {}) {
  const { data, error } = await sb.from('perfiles').select('*').eq('id', user.uid).maybeSingle()
  err(error)
  if (!data) {
    const nuevo = { id: user.uid, email: user.email, nombre: extra.nombre || user.displayName || '', telefono: extra.telefono || '' }
    const r = await sb.from('perfiles').upsert(nuevo).select().single(); err(r.error)
    return r.data
  }
  if (Object.keys(extra).length) { const r = await sb.from('perfiles').update(extra).eq('id', user.uid).select().single(); err(r.error); return r.data }
  return data
}
export async function actualizarPerfil(uid, d) { const { error } = await sb.from('perfiles').update(d).eq('id', uid); err(error) }
export async function esAdmin(uid) {
  const { data } = await sb.from('admins').select('uid').eq('uid', uid).maybeSingle()
  return !!data
}

/* ── Productos ── */
export function escucharProductos(cb, onError) {
  return enVivo('productos', null, async () => {
    const { data, error } = await sb.from('productos').select('*').order('nombre'); err(error)
    return data.map(aProducto)
  }, cb, onError)
}
export async function guardarProducto(p) {
  const fila = deProducto(p)
  if (p.id) { const { error } = await sb.from('productos').update(fila).eq('id', p.id); err(error); return { id: p.id } }
  const id = p.nombre.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6)
  const { error } = await sb.from('productos').insert({ id, ...fila }); err(error)
  return { id }
}
export async function eliminarProducto(id) { const { error } = await sb.from('productos').delete().eq('id', id); err(error) }
export async function sembrarCatalogo() {
  const { CATALOGO_INICIAL } = await import('../data/catalogo')
  const { error } = await sb.from('productos').upsert(CATALOGO_INICIAL.map((p) => ({ id: p.id, ...deProducto(p) })))
  err(error)
}

/* ── Reservas: la lógica crítica (validar y descontar stock) vive en funciones SQL atómicas ── */
export async function crearReserva({ cliente, items, receta, nota }) {
  const { data, error } = await sb.rpc('crear_reserva', {
    p_items: items.map((i) => ({ id: i.id, cantidad: i.cantidad })),
    p_cliente: cliente, p_receta: receta, p_nota: nota || '',
  })
  err(error)
  return aReserva(data)
}
export function escucharMisReservas(uid, cb, onError) {
  return enVivo('reservas', `uid=eq.${uid}`, async () => {
    const { data, error } = await sb.from('reservas').select('*').eq('uid', uid).order('creado_en', { ascending: false }); err(error)
    return data.map(aReserva)
  }, cb, onError)
}
export function escucharReservas(cb, onError) {
  return enVivo('reservas', null, async () => {
    const { data, error } = await sb.from('reservas').select('*').order('creado_en', { ascending: false }); err(error)
    return data.map(aReserva)
  }, cb, onError)
}
export async function cambiarEstado(reserva, estado) {
  const { error } = await sb.rpc('cambiar_estado_reserva', { p_id: reserva.id, p_estado: estado }); err(error)
}

/* ── Pastillero ── */
export function escucharPastillero(uid, cb, onError) {
  return enVivo('pastillero', `uid=eq.${uid}`, async () => {
    const { data, error } = await sb.from('pastillero').select('*').eq('uid', uid).order('creado_en'); err(error)
    return data.map(aTratamiento)
  }, cb, onError)
}
export async function agregarTratamiento(uid, t) {
  const { error } = await sb.from('pastillero').insert({ uid, medicamento: t.medicamento, dosis: t.dosis, horas: t.horas, dias: t.dias, inicio: t.inicio }); err(error)
}
export async function eliminarTratamiento(_uid, id) { const { error } = await sb.from('pastillero').delete().eq('id', id); err(error) }
export async function marcarToma(_uid, t, fecha, hora) {
  const ya = t.tomas?.[fecha] || []
  const tomas = { ...t.tomas, [fecha]: ya.includes(hora) ? ya.filter((h) => h !== hora) : [...ya, hora] }
  const { error } = await sb.from('pastillero').update({ tomas }).eq('id', t.id); err(error)
}

/* ── Autenticación (Supabase Auth) ── */
const aUsuario = (u) => (u ? { uid: u.id, email: u.email, displayName: u.user_metadata?.nombre || u.user_metadata?.full_name || '' } : null)
export function onSesion(cb) {
  let prev // undefined = aún no avisamos; así también se avisa cuando NO hay sesión
  const emitir = (u) => { const n = aUsuario(u); if (prev === undefined || n?.uid !== prev?.uid) { prev = n; cb(n) } }
  sb.auth.getSession().then(({ data }) => emitir(data.session?.user))
  const { data } = sb.auth.onAuthStateChange((_e, s) => setTimeout(() => emitir(s?.user), 0))
  return () => data.subscription.unsubscribe()
}
const authErr = (e) => {
  if (!e) return
  const m = e.message || ''
  const x = new Error(m)
  x.code = /Invalid login/i.test(m) ? 'auth/invalid-credential' : /already registered/i.test(m) ? 'auth/email-already-in-use'
    : /at least 6/i.test(m) ? 'auth/weak-password' : /invalid.*email|email.*invalid/i.test(m) ? 'auth/invalid-email'
    : /not confirmed/i.test(m) ? 'auth/no-confirmado' : /rate limit|security purposes/i.test(m) ? 'auth/too-many-requests'
    : /different from the old/i.test(m) ? 'auth/misma-clave' : ''
  throw x
}
export async function ingresar(email, pass) { const { error } = await sb.auth.signInWithPassword({ email, password: pass }); authErr(error) }
export async function registrar(nombre, email, pass) {
  const { data, error } = await sb.auth.signUp({ email, password: pass, options: { data: { nombre } } })
  authErr(error)
  if (!data.session) { const e = new Error('Te enviamos un correo para confirmar tu cuenta. Ábrelo y luego ingresa.'); e.code = 'auth/confirmar'; throw e }
}
export async function ingresarGoogle() {
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/cuenta` } })
  authErr(error)
}
export async function recuperarClave(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/nueva-clave` })
  authErr(error)
}
export async function cambiarClave(pass) { const { error } = await sb.auth.updateUser({ password: pass }); authErr(error) }
export async function salir() { await sb.auth.signOut() }

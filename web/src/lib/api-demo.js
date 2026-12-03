// Backend de demostración: misma API que api-supabase.js, guardada en localStorage.
// Se usa solo mientras no haya configuración de Supabase (ver supabase-config.js).
import { NEGOCIO } from '../config/negocio'
import { CATALOGO_INICIAL } from '../data/catalogo'
import { codigoReserva, validarLinea } from './reglas'

const KEY = 'sr-demo-db-v1'
const subs = new Set()
const uid = () => Math.random().toString(36).slice(2, 12)
const delay = (v, t = 220) => new Promise((r) => setTimeout(() => r(v), t))

function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY))
    if (d) return d
  } catch { /* vacío */ }
  const ahora = Date.now()
  return {
    productos: Object.fromEntries(CATALOGO_INICIAL.map((p) => [p.id, { ...p, activo: true, creadoEn: ahora }])),
    reservas: {},
    usuarios: { 'demo-admin': { nombre: 'Q.F. de turno', email: 'farmaceutico@demo.pe', telefono: '', creadoEn: ahora } },
    cuentas: { 'farmaceutico@demo.pe': { uid: 'demo-admin', pass: 'demo1234' } },
    admins: { 'demo-admin': true },
    pastillero: {},
    sesion: null,
  }
}
let DB = cargar()
function guardar() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)) } catch { /* sin almacenamiento */ }
  subs.forEach((f) => f())
}
function suscribir(fn) { fn(); subs.add(fn); return () => subs.delete(fn) }
window.addEventListener('storage', (e) => { if (e.key === KEY) { DB = cargar(); subs.forEach((f) => f()) } })

/* Perfil */
export async function asegurarPerfil(user, extra = {}) {
  DB.usuarios[user.uid] = { nombre: '', email: user.email, telefono: '', creadoEn: Date.now(), ...DB.usuarios[user.uid], ...extra }
  guardar()
  return { id: user.uid, ...DB.usuarios[user.uid] }
}
export async function actualizarPerfil(id, data) { DB.usuarios[id] = { ...DB.usuarios[id], ...data }; guardar() }
export async function esAdmin(id) { return !!DB.admins[id] }

/* Productos */
export function escucharProductos(cb) {
  return suscribir(() => cb(Object.entries(DB.productos).map(([id, p]) => ({ ...p, id })).sort((a, b) => a.nombre.localeCompare(b.nombre))))
}
export async function guardarProducto({ id, ...data }) {
  const pid = id || data.nombre.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') + '-' + uid().slice(0, 4)
  DB.productos[pid] = {
    ...DB.productos[pid], ...data,
    precio: Number(data.precio), stock: Number(data.stock), stockMinimo: Number(data.stockMinimo), tono: Number(data.tono ?? 240),
    actualizadoEn: Date.now(),
  }
  guardar(); return delay({ id: pid })
}
export async function eliminarProducto(id) { delete DB.productos[id]; guardar() }
export async function sembrarCatalogo() {
  CATALOGO_INICIAL.forEach((p) => { DB.productos[p.id] = { ...p, activo: true, creadoEn: Date.now() } }); guardar()
}

/* Reservas */
export async function crearReserva({ uid: u, cliente, items, receta, nota }) {
  await delay(null, 650)
  if (!items.length) throw new Error('Tu bolsa está vacía.')
  const lineas = items.map((i) => {
    const p = DB.productos[i.id] ? { ...DB.productos[i.id], id: i.id } : null
    const err = validarLinea(p, i.cantidad, receta, NEGOCIO.maxPorProducto)
    if (err) throw new Error(err)
    return { p, cant: i.cantidad }
  })
  lineas.forEach(({ p, cant }) => { DB.productos[p.id].stock -= cant })
  const ahora = Date.now()
  const id = uid()
  const r = {
    codigo: codigoReserva(), uid: u, cliente,
    items: lineas.map(({ p, cant }) => ({ id: p.id, nombre: p.nombre, presentacion: p.presentacion, precio: p.precio, cantidad: cant, requiereReceta: !!p.requiereReceta })),
    total: Math.round(lineas.reduce((s, l) => s + l.p.precio * l.cant, 0) * 100) / 100,
    receta: lineas.some((l) => l.p.requiereReceta) ? receta : null,
    nota: nota || '', estado: 'pendiente', historial: [{ estado: 'pendiente', en: ahora }],
    creadoEn: ahora, expiraEn: ahora + NEGOCIO.horasReserva * 3600000,
  }
  DB.reservas[id] = r; guardar()
  return { id, ...r }
}
const listaReservas = (f) => Object.entries(DB.reservas).map(([id, r]) => ({ ...r, id })).filter(f).sort((a, b) => b.creadoEn - a.creadoEn)
export const escucharMisReservas = (u, cb) => suscribir(() => cb(listaReservas((r) => r.uid === u)))
export const escucharReservas = (cb) => suscribir(() => cb(listaReservas(() => true)))
export async function cambiarEstado(reserva, estado) {
  await delay(null, 200)
  const r = DB.reservas[reserva.id]
  if ((estado === 'cancelada' || estado === 'vencida') && !['cancelada', 'vencida', 'entregada'].includes(r.estado)) {
    r.items.forEach((i) => { if (DB.productos[i.id]) DB.productos[i.id].stock += i.cantidad })
  }
  r.estado = estado; r.historial = [...r.historial, { estado, en: Date.now() }]
  guardar()
}

/* Pastillero */
const pastillero = (u) => (DB.pastillero[u] ||= {})
export const escucharPastillero = (u, cb) => suscribir(() => cb(Object.entries(pastillero(u)).map(([id, t]) => ({ ...t, id })).sort((a, b) => a.creadoEn - b.creadoEn)))
export async function agregarTratamiento(u, t) { pastillero(u)[uid()] = { ...t, tomas: {}, creadoEn: Date.now() }; guardar() }
export async function eliminarTratamiento(u, id) { delete pastillero(u)[id]; guardar() }
export async function marcarToma(u, t, fecha, hora) {
  const x = pastillero(u)[t.id]; const ya = x.tomas[fecha] || []
  x.tomas = { ...x.tomas, [fecha]: ya.includes(hora) ? ya.filter((h) => h !== hora) : [...ya, hora] }
  guardar()
}

/* Autenticación simulada */
const sesionUser = () => {
  if (!DB.sesion) return null
  const u = DB.usuarios[DB.sesion]
  return u ? { uid: DB.sesion, email: u.email, displayName: u.nombre } : null
}
export function onSesion(cb) {
  let prev
  return suscribir(() => { const u = sesionUser(); if (prev === undefined || u?.uid !== prev?.uid) { prev = u; cb(u) } })
}
export async function ingresar(email, pass) {
  await delay(null, 400)
  const c = DB.cuentas[email.toLowerCase()]
  if (!c || c.pass !== pass) { const e = new Error('Correo o contraseña incorrectos.'); e.code = 'auth/invalid-credential'; throw e }
  DB.sesion = c.uid; guardar()
}
export async function registrar(nombre, email, pass) {
  await delay(null, 400)
  const k = email.toLowerCase()
  if (DB.cuentas[k]) { const e = new Error('Ese correo ya tiene cuenta.'); e.code = 'auth/email-already-in-use'; throw e }
  const id = uid()
  DB.cuentas[k] = { uid: id, pass }
  DB.usuarios[id] = { nombre, email: k, telefono: '', creadoEn: Date.now() }
  DB.sesion = id; guardar()
}
export async function ingresarGoogle() {
  const e = new Error('Google estará disponible cuando conectemos Supabase.'); e.code = 'demo/google'; throw e
}
export async function recuperarClave() { throw new Error('En modo demo no se envían correos.') }
export async function cambiarClave(pass) {
  const c = Object.values(DB.cuentas).find((x) => x.uid === DB.sesion)
  if (c) { c.pass = pass; guardar() }
}
export async function salir() { DB.sesion = null; guardar() }

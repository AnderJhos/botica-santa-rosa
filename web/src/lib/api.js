// Fachada de la API interna: delega en Supabase o en el modo demo según la configuración.
import { MODO_DEMO } from './supabase-config'
export { MODO_DEMO }
export * from './reglas'

const cargar = MODO_DEMO ? () => import('./api-demo') : () => import('./api-supabase')
let impl = null
const listo = cargar().then((m) => (impl = m))

const llamar = (n) => async (...a) => { await listo; return impl[n](...a) }
const escuchar = (n) => (...a) => {
  let off = null, cancelado = false
  listo.then(() => { if (!cancelado) off = impl[n](...a) })
  return () => { cancelado = true; off?.() }
}

export const asegurarPerfil = llamar('asegurarPerfil')
export const actualizarPerfil = llamar('actualizarPerfil')
export const esAdmin = llamar('esAdmin')
export const guardarProducto = llamar('guardarProducto')
export const eliminarProducto = llamar('eliminarProducto')
export const sembrarCatalogo = llamar('sembrarCatalogo')
export const crearReserva = llamar('crearReserva')
export const cambiarEstado = llamar('cambiarEstado')
export const agregarTratamiento = llamar('agregarTratamiento')
export const eliminarTratamiento = llamar('eliminarTratamiento')
export const marcarToma = llamar('marcarToma')
export const ingresar = llamar('ingresar')
export const registrar = llamar('registrar')
export const ingresarGoogle = llamar('ingresarGoogle')
export const recuperarClave = llamar('recuperarClave')
export const cambiarClave = llamar('cambiarClave')
export const salir = llamar('salir')

export const escucharProductos = escuchar('escucharProductos')
export const escucharMisReservas = escuchar('escucharMisReservas')
export const escucharReservas = escuchar('escucharReservas')
export const escucharPastillero = escuchar('escucharPastillero')
export const onSesion = escuchar('onSesion')

export function mensajeAuth(e) {
  const c = e?.code || ''
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Correo o contraseña incorrectos.'
  if (c.includes('email-already-in-use')) return 'Ese correo ya tiene cuenta. Ingresa con tu contraseña.'
  if (c.includes('weak-password')) return 'Usa una contraseña de al menos 6 caracteres.'
  if (c.includes('invalid-email')) return 'Ese correo no parece válido.'
  if (c.includes('no-confirmado')) return 'Confirma tu correo: te enviamos un enlace al registrarte.'
  if (c.includes('confirmar')) return e.message
  if (c.includes('misma-clave')) return 'Esa ya es tu contraseña actual. Puedes ingresar con ella.'
  if (c.includes('too-many-requests')) return 'Demasiados intentos. Espera un momento y vuelve a probar.'
  if (c.includes('network')) return 'Sin conexión. Revisa tu internet.'
  return e?.message || 'Algo salió mal. Inténtalo de nuevo.'
}

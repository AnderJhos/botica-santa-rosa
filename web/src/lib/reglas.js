// Reglas de negocio puras: no dependen de la base de datos (se usan en la app y en las pruebas).
export const ms = (t) => (t?.toMillis ? t.toMillis() : typeof t === 'number' ? t : 0)

export const diasParaVencer = (fecha, hoy = new Date()) =>
  Math.ceil((new Date(fecha + 'T00:00:00') - new Date(hoy.toDateString())) / 86400000)
export const estaVencido = (p, hoy) => diasParaVencer(p.vencimiento, hoy) < 0
export const stockBajo = (p) => p.stock <= p.stockMinimo
export const porVencer = (p, hoy) => { const d = diasParaVencer(p.vencimiento, hoy); return d >= 0 && d <= 90 }
export const disponible = (p) => p.stock > 0 && !estaVencido(p) && p.activo !== false

export const codigoReserva = () => {
  const abc = 'ACDEFGHJKMNPRTUVWXY34679'
  let s = ''
  for (let i = 0; i < 4; i++) s += abc[Math.floor(Math.random() * abc.length)]
  return `SR-${s}`
}

export const ESTADOS = {
  pendiente: { label: 'Recibida', tono: '' },
  preparando: { label: 'Preparando', tono: 'tag-warn' },
  lista: { label: 'Lista para recoger', tono: 'tag-accent' },
  entregada: { label: 'Entregada', tono: 'tag-ok' },
  cancelada: { label: 'Cancelada', tono: 'tag-danger' },
  vencida: { label: 'Vencida', tono: 'tag-danger' },
}
export const FLUJO = ['pendiente', 'preparando', 'lista', 'entregada']
export const siguienteEstado = (e) => FLUJO[FLUJO.indexOf(e) + 1] || null
export const reservaExpirada = (r, ahora = Date.now()) => r.estado === 'pendiente' && ms(r.expiraEn) > 0 && ms(r.expiraEn) < ahora

/** Valida una línea de reserva contra el producto. Devuelve un mensaje de error o null. */
export function validarLinea(p, cant, receta, max) {
  if (!p) return 'El producto ya no está en el catálogo.'
  if (cant < 1 || cant > max) return `Máximo ${max} unidades de “${p.nombre}”.`
  if (estaVencido(p) || p.activo === false) return `“${p.nombre}” no está disponible.`
  if (p.stock < cant) return `Solo quedan ${p.stock} de “${p.nombre}”.`
  if (p.requiereReceta && !(receta?.medico && receta?.cmp)) return `“${p.nombre}” necesita los datos de tu receta.`
  return null
}

/** Dosis de hoy del pastillero, ordenadas por hora. */
export function dosisDeHoy(tratamientos, hoy = new Date()) {
  const f = fechaISO(hoy)
  return tratamientos
    .filter((t) => {
      const ini = new Date(t.inicio + 'T00:00:00')
      const fin = new Date(ini); fin.setDate(fin.getDate() + Number(t.dias) - 1)
      return new Date(f + 'T00:00:00') >= ini && new Date(f + 'T00:00:00') <= fin
    })
    .flatMap((t) => t.horas.map((h) => ({ t, hora: h, tomada: (t.tomas?.[f] || []).includes(h) })))
    .sort((a, b) => a.hora.localeCompare(b.hora))
}
export const fechaISO = (d = new Date()) => {
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`
}

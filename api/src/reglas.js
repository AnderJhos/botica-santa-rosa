// Reglas de negocio compartidas con el frontend.
export const NEGOCIO = {
  nombre: 'Botica Santa Rosa',
  direccion: 'Jr. Áncash 845, El Tambo, Huancayo',
  telefono: '+51 964 000 000',
  horario: [
    { dias: [1, 2, 3, 4, 5, 6], abre: '07:30', cierra: '22:00', etiqueta: 'Lunes a sábado' },
    { dias: [0], abre: '08:00', cierra: '14:00', etiqueta: 'Domingos y feriados' },
  ],
  horasReserva: 48,
  maxPorProducto: 5,
  zonaHoraria: 'America/Lima',
}

export const CATEGORIAS = [
  { id: 'dolor', nombre: 'Dolor y fiebre' },
  { id: 'respiratorio', nombre: 'Gripe y respiratorio' },
  { id: 'digestivo', nombre: 'Digestivo' },
  { id: 'vitaminas', nombre: 'Vitaminas' },
  { id: 'cronicos', nombre: 'Tratamientos crónicos' },
  { id: 'bebes', nombre: 'Bebés y niños' },
  { id: 'cuidado', nombre: 'Cuidado personal' },
  { id: 'botiquin', nombre: 'Botiquín' },
]

const DIA = 86400000
export const hoyLima = () => new Date(new Date().toLocaleString('en-US', { timeZone: NEGOCIO.zonaHoraria }))
export const diasParaVencer = (fecha, hoy = hoyLima()) =>
  Math.ceil((new Date(fecha + 'T00:00:00') - new Date(hoy.toDateString())) / DIA)
export const estaVencido = (p, hoy) => diasParaVencer(p.vencimiento, hoy) < 0
export const stockBajo = (p) => p.stock <= p.stockMinimo
export const porVencer = (p, hoy) => { const d = diasParaVencer(p.vencimiento, hoy); return d >= 0 && d <= 90 }
export const disponible = (p) => p.stock > 0 && !estaVencido(p) && p.activo !== false

export function estadoHorario(fecha = hoyLima()) {
  const toMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b }
  const min = fecha.getHours() * 60 + fecha.getMinutes()
  const t = NEGOCIO.horario.find((x) => x.dias.includes(fecha.getDay()))
  const abierto = !!t && min >= toMin(t.abre) && min < toMin(t.cierra)
  return { abierto, hoy: t ? `${t.abre}–${t.cierra}` : 'cerrado' }
}

export const normalizar = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Vista pública de un producto: oculta datos internos (stock mínimo). */
export const publico = (p) => ({
  id: p.id, nombre: p.nombre, principio: p.principio, presentacion: p.presentacion, laboratorio: p.laboratorio,
  categoria: p.categoria, forma: p.forma, precio: p.precio, stock: p.stock, requiereReceta: !!p.requiereReceta,
  lote: p.lote, vencimiento: p.vencimiento, disponible: disponible(p), descripcion: p.descripcion,
})

// Traducción del principio activo (español) al nombre genérico usado por openFDA (inglés).
export const GENERICO_FDA = {
  paracetamol: 'acetaminophen', ibuprofeno: 'ibuprofen', naproxeno: 'naproxen', loratadina: 'loratadine',
  salbutamol: 'albuterol', amoxicilina: 'amoxicillin', omeprazol: 'omeprazole', metformina: 'metformin',
  losartan: 'losartan', atorvastatina: 'atorvastatin', simeticona: 'simethicone', clorfenamina: 'chlorpheniramine',
  'acido ascorbico': 'ascorbic acid', 'oxido de zinc': 'zinc oxide', 'cloruro de sodio': 'sodium chloride',
  hierro: 'ferrous sulfate', ambroxol: 'ambroxol',
}
export function genericoFDA(p) {
  const t = normalizar(`${p.principio} ${p.nombre}`)
  const k = Object.keys(GENERICO_FDA).find((x) => t.includes(x))
  return k ? GENERICO_FDA[k] : null
}

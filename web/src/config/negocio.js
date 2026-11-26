// Datos del negocio — cambia este archivo para usar los datos reales del cliente.
export const NEGOCIO = {
  nombre: 'Botica Santa Rosa',
  corto: 'Santa Rosa',
  slogan: 'Tu botica de barrio, con stock en vivo.',
  ciudad: 'Huancayo',
  direccion: 'Jr. Áncash 845, El Tambo, Huancayo',
  referencia: 'A media cuadra del parque Peñaloza',
  telefono: '+51 964 000 000',
  whatsapp: '51964000000',
  ruc: '20600000000',
  quimico: 'Q.F. Rosa Huamán · C.Q.F.P. 00000',
  // 0 = domingo … 6 = sábado
  horario: [
    { dias: [1, 2, 3, 4, 5, 6], abre: '07:30', cierra: '22:00', etiqueta: 'Lunes a sábado' },
    { dias: [0], abre: '08:00', cierra: '14:00', etiqueta: 'Domingos y feriados' },
  ],
  coords: { lat: -12.0573, lng: -75.2141 },
  horasReserva: 48,
  maxPorProducto: 5,
}

export function estadoHorario(fecha = new Date()) {
  const dia = fecha.getDay()
  const min = fecha.getHours() * 60 + fecha.getMinutes()
  const toMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b }
  const tramo = NEGOCIO.horario.find((t) => t.dias.includes(dia))
  if (tramo && min >= toMin(tramo.abre) && min < toMin(tramo.cierra)) {
    const resta = toMin(tramo.cierra) - min
    return { abierto: true, texto: resta <= 60 ? `Cierra en ${resta} min` : `Abierto hasta las ${tramo.cierra}` }
  }
  // próxima apertura
  for (let i = 0; i < 7; i++) {
    const d = (dia + i) % 7
    const t = NEGOCIO.horario.find((x) => x.dias.includes(d))
    if (!t) continue
    if (i === 0 && min < toMin(t.abre)) return { abierto: false, texto: `Abre hoy a las ${t.abre}` }
    if (i === 1) return { abierto: false, texto: `Abre mañana a las ${t.abre}` }
    if (i > 1) return { abierto: false, texto: `Abre a las ${t.abre}` }
  }
  return { abierto: false, texto: 'Cerrado' }
}

export const soles = (n) => `S/ ${Number(n || 0).toFixed(2)}`

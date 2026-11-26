import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import { listarProductos, obtenerProducto, listarReservas, verificarAdmin, modo } from './datos.js'
import {
  NEGOCIO, CATEGORIAS, estadoHorario, normalizar, publico, disponible, stockBajo, porVencer, estaVencido,
  diasParaVencer, genericoFDA,
} from './reglas.js'
import { OPENAPI } from './openapi.js'

export function crearApp() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1) // Render pone un proxy delante
  app.use(helmet({ contentSecurityPolicy: false }))
  const origenes = (process.env.CORS_ORIGINS || '*').split(',').map((s) => s.trim())
  app.use(cors({ origin: origenes.includes('*') ? true : origenes }))
  app.use(express.json({ limit: '100kb' }))
  app.use('/api/', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }))

  const envolver = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

  /* ── Sistema ── */
  app.get('/', (_req, res) => res.json({ api: `${NEGOCIO.nombre} API`, version: '1.0.0', docs: '/docs', salud: '/salud' }))
  app.get('/salud', (_req, res) => res.json({ ok: true, modo, hora: new Date().toISOString() }))
  app.get('/openapi.json', (_req, res) => res.json(OPENAPI))
  app.get('/docs', (_req, res) => res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>API · ${NEGOCIO.nombre}</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css"></head><body><div id="ui"></div><script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#ui'})</script></body></html>`))

  /* ── Público ── */
  app.get('/api/v1/negocio', (_req, res) => {
    res.json({ ...NEGOCIO, estado: estadoHorario() })
  })
  app.get('/api/v1/categorias', envolver(async (_req, res) => {
    const ps = await listarProductos()
    res.json(CATEGORIAS.map((c) => ({ ...c, total: ps.filter((p) => p.categoria === c.id && p.activo !== false).length })))
  }))
  app.get('/api/v1/productos', envolver(async (req, res) => {
    const { q = '', categoria, disponible: disp, receta, orden, limite = '100' } = req.query
    let ps = (await listarProductos()).filter((p) => p.activo !== false)
    const t = normalizar(q).trim()
    if (t) ps = ps.filter((p) => t.split(/\s+/).every((x) => normalizar(`${p.nombre} ${p.principio} ${p.laboratorio} ${p.descripcion}`).includes(x)))
    if (categoria) ps = ps.filter((p) => p.categoria === categoria)
    if (disp === 'true') ps = ps.filter(disponible)
    if (receta === 'true') ps = ps.filter((p) => p.requiereReceta)
    if (receta === 'false') ps = ps.filter((p) => !p.requiereReceta)
    if (orden === 'precio') ps.sort((a, b) => a.precio - b.precio)
    else if (orden === 'stock') ps.sort((a, b) => b.stock - a.stock)
    else ps.sort((a, b) => a.nombre.localeCompare(b.nombre))
    const n = Math.min(Math.max(parseInt(limite, 10) || 100, 1), 200)
    res.json({ total: ps.length, datos: ps.slice(0, n).map(publico) })
  }))
  app.get('/api/v1/productos/:id', envolver(async (req, res) => {
    const p = await obtenerProducto(req.params.id)
    if (!p || p.activo === false) return res.status(404).json({ error: 'Producto no encontrado' })
    res.json(publico(p))
  }))

  /* ── API externa: openFDA (etiquetas de medicamentos), con caché de 24 h ── */
  const cache = new Map()
  app.get('/api/v1/productos/:id/info-tecnica', envolver(async (req, res) => {
    const p = await obtenerProducto(req.params.id)
    if (!p) return res.status(404).json({ error: 'Producto no encontrado' })
    const gen = genericoFDA(p)
    if (!gen) return res.json({ disponible: false, motivo: 'Sin equivalente en openFDA' })
    const hit = cache.get(gen)
    if (hit && Date.now() - hit.t < 86_400_000) return res.json(hit.v)
    const url = `https://api.fda.gov/drug/label.json?search=openfda.generic_name:%22${encodeURIComponent(gen)}%22&limit=1`
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (r.status === 404) { const v = { disponible: false, generico: gen, motivo: 'openFDA no tiene etiqueta' }; cache.set(gen, { t: Date.now(), v }); return res.json(v) }
    if (!r.ok) return res.status(502).json({ error: 'openFDA no respondió', estado: r.status })
    const j = await r.json()
    const e = j.results?.[0] || {}
    const corto = (a) => (Array.isArray(a) ? a[0] : a || '').replace(/\s+/g, ' ').slice(0, 700)
    const v = {
      disponible: true, generico: gen, fuente: 'openFDA · U.S. Food and Drug Administration', idioma: 'en',
      indicaciones: corto(e.indications_and_usage || e.purpose),
      advertencias: corto(e.warnings || e.boxed_warning),
      dosis: corto(e.dosage_and_administration || e.directions),
      actualizado: e.effective_time || null,
    }
    cache.set(gen, { t: Date.now(), v })
    res.json(v)
  }))

  /* ── Privado (personal de la botica) ── */
  async function soloAdmin(req, res, next) {
    const key = req.get('x-api-key')
    if (process.env.ADMIN_API_KEY && key === process.env.ADMIN_API_KEY) return next()
    const h = req.get('authorization') || ''
    if (h.startsWith('Bearer ')) {
      try { if (await verificarAdmin(h.slice(7))) return next() } catch { /* token inválido */ }
    }
    res.status(401).json({ error: 'No autorizado. Envía un token de administrador (Authorization: Bearer <JWT de Supabase>) o X-API-Key.' })
  }

  app.get('/api/v1/alertas', soloAdmin, envolver(async (_req, res) => {
    const ps = await listarProductos()
    res.json({
      stockBajo: ps.filter((p) => stockBajo(p) && !estaVencido(p)).map((p) => ({ id: p.id, nombre: p.nombre, stock: p.stock, minimo: p.stockMinimo, reponer: Math.max(p.stockMinimo * 3 - p.stock, 0) })),
      porVencer: ps.filter((p) => porVencer(p)).map((p) => ({ id: p.id, nombre: p.nombre, lote: p.lote, vencimiento: p.vencimiento, dias: diasParaVencer(p.vencimiento) })),
      vencidos: ps.filter((p) => estaVencido(p)).map((p) => ({ id: p.id, nombre: p.nombre, lote: p.lote, stock: p.stock })),
    })
  }))

  app.get('/api/v1/reportes/resumen', soloAdmin, envolver(async (req, res) => {
    const dias = Math.min(Math.max(parseInt(req.query.dias, 10) || 30, 1), 365)
    const desde = Date.now() - dias * 86_400_000
    const [ps, rs] = await Promise.all([listarProductos(), listarReservas()])
    const enRango = rs.filter((r) => (r.creadoEn || 0) >= desde)
    const porEstado = enRango.reduce((a, r) => ({ ...a, [r.estado]: (a[r.estado] || 0) + 1 }), {})
    const entregadas = enRango.filter((r) => r.estado === 'entregada')
    const unidades = {}
    enRango.filter((r) => r.estado !== 'cancelada').forEach((r) => r.items.forEach((i) => { unidades[i.nombre] = (unidades[i.nombre] || 0) + i.cantidad }))
    res.json({
      periodoDias: dias,
      reservas: { total: enRango.length, porEstado },
      ventasEntregadas: Math.round(entregadas.reduce((s, r) => s + r.total, 0) * 100) / 100,
      ticketPromedio: entregadas.length ? Math.round((entregadas.reduce((s, r) => s + r.total, 0) / entregadas.length) * 100) / 100 : 0,
      tasaCancelacion: enRango.length ? Math.round(((porEstado.cancelada || 0) + (porEstado.vencida || 0)) / enRango.length * 1000) / 10 : 0,
      masReservados: Object.entries(unidades).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([nombre, u]) => ({ nombre, unidades: u })),
      inventario: { productos: ps.length, valorSoles: Math.round(ps.reduce((s, p) => s + p.precio * p.stock, 0) * 100) / 100 },
    })
  }))

  app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }))
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error(err)
    res.status(500).json({ error: 'Error interno del servidor' })
  })
  return app
}

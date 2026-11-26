// Documentación OpenAPI 3.0 (se sirve en /openapi.json y se ve con Swagger UI en /docs).
const producto = {
  type: 'object',
  properties: {
    id: { type: 'string', example: 'ibuprofeno-400' }, nombre: { type: 'string', example: 'Ibuprofeno 400 mg' },
    principio: { type: 'string' }, presentacion: { type: 'string' }, laboratorio: { type: 'string' },
    categoria: { type: 'string', example: 'dolor' }, forma: { type: 'string', example: 'tableta' },
    precio: { type: 'number', example: 3.5 }, stock: { type: 'integer', example: 85 },
    requiereReceta: { type: 'boolean' }, lote: { type: 'string' }, vencimiento: { type: 'string', format: 'date' },
    disponible: { type: 'boolean' }, descripcion: { type: 'string' },
  },
}
const err = { description: 'Error', content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'string' } } } } } }

export const OPENAPI = {
  openapi: '3.0.3',
  info: {
    title: 'Botica Santa Rosa API',
    version: '1.0.0',
    description: 'API REST de la botica: catálogo con stock en vivo, alertas de inventario, reportes de reservas e información técnica de medicamentos (integración con openFDA).',
  },
  servers: [{ url: '/' }],
  tags: [{ name: 'Sistema' }, { name: 'Catálogo' }, { name: 'Externa' }, { name: 'Administración' }],
  components: {
    securitySchemes: {
      bearer: { type: 'http', scheme: 'bearer', description: 'JWT (access_token) de Supabase Auth de un usuario administrador' },
      apiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
    },
    schemas: { Producto: producto },
  },
  paths: {
    '/salud': { get: { tags: ['Sistema'], summary: 'Estado del servicio', responses: { 200: { description: 'OK' } } } },
    '/api/v1/negocio': { get: { tags: ['Catálogo'], summary: 'Datos del negocio y si está abierto ahora', responses: { 200: { description: 'OK' } } } },
    '/api/v1/categorias': { get: { tags: ['Catálogo'], summary: 'Categorías con número de productos', responses: { 200: { description: 'OK' } } } },
    '/api/v1/productos': {
      get: {
        tags: ['Catálogo'], summary: 'Buscar y filtrar productos',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Texto: nombre, principio activo, laboratorio' },
          { name: 'categoria', in: 'query', schema: { type: 'string' } },
          { name: 'disponible', in: 'query', schema: { type: 'boolean' }, description: 'Solo con stock y no vencidos' },
          { name: 'receta', in: 'query', schema: { type: 'boolean' } },
          { name: 'orden', in: 'query', schema: { type: 'string', enum: ['nombre', 'precio', 'stock'] } },
          { name: 'limite', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 200 } },
        ],
        responses: { 200: { description: 'Lista paginada', content: { 'application/json': { schema: { type: 'object', properties: { total: { type: 'integer' }, datos: { type: 'array', items: { $ref: '#/components/schemas/Producto' } } } } } } } },
      },
    },
    '/api/v1/productos/{id}': {
      get: { tags: ['Catálogo'], summary: 'Detalle de un producto', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK', content: { 'application/json': { schema: { $ref: '#/components/schemas/Producto' } } } }, 404: err } },
    },
    '/api/v1/productos/{id}/info-tecnica': {
      get: { tags: ['Externa'], summary: 'Indicaciones, advertencias y dosis desde openFDA (en inglés, caché 24 h)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK' }, 404: err, 502: err } },
    },
    '/api/v1/alertas': {
      get: { tags: ['Administración'], summary: 'Stock bajo, lotes por vencer (90 días) y vencidos', security: [{ bearer: [] }, { apiKey: [] }], responses: { 200: { description: 'OK' }, 401: err } },
    },
    '/api/v1/reportes/resumen': {
      get: { tags: ['Administración'], summary: 'Indicadores de reservas y ventas', security: [{ bearer: [] }, { apiKey: [] }],
        parameters: [{ name: 'dias', in: 'query', schema: { type: 'integer', default: 30 } }], responses: { 200: { description: 'OK' }, 401: err } },
    },
  },
}

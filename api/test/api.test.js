import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { crearApp } from '../src/app.js'
import { diasParaVencer, stockBajo, disponible, genericoFDA } from '../src/reglas.js'

let server, base
before(() => new Promise((r) => { server = crearApp().listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r() }) }))
after(() => server.close())

test('GET /salud responde ok', async () => {
  const r = await fetch(`${base}/salud`)
  assert.equal(r.status, 200)
  assert.equal((await r.json()).ok, true)
})
test('GET /api/v1/productos lista el catálogo', async () => {
  const j = await (await fetch(`${base}/api/v1/productos`)).json()
  assert.ok(j.total >= 20)
  assert.ok(!('stockMinimo' in j.datos[0]), 'no expone datos internos')
})
test('Búsqueda sin tildes encuentra "Losartán"', async () => {
  const j = await (await fetch(`${base}/api/v1/productos?q=losartan`)).json()
  assert.equal(j.datos[0].id, 'losartan-50')
})
test('Filtro receta=true devuelve solo productos con receta', async () => {
  const j = await (await fetch(`${base}/api/v1/productos?receta=true`)).json()
  assert.ok(j.datos.length > 0 && j.datos.every((p) => p.requiereReceta))
})
test('Producto inexistente devuelve 404', async () => {
  assert.equal((await fetch(`${base}/api/v1/productos/no-existe`)).status, 404)
})
test('Endpoints de administración exigen autenticación', async () => {
  assert.equal((await fetch(`${base}/api/v1/alertas`)).status, 401)
})
test('Con X-API-Key válida se obtienen alertas', async () => {
  process.env.ADMIN_API_KEY = 'clave-test'
  const r = await fetch(`${base}/api/v1/alertas`, { headers: { 'x-api-key': 'clave-test' } })
  assert.equal(r.status, 200)
  assert.ok(Array.isArray((await r.json()).stockBajo))
})
test('Reglas: vencimiento, stock bajo y disponibilidad', () => {
  const hoy = new Date('2026-11-26T10:00:00')
  assert.equal(diasParaVencer('2026-11-27', hoy), 1)
  assert.equal(stockBajo({ stock: 3, stockMinimo: 5 }), true)
  assert.equal(disponible({ stock: 0, vencimiento: '2030-01-01' }), false)
  assert.equal(genericoFDA({ principio: 'Paracetamol', nombre: 'Panadol' }), 'acetaminophen')
})

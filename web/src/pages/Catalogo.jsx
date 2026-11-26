import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { CATEGORIAS } from '../data/catalogo'
import { disponible } from '../lib/reglas'
import { buscar } from '../components/Paleta'
import { Celda, FichaProducto } from '../components/Producto'

const ORDEN = { relevancia: 'Relevancia', precio: 'Menor precio', stock: 'Más stock' }

export default function Catalogo() {
  const { productos, porId, errorDatos } = useApp()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') || ''
  const cat = sp.get('cat') || ''
  const orden = sp.get('orden') || 'relevancia'
  const soloStock = sp.get('stock') === '1'
  const sinReceta = sp.get('libre') === '1'
  const abierto = sp.get('p') ? porId[sp.get('p')] : null

  const set = useCallback((k, v) => {
    setSp((prev) => { const n = new URLSearchParams(prev); if (v) n.set(k, v); else n.delete(k); return n }, { replace: true })
  }, [setSp])

  const lista = useMemo(() => {
    let l = buscar(productos || [], q).filter((p) => p.activo !== false)
    if (cat) l = l.filter((p) => p.categoria === cat)
    if (soloStock) l = l.filter(disponible)
    if (sinReceta) l = l.filter((p) => !p.requiereReceta)
    if (orden === 'precio') l = [...l].sort((a, b) => a.precio - b.precio)
    if (orden === 'stock') l = [...l].sort((a, b) => b.stock - a.stock)
    return l
  }, [productos, q, cat, soloStock, sinReceta, orden])

  const conteo = useMemo(() => Object.fromEntries(CATEGORIAS.map((c) => [c.id, (productos || []).filter((p) => p.categoria === c.id).length])), [productos])
  const filtros = q || cat || soloStock || sinReceta

  return (
    <main className="cat wrap">
      <header className="cat-head">
        <h1>Catálogo <span className="mark">con stock real</span></h1>
        <p className="muted">El número que ves es lo que hay en el estante ahora mismo. Reserva y recoge en tienda.</p>
        <label className="cat-search">
          <Search size={19} aria-hidden="true" />
          <span className="sr-only">Buscar en el catálogo</span>
          <input className="input" type="search" placeholder="Busca por nombre, principio activo o síntoma" value={q} onChange={(e) => set('q', e.target.value)} />
          {q && <button className="btn btn-quiet btn-icon btn-sm" onClick={() => set('q', '')} aria-label="Limpiar búsqueda"><X size={16} /></button>}
        </label>
      </header>

      <div className="cat-layout">
        <aside className="cat-side" aria-label="Filtros">
          <div className="chips" role="radiogroup" aria-label="Categoría">
            <button role="radio" aria-checked={!cat} className={`chip ${!cat ? 'on' : ''}`} onClick={() => set('cat', '')}>Todo <span className="num">{productos?.length ?? ''}</span></button>
            {CATEGORIAS.map((c) => (
              <button key={c.id} role="radio" aria-checked={cat === c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => set('cat', cat === c.id ? '' : c.id)}>
                {c.nombre} <span className="num">{conteo[c.id] || ''}</span>
              </button>
            ))}
          </div>
          <div className="toggles">
            <label className="switch"><input type="checkbox" checked={soloStock} onChange={(e) => set('stock', e.target.checked ? '1' : '')} /><span aria-hidden="true" /> Solo con stock</label>
            <label className="switch"><input type="checkbox" checked={sinReceta} onChange={(e) => set('libre', e.target.checked ? '1' : '')} /><span aria-hidden="true" /> Sin receta</label>
            <label className="orden">Ordenar
              <select className="select" value={orden} onChange={(e) => set('orden', e.target.value === 'relevancia' ? '' : e.target.value)}>
                {Object.entries(ORDEN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>
        </aside>

        <section aria-live="polite" aria-busy={productos === null}>
          <p className="cat-count muted num">
            {productos === null ? 'Cargando…' : `${lista.length} ${lista.length === 1 ? 'producto' : 'productos'}`}
            {filtros && productos && <button className="linklike" onClick={() => setSp({}, { replace: true })}>Quitar filtros</button>}
          </p>
          {errorDatos && <p className="form-err">No pudimos conectar con la base de datos. Revisa tu conexión.</p>}
          {productos === null ? (
            <div className="blister">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skel" style={{ height: 228 }} />)}</div>
          ) : lista.length === 0 ? (
            <div className="vacio">
              <p className="vacio-t">No hay resultados{q ? ` para “${q}”` : ''}.</p>
              <p className="muted">Prueba con el principio activo (ej. “paracetamol”) o escríbenos por WhatsApp: si no lo tenemos, lo pedimos para el día siguiente.</p>
            </div>
          ) : (
            <div className="blister stagger">
              {lista.map((p) => <Celda key={p.id} p={p} onAbrir={(x) => set('p', x.id)} />)}
            </div>
          )}
        </section>
      </div>
      <FichaProducto p={abierto} onCerrar={() => set('p', '')} />
    </main>
  )
}

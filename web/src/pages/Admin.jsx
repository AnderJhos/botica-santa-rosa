import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Plus, Pencil, Trash2, MessageCircle, FileText, AlertTriangle, CalendarClock, PackageX, Search, X, Database } from 'lucide-react'
import { useApp } from '../lib/store'
import {
  escucharReservas, cambiarEstado, guardarProducto, eliminarProducto, sembrarCatalogo,
  ESTADOS, siguienteEstado, ms, reservaExpirada, stockBajo, porVencer, estaVencido, diasParaVencer,
} from '../lib/api'
import { NEGOCIO, soles } from '../config/negocio'
import { CATEGORIAS, FORMAS } from '../data/catalogo'
import { Pastilla } from '../components/Blister'
import { Linea } from './Cuenta'

const hora = (t) => new Date(ms(t)).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const esHoy = (t) => new Date(ms(t)).toDateString() === new Date().toDateString()

function useReservas() {
  const [lista, setLista] = useState(null)
  useEffect(() => escucharReservas(setLista, () => setLista([])), [])
  // Regla de negocio: una reserva pendiente que pasa las 48 h vence y devuelve el stock.
  const hechas = useRef(new Set())
  useEffect(() => {
    (lista || []).filter((r) => reservaExpirada(r) && !hechas.current.has(r.id)).forEach((r) => { hechas.current.add(r.id); cambiarEstado(r, 'vencida').catch(() => {}) })
  }, [lista])
  return lista
}

function Resumen({ reservas }) {
  const { productos } = useApp()
  const ps = productos || []
  const bajos = ps.filter((p) => stockBajo(p) && !estaVencido(p))
  const vencer = ps.filter((p) => porVencer(p))
  const vencidos = ps.filter((p) => estaVencido(p))
  const r = reservas || []
  const porAtender = r.filter((x) => x.estado === 'pendiente' || x.estado === 'preparando').length
  const listas = r.filter((x) => x.estado === 'lista').length
  const ventasHoy = r.filter((x) => x.estado === 'entregada' && x.historial?.some((h) => h.estado === 'entregada' && esHoy(h.en))).reduce((s, x) => s + x.total, 0)
  const valorInv = ps.reduce((s, p) => s + p.precio * p.stock, 0)
  return (
    <div className="resumen">
      <dl className="kpis">
        <div><dt>Por atender</dt><dd className="num">{porAtender}</dd></div>
        <div><dt>Listas para recoger</dt><dd className="num">{listas}</dd></div>
        <div><dt>Entregado hoy</dt><dd className="num">{soles(ventasHoy)}</dd></div>
        <div><dt>Valor en estante</dt><dd className="num">{soles(valorInv)}</dd></div>
      </dl>
      <div className="alertas">
        <section className="alerta">
          <h3><AlertTriangle size={17} /> Stock bajo <span className="num">{bajos.length}</span></h3>
          {bajos.length ? <ul>{bajos.map((p) => <li key={p.id}><span>{p.nombre}</span><span className="num tag tag-warn">{p.stock} / mín. {p.stockMinimo}</span></li>)}</ul> : <p className="muted small">Todo el estante está sobre el mínimo.</p>}
        </section>
        <section className="alerta">
          <h3><CalendarClock size={17} /> Vence en 90 días <span className="num">{vencer.length}</span></h3>
          {vencer.length ? <ul>{vencer.map((p) => <li key={p.id}><span>{p.nombre} <small className="muted num">{p.lote}</small></span><span className="num tag">{diasParaVencer(p.vencimiento)} días</span></li>)}</ul> : <p className="muted small">Ningún lote vence pronto.</p>}
        </section>
        <section className="alerta">
          <h3><PackageX size={17} /> Vencidos (retirar) <span className="num">{vencidos.length}</span></h3>
          {vencidos.length ? <ul>{vencidos.map((p) => <li key={p.id}><span>{p.nombre}</span><span className="num tag tag-danger">{p.stock} u.</span></li>)}</ul> : <p className="muted small">No hay productos vencidos a la venta.</p>}
        </section>
      </div>
    </div>
  )
}

function Pedidos({ reservas }) {
  const { toast } = useApp()
  const [ocupado, setOcupado] = useState(null)
  const [verHist, setVerHist] = useState(false)
  if (reservas === null) return <div className="skel" style={{ height: 300 }} />
  const cols = ['pendiente', 'preparando', 'lista']
  const hist = reservas.filter((r) => !cols.includes(r.estado))
  const mover = async (r, e) => {
    setOcupado(r.id)
    try {
      await cambiarEstado(r, e)
      toast(`${r.codigo}: ${ESTADOS[e].label.toLowerCase()}`, { tipo: 'ok' })
    } catch (er) { toast(er.message, { tipo: 'error' }) }
    setOcupado(null)
  }
  return (
    <>
      <div className="kanban">
        {cols.map((c) => {
          const items = reservas.filter((r) => r.estado === c)
          return (
            <section key={c} className="kcol" aria-label={ESTADOS[c].label}>
              <h3>{ESTADOS[c].label} <span className="num">{items.length}</span></h3>
              {!items.length && <p className="muted small kempty">{c === 'pendiente' ? 'Sin reservas nuevas.' : 'Nada en esta etapa.'}</p>}
              <AnimatePresence initial={false}>
                {items.map((r) => {
                  const sig = siguienteEstado(r.estado)
                  const tel = (r.cliente?.telefono || '').replace(/\D/g, '').slice(-9)
                  const msg = r.estado === 'lista' || sig === 'lista'
                    ? `Hola ${r.cliente?.nombre?.split(' ')[0] || ''}, tu reserva ${r.codigo} en ${NEGOCIO.nombre} está lista para recoger. Total: ${soles(r.total)}.`
                    : `Hola ${r.cliente?.nombre?.split(' ')[0] || ''}, te escribimos de ${NEGOCIO.nombre} por tu reserva ${r.codigo}.`
                  return (
                    <motion.article key={r.id} layout className="kcard"
                      initial={{ opacity: 0, transform: 'scale(0.97)' }} animate={{ opacity: 1, transform: 'scale(1)' }} exit={{ opacity: 0, transform: 'scale(0.97)', transition: { duration: 0.12 } }}
                      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
                      <header><strong className="num">{r.codigo}</strong><span className="muted small">{hora(r.creadoEn)}</span></header>
                      <p className="kc-n">{r.cliente?.nombre}</p>
                      <ul className="kc-items">{r.items.map((i) => <li key={i.id}><span className="num">{i.cantidad}×</span> {i.nombre}</li>)}</ul>
                      {r.receta && <p className="kc-rx"><FileText size={13} /> Receta: {r.receta.medico} · CMP <span className="num">{r.receta.cmp}</span></p>}
                      {r.nota && <p className="kc-nota">“{r.nota}”</p>}
                      <footer>
                        <strong className="num">{soles(r.total)}</strong>
                        <div className="kc-act">
                          {tel && <a className="btn btn-quiet btn-icon btn-sm" href={`https://wa.me/51${tel}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${r.cliente?.nombre}`}><MessageCircle size={16} /></a>}
                          <button className="btn btn-quiet btn-sm" disabled={ocupado === r.id} onClick={() => mover(r, 'cancelada')}>Cancelar</button>
                          {sig && <button className="btn btn-primary btn-sm" disabled={ocupado === r.id} onClick={() => mover(r, sig)}>{sig === 'preparando' ? 'Preparar' : sig === 'lista' ? 'Marcar lista' : 'Entregar'}</button>}
                        </div>
                      </footer>
                    </motion.article>
                  )
                })}
              </AnimatePresence>
            </section>
          )
        })}
      </div>
      <section className="hist">
        <button className="btn btn-ghost btn-sm" onClick={() => setVerHist((v) => !v)} aria-expanded={verHist}>{verHist ? 'Ocultar' : 'Ver'} historial ({hist.length})</button>
        {verHist && (
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Código</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th></tr></thead>
              <tbody>{hist.map((r) => (
                <tr key={r.id}><td className="num">{r.codigo}</td><td>{r.cliente?.nombre}</td><td className="num">{hora(r.creadoEn)}</td><td className="num">{soles(r.total)}</td>
                  <td><span className={`tag ${ESTADOS[r.estado]?.tono}`}>{ESTADOS[r.estado]?.label}</span></td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}

const VACIO = { nombre: '', principio: '', presentacion: '', laboratorio: '', categoria: 'dolor', forma: 'tableta', precio: '', stock: '', stockMinimo: 5, requiereReceta: false, lote: '', vencimiento: '', tono: 240, descripcion: '', activo: true }

function FormProducto({ inicial, onCerrar }) {
  const { toast } = useApp()
  const [f, setF] = useState(inicial)
  const [err, setErr] = useState('')
  const [g, setG] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  async function guardar(e) {
    e.preventDefault(); setErr('')
    if (f.nombre.trim().length < 3) return setErr('El nombre es obligatorio.')
    if (!(Number(f.precio) > 0)) return setErr('El precio debe ser mayor a 0.')
    if (!(Number(f.stock) >= 0) || !Number.isInteger(Number(f.stock))) return setErr('El stock debe ser un número entero desde 0.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.vencimiento)) return setErr('Indica la fecha de vencimiento del lote.')
    if (!f.lote.trim()) return setErr('Indica el número de lote.')
    setG(true)
    try { await guardarProducto(f); toast(f.id ? 'Producto actualizado' : 'Producto creado', { tipo: 'ok' }); onCerrar() }
    catch (er) { setErr(er.message) }
    setG(false)
  }
  return (
    <motion.div className="modal-back" onMouseDown={onCerrar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      <motion.form className="modal prod-form" onSubmit={guardar} noValidate onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="pf-t"
        initial={{ opacity: 0, transform: 'scale(0.96)' }} animate={{ opacity: 1, transform: 'scale(1)' }} exit={{ opacity: 0, transform: 'scale(0.98)', transition: { duration: 0.12 } }}
        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}>
        <header className="pf-h">
          <Pastilla forma={f.forma} tono={f.tono} size={44} />
          <h2 id="pf-t">{f.id ? 'Editar producto' : 'Nuevo producto'}</h2>
          <button type="button" className="btn btn-quiet btn-icon btn-sm" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <div className="pf-grid">
          <div className="field span2"><label htmlFor="f-n">Nombre comercial</label><input id="f-n" className="input" value={f.nombre} onChange={set('nombre')} /></div>
          <div className="field"><label htmlFor="f-pa">Principio activo</label><input id="f-pa" className="input" value={f.principio} onChange={set('principio')} /></div>
          <div className="field"><label htmlFor="f-l">Laboratorio</label><input id="f-l" className="input" value={f.laboratorio} onChange={set('laboratorio')} /></div>
          <div className="field span2"><label htmlFor="f-pr">Presentación</label><input id="f-pr" className="input" value={f.presentacion} onChange={set('presentacion')} placeholder="Caja x 10 tabletas" /></div>
          <div className="field"><label htmlFor="f-c">Categoría</label><select id="f-c" className="select" value={f.categoria} onChange={set('categoria')}>{CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></div>
          <div className="field"><label htmlFor="f-f">Forma</label><select id="f-f" className="select" value={f.forma} onChange={set('forma')}>{FORMAS.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="field"><label htmlFor="f-p">Precio (S/)</label><input id="f-p" className="input num" type="number" step="0.1" min="0" value={f.precio} onChange={set('precio')} /></div>
          <div className="field"><label htmlFor="f-s">Stock</label><input id="f-s" className="input num" type="number" min="0" value={f.stock} onChange={set('stock')} /></div>
          <div className="field"><label htmlFor="f-m">Stock mínimo</label><input id="f-m" className="input num" type="number" min="0" value={f.stockMinimo} onChange={set('stockMinimo')} /><span className="hint">Debajo de esto aparece la alerta.</span></div>
          <div className="field"><label htmlFor="f-lo">Lote</label><input id="f-lo" className="input num" value={f.lote} onChange={set('lote')} /></div>
          <div className="field"><label htmlFor="f-v">Vencimiento</label><input id="f-v" className="input" type="date" value={f.vencimiento} onChange={set('vencimiento')} /></div>
          <div className="field"><label htmlFor="f-t">Color del ícono</label><input id="f-t" type="range" min="0" max="359" value={f.tono} onChange={set('tono')} className="tono" /></div>
          <div className="field span2"><label htmlFor="f-d">Descripción</label><textarea id="f-d" className="textarea" rows={2} value={f.descripcion} onChange={set('descripcion')} /></div>
          <label className="switch span2"><input type="checkbox" checked={f.requiereReceta} onChange={set('requiereReceta')} /><span aria-hidden="true" /> Venta con receta médica</label>
          <label className="switch span2"><input type="checkbox" checked={f.activo !== false} onChange={set('activo')} /><span aria-hidden="true" /> Visible en el catálogo</label>
        </div>
        {err && <p className="form-err" role="alert">{err}</p>}
        <footer className="row-end"><button type="button" className="btn btn-quiet" onClick={onCerrar}>Cancelar</button><button className="btn btn-primary" disabled={g}>{g ? 'Guardando…' : 'Guardar'}</button></footer>
      </motion.form>
    </motion.div>
  )
}

function Inventario() {
  const { productos, toast } = useApp()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState(null)
  const [filtro, setFiltro] = useState('todo')
  const [sembrando, setSembrando] = useState(false)
  const lista = useMemo(() => {
    let l = (productos || []).filter((p) => `${p.nombre} ${p.principio} ${p.lote}`.toLowerCase().includes(q.toLowerCase()))
    if (filtro === 'bajo') l = l.filter(stockBajo)
    if (filtro === 'vence') l = l.filter((p) => porVencer(p) || estaVencido(p))
    if (filtro === 'receta') l = l.filter((p) => p.requiereReceta)
    return l
  }, [productos, q, filtro])
  const ajustar = async (p, d) => {
    const n = Math.max(0, p.stock + d)
    try { await guardarProducto({ ...p, stock: n }) } catch (e) { toast(e.message, { tipo: 'error' }) }
  }
  if (productos && !productos.length) return (
    <div className="vacio">
      <Database size={28} />
      <p className="vacio-t">El inventario está vacío.</p>
      <p className="muted">Carga el catálogo inicial (25 productos con lote, vencimiento y stock) o crea productos uno por uno.</p>
      <div className="row-end start">
        <button className="btn btn-primary" disabled={sembrando} onClick={async () => { setSembrando(true); try { await sembrarCatalogo(); toast('Catálogo cargado', { tipo: 'ok' }) } catch (e) { toast(e.message, { tipo: 'error' }) } setSembrando(false) }}>{sembrando ? 'Cargando…' : 'Cargar catálogo inicial'}</button>
        <button className="btn btn-ghost" onClick={() => setEdit(VACIO)}><Plus size={16} /> Nuevo producto</button>
      </div>
      <AnimatePresence>{edit && <FormProducto inicial={edit} onCerrar={() => setEdit(null)} />}</AnimatePresence>
    </div>
  )
  return (
    <div className="inv">
      <div className="inv-bar">
        <label className="cat-search sm"><Search size={17} aria-hidden="true" /><span className="sr-only">Buscar en inventario</span>
          <input className="input" placeholder="Nombre, principio o lote" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="chips">
          {[['todo', 'Todo'], ['bajo', 'Stock bajo'], ['vence', 'Por vencer'], ['receta', 'Con receta']].map(([k, l]) => (
            <button key={k} className={`chip ${filtro === k ? 'on' : ''}`} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{l}</button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={() => setEdit(VACIO)}><Plus size={16} /> Nuevo</button>
      </div>
      <div className="tabla-wrap">
        <table className="tabla inv-t">
          <thead><tr><th>Producto</th><th>Stock</th><th>Precio</th><th>Lote</th><th>Vence</th><th><span className="sr-only">Acciones</span></th></tr></thead>
          <tbody>
            {productos === null && <tr><td colSpan={6}><div className="skel" style={{ height: 120 }} /></td></tr>}
            {lista.map((p) => {
              const d = diasParaVencer(p.vencimiento)
              return (
                <tr key={p.id} className={p.activo === false ? 'inactivo' : ''}>
                  <td><div className="inv-p"><Pastilla forma={p.forma} tono={p.tono} size={28} /><span><strong>{p.nombre}{p.requiereReceta && <FileText size={12} aria-label="con receta" className="rx-i" />}</strong><small>{p.presentacion}</small></span></div></td>
                  <td>
                    <div className="inv-stock">
                      <button className="btn btn-quiet btn-icon btn-sm" onClick={() => ajustar(p, -1)} aria-label={`Restar uno a ${p.nombre}`} disabled={p.stock <= 0}>−</button>
                      <span className={`num ${stockBajo(p) ? 'bajo' : ''}`}>{p.stock}</span>
                      <button className="btn btn-quiet btn-icon btn-sm" onClick={() => ajustar(p, 1)} aria-label={`Sumar uno a ${p.nombre}`}>+</button>
                    </div>
                  </td>
                  <td className="num">{soles(p.precio)}</td>
                  <td className="num">{p.lote}</td>
                  <td><span className={`num tag ${d < 0 ? 'tag-danger' : d <= 90 ? 'tag-warn' : ''}`}>{d < 0 ? 'Vencido' : new Date(p.vencimiento + 'T00:00').toLocaleDateString('es-PE', { month: 'short', year: '2-digit' })}</span></td>
                  <td className="inv-act">
                    <button className="btn btn-quiet btn-icon btn-sm" onClick={() => setEdit(p)} aria-label={`Editar ${p.nombre}`}><Pencil size={15} /></button>
                    <button className="btn btn-quiet btn-icon btn-sm" onClick={async () => {
                      if (!confirm(`¿Eliminar “${p.nombre}” del catálogo? Esta acción no se puede deshacer.`)) return
                      await eliminarProducto(p.id); toast('Producto eliminado')
                    }} aria-label={`Eliminar ${p.nombre}`}><Trash2 size={15} /></button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {productos && !lista.length && <p className="muted center pad">Ningún producto coincide con el filtro.</p>}
      </div>
      <AnimatePresence>{edit && <FormProducto inicial={edit} onCerrar={() => setEdit(null)} />}</AnimatePresence>
    </div>
  )
}

export default function Admin() {
  const { user, admin } = useApp()
  const reservas = useReservas()
  if (user === undefined) return <main className="wrap cuenta"><div className="skel" style={{ height: 300 }} /></main>
  if (!user) return <Navigate to="/ingresar?volver=/admin" replace />
  if (!admin) return (
    <main className="wrap cuenta"><div className="vacio"><p className="vacio-t">Esta sección es solo para el personal de la botica.</p><p className="muted">Si eres el químico responsable, pide que activen tu cuenta como administrador.</p></div></main>
  )
  const nuevas = (reservas || []).filter((r) => r.estado === 'pendiente').length
  return (
    <main className="wrap cuenta admin">
      <header className="cuenta-h">
        <h1>Panel de la botica</h1>
        <nav className="tabs" aria-label="Panel">
          <NavLink to="/admin" end>Resumen</NavLink>
          <NavLink to="/admin/reservas">Reservas {nuevas > 0 && <span className="badge num">{nuevas}</span>}</NavLink>
          <NavLink to="/admin/inventario">Inventario</NavLink>
        </nav>
      </header>
      <Routes>
        <Route index element={<Resumen reservas={reservas} />} />
        <Route path="reservas" element={<Pedidos reservas={reservas} />} />
        <Route path="inventario" element={<Inventario />} />
      </Routes>
    </main>
  )
}

export { Linea }

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Plus, FileText, X, Minus, BellRing } from 'lucide-react'
import { useApp } from '../lib/store'
import { disponible, diasParaVencer } from '../lib/reglas'
import { NEGOCIO, soles } from '../config/negocio'
import { CATEGORIAS } from '../data/catalogo'
import { Pastilla } from './Blister'

export function Medidor({ p }) {
  const ref = Math.max(p.stockMinimo * 4, 20)
  const pct = Math.min(100, Math.round((p.stock / ref) * 100))
  const nivel = p.stock === 0 ? 'cero' : p.stock <= p.stockMinimo ? 'bajo' : 'ok'
  return (
    <div className={`medidor ${nivel}`}>
      <span className="medidor-bar"><span style={{ transform: `scaleX(${pct / 100})` }} /></span>
      <span className="medidor-t num">{p.stock === 0 ? 'Agotado' : nivel === 'bajo' ? `Quedan ${p.stock}` : `${p.stock} en stock`}</span>
    </div>
  )
}

export function Celda({ p, onAbrir }) {
  const { agregar, toast, setBolsaAbierta } = useApp()
  const ok = disponible(p)
  const [pop, setPop] = useState(0)
  const add = (e) => {
    e.stopPropagation()
    const r = agregar(p)
    setPop((x) => x + 1)
    toast(r === 'tope' ? `Máximo ${Math.min(NEGOCIO.maxPorProducto, p.stock)} por reserva` : `${p.nombre} en tu bolsa`, {
      tipo: r === 'tope' ? 'info' : 'ok', accion: r === 'tope' ? null : { label: 'Ver bolsa', fn: () => setBolsaAbierta(true) },
    })
  }
  return (
    <article className={`celda ${ok ? '' : 'agotada'}`} onClick={() => onAbrir(p)}>
      <div className="celda-top">
        <span className="pocket" key={pop} data-pop={pop > 0 || undefined}><Pastilla forma={p.forma} tono={p.tono} size={40} /></span>
        {p.requiereReceta && <span className="tag tag-rx" title="Venta con receta médica"><FileText size={12} /> Receta</span>}
      </div>
      <h3 className="celda-n"><button className="linklike" onClick={(e) => { e.stopPropagation(); onAbrir(p) }}>{p.nombre}</button></h3>
      <p className="celda-pres">{p.presentacion}</p>
      <Medidor p={p} />
      <div className="celda-foot">
        <span className="precio num">{soles(p.precio)}</span>
        <button className="btn btn-primary btn-sm add" onClick={add} disabled={!ok} aria-label={`Reservar ${p.nombre}`}>
          <Plus size={15} /> Reservar
        </button>
      </div>
    </article>
  )
}

const API = import.meta.env.VITE_API_URL || ''

function InfoTecnica({ id }) {
  const [estado, setEstado] = useState('idle')
  const [d, setD] = useState(null)
  if (!API) return null
  const cargar = async (e) => {
    if (!e.currentTarget.open || estado !== 'idle') return
    setEstado('cargando')
    try { const r = await fetch(`${API}/api/v1/productos/${id}/info-tecnica`); setD(await r.json()); setEstado('ok') } catch { setEstado('error') }
  }
  return (
    <details className="ficha-fda" onToggle={cargar}>
      <summary>Ficha técnica internacional (openFDA)</summary>
      {estado === 'cargando' && <p className="muted">Consultando…</p>}
      {estado === 'error' && <p className="muted">No pudimos consultar la ficha ahora. Pregunta al químico.</p>}
      {estado === 'ok' && (d?.disponible ? (
        <div className="fda-body" lang="en">
          {d.indicaciones && <p><strong>Uses:</strong> {d.indicaciones}</p>}
          {d.advertencias && <p><strong>Warnings:</strong> {d.advertencias}</p>}
          <p className="muted small" lang="es">Fuente: {d.fuente} (en inglés). Referencial: sigue la indicación de tu médico o químico.</p>
        </div>
      ) : <p className="muted">No hay ficha internacional para este producto.</p>)}
    </details>
  )
}

export function FichaProducto({ p, onCerrar }) {
  const { agregar, toast, setBolsaAbierta } = useApp()
  const [n, setN] = useState(1)
  useEffect(() => { setN(1) }, [p?.id])
  useEffect(() => {
    if (!p) return
    const k = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [p, onCerrar])
  const tope = p ? Math.min(NEGOCIO.maxPorProducto, p.stock) : 1
  const vence = p ? diasParaVencer(p.vencimiento) : 0
  return (
    <AnimatePresence>
      {p && (
        <motion.div className="modal-back" onMouseDown={onCerrar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <motion.div className="modal ficha" role="dialog" aria-modal="true" aria-labelledby="ficha-t" onMouseDown={(e) => e.stopPropagation()}
            initial={{ opacity: 0, transform: 'scale(0.96) translateY(8px)' }} animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
            exit={{ opacity: 0, transform: 'scale(0.98)', transition: { duration: 0.14 } }} transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}>
            <button className="btn btn-quiet btn-icon btn-sm modal-x" onClick={onCerrar} aria-label="Cerrar"><X size={18} /></button>
            <div className="ficha-hero" style={{ '--h': p.tono }}>
              <Pastilla forma={p.forma} tono={p.tono} size={112} />
            </div>
            <div className="ficha-body">
              <p className="ficha-cat">{CATEGORIAS.find((c) => c.id === p.categoria)?.nombre}</p>
              <h2 id="ficha-t">{p.nombre}</h2>
              <p className="muted">{p.principio} · {p.laboratorio}</p>
              <p className="ficha-desc">{p.descripcion}</p>
              {p.requiereReceta && (
                <p className="ficha-rx"><FileText size={16} /> Venta con receta médica. Al reservar te pediremos el nombre del médico y su CMP; trae la receta original.</p>
              )}
              <dl className="ficha-dl">
                <div><dt>Presentación</dt><dd>{p.presentacion}</dd></div>
                <div><dt>Lote</dt><dd className="num">{p.lote}</dd></div>
                <div><dt>Vence</dt><dd className="num">{new Date(p.vencimiento + 'T00:00').toLocaleDateString('es-PE', { month: 'short', year: 'numeric' })}{vence <= 90 && vence >= 0 ? ' · pronto' : ''}</dd></div>
                <div><dt>Disponibilidad</dt><dd><Medidor p={p} /></dd></div>
              </dl>
              <div className="ficha-buy">
                <span className="precio-xl num">{soles(p.precio * n)}</span>
                <div className="stepper lg" role="group" aria-label="Cantidad">
                  <button onClick={() => setN((x) => Math.max(1, x - 1))} aria-label="Quitar uno" disabled={n <= 1}><Minus size={16} /></button>
                  <span className="num">{n}</span>
                  <button onClick={() => setN((x) => Math.min(tope, x + 1))} aria-label="Agregar uno" disabled={n >= tope}><Plus size={16} /></button>
                </div>
                <button className="btn btn-primary btn-lg" disabled={!disponible(p)} onClick={() => {
                  const r = agregar(p, n)
                  toast(r === 'tope' ? `Ajustamos al máximo de ${tope}` : `${n} × ${p.nombre} en tu bolsa`, { tipo: 'ok', accion: { label: 'Ver bolsa', fn: () => setBolsaAbierta(true) } })
                  onCerrar()
                }}>{disponible(p) ? 'Agregar a la reserva' : 'Agotado'}</button>
              </div>
              <InfoTecnica id={p.id} />
              <Link className="ficha-pastillero" to={`/cuenta/pastillero?med=${encodeURIComponent(p.nombre)}`} onClick={onCerrar}>
                <BellRing size={16} /> Recordarme las tomas en mi pastillero
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

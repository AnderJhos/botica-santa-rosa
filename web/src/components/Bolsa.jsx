import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Minus, Plus, X, FileText, Check, ArrowLeft } from 'lucide-react'
import { useApp } from '../lib/store'
import { crearReserva } from '../lib/api'
import { NEGOCIO, soles } from '../config/negocio'
import { Pastilla } from './Blister'

function useEsMovil() {
  const [m, setM] = useState(() => window.matchMedia('(max-width: 640px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const f = () => setM(mq.matches)
    mq.addEventListener('change', f); return () => mq.removeEventListener('change', f)
  }, [])
  return m
}

export default function Bolsa() {
  const app = useApp()
  const { bolsa, bolsaAbierta, setBolsaAbierta, cambiarCantidad, porId, user, perfil, vaciar, toast } = app
  const movil = useEsMovil()
  const reduce = useReducedMotion()
  const [paso, setPaso] = useState('lista') // lista | datos | listo
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [hecha, setHecha] = useState(null)
  const [form, setForm] = useState({ nombre: '', telefono: '', medico: '', cmp: '', nota: '' })
  const panel = useRef(null)
  const nav = useNavigate()

  useEffect(() => {
    if (perfil) setForm((f) => ({ ...f, nombre: f.nombre || perfil.nombre || '', telefono: f.telefono || perfil.telefono || '' }))
  }, [perfil])
  useEffect(() => {
    if (!bolsaAbierta) return
    const onKey = (e) => e.key === 'Escape' && setBolsaAbierta(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    setTimeout(() => panel.current?.focus(), 30)
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [bolsaAbierta, setBolsaAbierta])
  useEffect(() => { if (!bolsaAbierta && paso === 'listo') { setPaso('lista'); setHecha(null) } }, [bolsaAbierta, paso])

  const total = bolsa.reduce((s, i) => s + i.precio * i.cantidad, 0)
  const conReceta = bolsa.some((i) => porId[i.id]?.requiereReceta)
  const cerrar = () => setBolsaAbierta(false)

  async function reservar(e) {
    e.preventDefault()
    setError('')
    if (!form.nombre.trim()) return setError('Escribe el nombre de quien recoge.')
    if (!/^9\d{8}$/.test(form.telefono.replace(/\D/g, '').slice(-9))) return setError('Escribe un celular válido de 9 dígitos.')
    if (conReceta && (!form.medico.trim() || !/^\d{4,6}$/.test(form.cmp.trim()))) return setError('Completa el médico y el número de CMP (4 a 6 dígitos) de tu receta.')
    setEnviando(true)
    try {
      const r = await crearReserva({
        uid: user.uid,
        cliente: { nombre: form.nombre.trim(), telefono: form.telefono.trim(), email: user.email },
        items: bolsa,
        receta: conReceta ? { medico: form.medico.trim(), cmp: form.cmp.trim() } : null,
        nota: form.nota.trim(),
      })
      setHecha(r); setPaso('listo'); vaciar()
    } catch (err) {
      setError(err.message?.includes('permission') ? 'No tienes permiso para reservar. Vuelve a ingresar.' : err.message)
    } finally { setEnviando(false) }
  }

  const desde = movil ? { transform: 'translateY(100%)' } : { transform: 'translateX(100%)' }
  const hasta = { transform: 'translate(0%, 0%)' }

  return (
    <AnimatePresence>
      {bolsaAbierta && (
        <>
          <motion.div className="backdrop" onClick={cerrar}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.24 }} />
          <motion.aside
            ref={panel} tabIndex={-1}
            className="drawer" role="dialog" aria-modal="true" aria-label="Bolsa de reserva"
            initial={reduce ? { opacity: 0 } : desde} animate={reduce ? { opacity: 1 } : hasta}
            exit={reduce ? { opacity: 0 } : { ...desde, transition: { duration: 0.22, ease: [0.23, 1, 0.32, 1] } }}
            transition={{ duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
            drag={movil && !reduce ? 'y' : false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.05, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 500) cerrar() }}
          >
            {movil && <div className="grabber" aria-hidden="true" />}
            <div className="drawer-head">
              {paso === 'datos'
                ? <button className="btn btn-quiet btn-sm" onClick={() => setPaso('lista')}><ArrowLeft size={16} /> Volver</button>
                : <h2>{paso === 'listo' ? 'Reserva lista' : 'Tu bolsa'}</h2>}
              <button className="btn btn-quiet btn-icon btn-sm" onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
            </div>

            {paso === 'lista' && (
              bolsa.length === 0 ? (
                <div className="drawer-empty">
                  <div className="empty-blister" aria-hidden="true">{Array.from({ length: 6 }).map((_, i) => <span key={i} />)}</div>
                  <p className="empty-t">Tu bolsa está vacía</p>
                  <p className="muted">Busca un medicamento, revisa el stock y resérvalo. Lo separamos {NEGOCIO.horasReserva} horas para ti.</p>
                  <button className="btn btn-primary" onClick={() => { cerrar(); nav('/catalogo') }}>Ver catálogo</button>
                </div>
              ) : (
                <>
                  <ul className="bag-list">
                    <AnimatePresence initial={false}>
                      {bolsa.map((i) => {
                        const p = porId[i.id]
                        const tope = Math.min(NEGOCIO.maxPorProducto, p?.stock ?? i.cantidad)
                        return (
                          <motion.li key={i.id} layout className="bag-item"
                            exit={{ opacity: 0, transform: 'translateX(24px)', transition: { duration: 0.18 } }}>
                            <span className="bag-cell"><Pastilla forma={i.forma} tono={i.tono} size={34} /></span>
                            <div className="bag-info">
                              <p className="bag-n">{i.nombre}</p>
                              <p className="muted small">{i.presentacion}</p>
                              {p?.requiereReceta && <span className="tag tag-rx"><FileText size={12} /> Con receta</span>}
                            </div>
                            <div className="bag-right">
                              <p className="num bag-p">{soles(i.precio * i.cantidad)}</p>
                              <div className="stepper" role="group" aria-label={`Cantidad de ${i.nombre}`}>
                                <button onClick={() => cambiarCantidad(i.id, i.cantidad - 1)} aria-label="Quitar uno"><Minus size={14} /></button>
                                <span className="num" aria-live="polite">{i.cantidad}</span>
                                <button onClick={() => i.cantidad < tope ? cambiarCantidad(i.id, i.cantidad + 1) : toast(`Máximo ${tope} por reserva`)} aria-label="Agregar uno" disabled={i.cantidad >= tope}><Plus size={14} /></button>
                              </div>
                            </div>
                          </motion.li>
                        )
                      })}
                    </AnimatePresence>
                  </ul>
                  <div className="drawer-foot">
                    <div className="total"><span>Total a pagar en tienda</span><strong className="num">{soles(total)}</strong></div>
                    {user
                      ? <button className="btn btn-primary btn-lg full" onClick={() => setPaso('datos')}>Continuar con la reserva</button>
                      : <Link className="btn btn-primary btn-lg full" to="/ingresar?volver=bolsa" onClick={cerrar}>Ingresa para reservar</Link>}
                    <p className="muted small center">Pagas al recoger: efectivo, Yape o tarjeta.</p>
                  </div>
                </>
              )
            )}

            {paso === 'datos' && (
              <form className="drawer-form" onSubmit={reservar} noValidate>
                <h2 className="form-t">¿Quién recoge?</h2>
                <div className="field"><label htmlFor="b-n">Nombre completo</label>
                  <input id="b-n" className="input" autoComplete="name" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
                <div className="field"><label htmlFor="b-t">Celular</label>
                  <input id="b-t" className="input" inputMode="tel" autoComplete="tel" placeholder="9XX XXX XXX" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} />
                  <span className="hint">Te escribimos cuando tu pedido esté listo.</span></div>
                {conReceta && (
                  <fieldset className="rx-box">
                    <legend><FileText size={15} /> Datos de tu receta</legend>
                    <p className="small muted">Tu bolsa tiene medicamentos que solo se venden con receta. Trae la receta original: el químico la valida al entregar.</p>
                    <div className="field"><label htmlFor="b-m">Médico que receta</label>
                      <input id="b-m" className="input" value={form.medico} onChange={(e) => setForm({ ...form, medico: e.target.value })} /></div>
                    <div className="field"><label htmlFor="b-c">N.º de CMP</label>
                      <input id="b-c" className="input num" inputMode="numeric" value={form.cmp} onChange={(e) => setForm({ ...form, cmp: e.target.value })} /></div>
                  </fieldset>
                )}
                <div className="field"><label htmlFor="b-o">Nota para el químico <span className="muted">(opcional)</span></label>
                  <textarea id="b-o" className="textarea" rows={2} value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} placeholder="Ej.: prefiero genérico si hay" /></div>
                {error && <p className="form-err" role="alert">{error}</p>}
                <div className="drawer-foot">
                  <div className="total"><span>Total</span><strong className="num">{soles(total)}</strong></div>
                  <button className="btn btn-primary btn-lg full" disabled={enviando}>
                    {enviando ? <span className="spinner" aria-hidden="true" /> : null}
                    {enviando ? 'Separando tus productos…' : 'Confirmar reserva'}
                  </button>
                </div>
              </form>
            )}

            {paso === 'listo' && hecha && (
              <div className="drawer-done">
                <motion.div className="done-check" initial={{ transform: 'scale(0.6)', opacity: 0 }} animate={{ transform: 'scale(1)', opacity: 1 }}
                  transition={{ type: 'spring', duration: 0.5, bounce: 0.25 }}><Check size={30} strokeWidth={3} /></motion.div>
                <p className="muted">Muestra este código en caja</p>
                <p className="code num">{hecha.codigo}</p>
                <p>Separamos tus productos por <strong>{NEGOCIO.horasReserva} horas</strong>. Te avisaremos por WhatsApp cuando estén listos.</p>
                <p className="muted small">{NEGOCIO.direccion}</p>
                <div className="done-actions">
                  <Link className="btn btn-dark" to="/cuenta" onClick={cerrar}>Seguir mi reserva</Link>
                  <button className="btn btn-ghost" onClick={cerrar}>Cerrar</button>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

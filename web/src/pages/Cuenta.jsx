import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Trash2, Bell, BellOff, Plus, LogOut, FileText, Clock } from 'lucide-react'
import { useApp } from '../lib/store'
import {
  escucharMisReservas, cambiarEstado, escucharPastillero, agregarTratamiento, eliminarTratamiento, marcarToma,
  actualizarPerfil, ESTADOS, FLUJO, dosisDeHoy, fechaISO, ms, reservaExpirada,
} from '../lib/api'
import { NEGOCIO, soles } from '../config/negocio'
import { Pastilla } from '../components/Blister'

const fechaCorta = (t) => new Date(ms(t)).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function Linea({ estado }) {
  const i = FLUJO.indexOf(estado)
  const corte = estado === 'cancelada' || estado === 'vencida'
  return (
    <ol className={`linea ${corte ? 'corte' : ''}`} aria-label={`Estado: ${ESTADOS[estado]?.label}`}>
      {FLUJO.map((e, k) => (
        <li key={e} className={!corte && k <= i ? 'on' : ''} aria-current={k === i ? 'step' : undefined}>
          <span className="linea-dot" /><span className="linea-l">{ESTADOS[e].label}</span>
        </li>
      ))}
    </ol>
  )
}

function Reservas() {
  const { user, toast } = useApp()
  const [lista, setLista] = useState(null)
  const [cancelando, setCancelando] = useState(null)
  useEffect(() => escucharMisReservas(user.uid, setLista, () => setLista([])), [user.uid])

  if (lista === null) return <div className="tickets">{[0, 1].map((i) => <div key={i} className="skel" style={{ height: 220 }} />)}</div>
  if (!lista.length) return (
    <div className="vacio">
      <p className="vacio-t">Aún no tienes reservas.</p>
      <p className="muted">Cuando reserves, aquí verás tu código para recoger y en qué paso va tu pedido.</p>
      <Link to="/catalogo" className="btn btn-primary">Ir al catálogo</Link>
    </div>
  )
  return (
    <div className="tickets stagger">
      {lista.map((r) => {
        const estado = reservaExpirada(r) ? 'vencida' : r.estado
        const restante = Math.max(0, ms(r.expiraEn) - Date.now())
        return (
          <article key={r.id} className={`ticket ${estado}`}>
            <header className="ticket-h">
              <div>
                <p className="ticket-code num">{r.codigo}</p>
                <p className="muted small">Reservado el {fechaCorta(r.creadoEn)}</p>
              </div>
              <span className={`tag ${ESTADOS[estado]?.tono}`}><span className="dot" />{ESTADOS[estado]?.label}</span>
            </header>
            <Linea estado={estado} />
            <ul className="ticket-items">
              {r.items.map((i) => (
                <li key={i.id}><span className="num">{i.cantidad}×</span><span>{i.nombre} {i.requiereReceta && <FileText size={13} aria-label="con receta" />}</span><span className="num">{soles(i.precio * i.cantidad)}</span></li>
              ))}
            </ul>
            <footer className="ticket-f">
              <span>Total <strong className="num">{soles(r.total)}</strong></span>
              {estado === 'pendiente' && (
                <>
                  <span className="muted small num"><Clock size={13} /> Te esperamos {Math.floor(restante / 3600000)} h más</span>
                  <button className="btn btn-danger btn-sm" disabled={cancelando === r.id} onClick={async () => {
                    setCancelando(r.id)
                    try { await cambiarEstado(r, 'cancelada'); toast('Reserva cancelada. Devolvimos los productos al estante.') } catch (e) { toast(e.message, { tipo: 'error' }) }
                    setCancelando(null)
                  }}>Cancelar</button>
                </>
              )}
              {estado === 'lista' && <span className="small"><strong>Tu pedido te espera</strong> en {NEGOCIO.direccion}</span>}
            </footer>
          </article>
        )
      })}
    </div>
  )
}

const HORAS_RAPIDAS = ['06:00', '08:00', '12:00', '14:00', '18:00', '20:00', '22:00']

function Pastillero() {
  const { user, productos, toast } = useApp()
  const [sp] = useSearchParams()
  const [lista, setLista] = useState(null)
  const [hoy, setHoy] = useState(() => new Date())
  const [abierto, setAbierto] = useState(!!sp.get('med'))
  const [f, setF] = useState({ medicamento: sp.get('med') || '', dosis: '1 tableta', horas: ['08:00', '20:00'], dias: 7, inicio: fechaISO() })
  const [err, setErr] = useState('')
  const [permiso, setPermiso] = useState(() => (typeof Notification === 'undefined' ? 'no' : Notification.permission))
  const avisados = useRef(new Set())

  useEffect(() => escucharPastillero(user.uid, setLista, () => setLista([])), [user.uid])
  useEffect(() => { const t = setInterval(() => setHoy(new Date()), 30000); return () => clearInterval(t) }, [])

  const dosis = useMemo(() => dosisDeHoy(lista || [], hoy), [lista, hoy])
  const ahora = `${String(hoy.getHours()).padStart(2, '0')}:${String(hoy.getMinutes()).padStart(2, '0')}`
  const proxima = dosis.find((d) => !d.tomada && d.hora >= ahora)

  // Recordatorio: cuando llega la hora de una toma pendiente, avisamos (notificación + aviso en pantalla).
  useEffect(() => {
    dosis.forEach((d) => {
      const k = `${fechaISO(hoy)}-${d.t.id}-${d.hora}`
      if (!d.tomada && d.hora === ahora && !avisados.current.has(k)) {
        avisados.current.add(k)
        toast(`Hora de tu ${d.t.medicamento} (${d.t.dosis})`, { duracion: 8000 })
        if (permiso === 'granted') new Notification('Pastillero · ' + NEGOCIO.corto, { body: `${d.hora} · ${d.t.medicamento}, ${d.t.dosis}` })
      }
    })
  }, [dosis, ahora, hoy, permiso, toast])

  const hechas = dosis.filter((d) => d.tomada).length
  const pct = dosis.length ? hechas / dosis.length : 0

  async function guardar(e) {
    e.preventDefault(); setErr('')
    if (f.medicamento.trim().length < 2) return setErr('Escribe el nombre del medicamento.')
    if (!f.horas.length) return setErr('Elige al menos una hora.')
    if (!(f.dias >= 1 && f.dias <= 365)) return setErr('La duración debe ser de 1 a 365 días.')
    await agregarTratamiento(user.uid, { medicamento: f.medicamento.trim(), dosis: f.dosis.trim() || '1 unidad', horas: [...f.horas].sort(), dias: Number(f.dias), inicio: f.inicio })
    toast(`${f.medicamento} agregado a tu pastillero`, { tipo: 'ok' })
    setF({ medicamento: '', dosis: '1 tableta', horas: ['08:00', '20:00'], dias: 7, inicio: fechaISO() })
    setAbierto(false)
  }
  const toggleHora = (h) => setF((x) => ({ ...x, horas: x.horas.includes(h) ? x.horas.filter((y) => y !== h) : [...x.horas, h] }))

  return (
    <div className="pastillero">
      <section className="hoy">
        <div className="hoy-head">
          <div>
            <h2>Hoy, {hoy.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            <p className="muted num">{dosis.length ? `${hechas} de ${dosis.length} tomas · ${proxima ? `próxima a las ${proxima.hora}` : 'no quedan tomas pendientes'}` : 'Sin tomas programadas para hoy'}</p>
          </div>
          <svg className="pd-ring big" viewBox="0 0 44 44" aria-label={`${Math.round(pct * 100)}% completado`}>
            <circle cx="22" cy="22" r="18" />
            <circle cx="22" cy="22" r="18" className="pd-ring-v" style={{ strokeDashoffset: 113 - 113 * pct }} />
          </svg>
        </div>
        {lista === null ? <div className="skel" style={{ height: 160 }} /> : dosis.length > 0 && (
          <ul className="pd-list app">
            {dosis.map((d) => (
              <li key={d.t.id + d.hora} className={`${d.tomada ? 'on' : ''} ${!d.tomada && d.hora < ahora ? 'tarde' : ''}`}>
                <span className="pd-h num">{d.hora}</span>
                <Pastilla forma="tableta" tono={(d.t.medicamento.length * 37) % 360} size={30} />
                <span className="pd-m">{d.t.medicamento}<small>{d.t.dosis}{!d.tomada && d.hora < ahora ? ' · atrasada' : ''}</small></span>
                <button className="pd-chk" aria-pressed={d.tomada} aria-label={`Marcar ${d.t.medicamento} de las ${d.hora}`} onClick={() => marcarToma(user.uid, d.t, fechaISO(hoy), d.hora)}>
                  <Check size={16} strokeWidth={3} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="hoy-actions">
          <button className="btn btn-primary" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto}><Plus size={16} /> Nuevo tratamiento</button>
          {permiso !== 'no' && (permiso === 'granted'
            ? <span className="tag tag-ok"><Bell size={13} /> Avisos activados</span>
            : <button className="btn btn-ghost" onClick={async () => setPermiso(await Notification.requestPermission())}><BellOff size={16} /> Activar avisos</button>)}
        </div>
      </section>

      <AnimatePresence initial={false}>
        {abierto && (
          <motion.form className="trat-form" onSubmit={guardar} noValidate
            initial={{ opacity: 0, transform: 'translateY(-6px)' }} animate={{ opacity: 1, transform: 'translateY(0px)' }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
            <h3>Nuevo tratamiento</h3>
            <div className="trat-grid">
              <div className="field"><label htmlFor="t-m">Medicamento</label>
                <input id="t-m" className="input" list="meds" value={f.medicamento} onChange={(e) => setF({ ...f, medicamento: e.target.value })} placeholder="Ej.: Amoxicilina 500 mg" />
                <datalist id="meds">{(productos || []).map((p) => <option key={p.id} value={p.nombre} />)}</datalist></div>
              <div className="field"><label htmlFor="t-d">Dosis</label>
                <input id="t-d" className="input" value={f.dosis} onChange={(e) => setF({ ...f, dosis: e.target.value })} /></div>
              <div className="field"><label htmlFor="t-n">Durante (días)</label>
                <input id="t-n" className="input num" type="number" min="1" max="365" value={f.dias} onChange={(e) => setF({ ...f, dias: e.target.value })} /></div>
              <div className="field"><label htmlFor="t-i">Desde</label>
                <input id="t-i" className="input" type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></div>
            </div>
            <fieldset className="horas"><legend>Horas de las tomas</legend>
              <div className="chips">
                {[...new Set([...HORAS_RAPIDAS, ...f.horas])].sort().map((h) => (
                  <button type="button" key={h} className={`chip num ${f.horas.includes(h) ? 'on' : ''}`} aria-pressed={f.horas.includes(h)} onClick={() => toggleHora(h)}>{h}</button>
                ))}
                <input className="input hora-libre" type="time" aria-label="Agregar otra hora" onChange={(e) => e.target.value && !f.horas.includes(e.target.value) && toggleHora(e.target.value)} />
              </div>
            </fieldset>
            {err && <p className="form-err" role="alert">{err}</p>}
            <div className="row-end"><button type="button" className="btn btn-quiet" onClick={() => setAbierto(false)}>Cancelar</button><button className="btn btn-primary">Guardar tratamiento</button></div>
          </motion.form>
        )}
      </AnimatePresence>

      <section>
        <h2 className="sub-t">Tratamientos</h2>
        {lista && !lista.length && !abierto && (
          <div className="vacio">
            <p className="vacio-t">Tu pastillero está vacío.</p>
            <p className="muted">Agrega un tratamiento: el nombre, la dosis, las horas y por cuántos días. Te avisaremos a cada hora mientras tengas la app abierta.</p>
          </div>
        )}
        <ul className="trats">
          {(lista || []).map((t) => {
            const fin = new Date(t.inicio + 'T00:00'); fin.setDate(fin.getDate() + t.dias - 1)
            const tomadas = Object.values(t.tomas || {}).reduce((s, a) => s + a.length, 0)
            const totales = t.dias * t.horas.length
            return (
              <li key={t.id} className="trat">
                <div className="trat-i">
                  <p className="trat-n">{t.medicamento}</p>
                  <p className="muted small num">{t.dosis} · {t.horas.join(', ')} · hasta el {fin.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}</p>
                  <span className="medidor-bar thin"><span style={{ transform: `scaleX(${Math.min(1, tomadas / totales)})` }} /></span>
                  <p className="muted small num">{tomadas} de {totales} tomas registradas</p>
                </div>
                <button className="btn btn-quiet btn-icon btn-sm" aria-label={`Eliminar ${t.medicamento}`} onClick={() => eliminarTratamiento(user.uid, t.id).then(() => toast('Tratamiento eliminado'))}><Trash2 size={16} /></button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function Perfil() {
  const { user, perfil, setPerfil, salir, toast } = useApp()
  const [f, setF] = useState({ nombre: perfil?.nombre || '', telefono: perfil?.telefono || '' })
  const [g, setG] = useState(false)
  return (
    <form className="perfil" onSubmit={async (e) => {
      e.preventDefault(); setG(true)
      try { await actualizarPerfil(user.uid, f); setPerfil({ ...perfil, ...f }); toast('Datos guardados', { tipo: 'ok' }) } catch (er) { toast(er.message, { tipo: 'error' }) }
      setG(false)
    }}>
      <div className="field"><label htmlFor="p-n">Nombre</label><input id="p-n" className="input" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
      <div className="field"><label htmlFor="p-t">Celular</label><input id="p-t" className="input" inputMode="tel" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} />
        <span className="hint">Lo usamos solo para avisarte que tu pedido está listo.</span></div>
      <div className="field"><label htmlFor="p-e">Correo</label><input id="p-e" className="input" value={user.email || ''} disabled /></div>
      <div className="row-end">
        <button type="button" className="btn btn-quiet" onClick={salir}><LogOut size={16} /> Cerrar sesión</button>
        <button className="btn btn-primary" disabled={g}>Guardar</button>
      </div>
    </form>
  )
}

export default function Cuenta() {
  const { user, perfil } = useApp()
  if (user === undefined) return <main className="wrap cuenta"><div className="skel" style={{ height: 300 }} /></main>
  if (!user) return <Navigate to={`/ingresar?volver=${encodeURIComponent(location.pathname + location.search)}`} replace />
  return (
    <main className="wrap cuenta">
      <header className="cuenta-h">
        <h1>Hola{perfil?.nombre ? `, ${perfil.nombre.split(' ')[0]}` : ''}</h1>
        <nav className="tabs" aria-label="Mi cuenta">
          <NavLink to="/cuenta" end>Reservas</NavLink>
          <NavLink to="/cuenta/pastillero">Pastillero</NavLink>
          <NavLink to="/cuenta/perfil">Mis datos</NavLink>
        </nav>
      </header>
      <Routes>
        <Route index element={<Reservas />} />
        <Route path="pastillero" element={<Pastillero />} />
        <Route path="perfil" element={<Perfil />} />
      </Routes>
    </main>
  )
}

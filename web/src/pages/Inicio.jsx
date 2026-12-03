import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'motion/react'
import { ArrowRight, Search, MapPin, Clock, MessageCircle, Check, BellRing } from 'lucide-react'
import { useApp } from '../lib/store'
import { NEGOCIO } from '../config/negocio'
import { disponible, stockBajo } from '../lib/reglas'
import { Pastilla } from '../components/Blister'
import { EstadoTienda } from '../components/Shell'
import Instalar from '../components/Instalar'
import { Celda, FichaProducto } from '../components/Producto'

const EASE = [0.23, 1, 0.32, 1]

function BlisterVivo({ productos, onAbrir }) {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const mx = useMotionValue(0), my = useMotionValue(0)
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 120, damping: 14 })
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-8, 8]), { stiffness: 120, damping: 14 })
  const sheen = useTransform(mx, [-0.5, 0.5], ['20%', '80%'])
  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return
    const r = ref.current.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5)
  }
  const celdas = productos ? productos.slice(0, 10) : Array.from({ length: 10 }).map(() => null)
  return (
    <div className="bv-stage" onPointerMove={onMove} onPointerLeave={() => { mx.set(0); my.set(0) }}>
      <motion.div ref={ref} className="bv" style={{ rotateX: rx, rotateY: ry, '--sheen': sheen }}
        initial={reduce ? false : { opacity: 0, transform: 'translateY(24px) rotate(-4deg)' }}
        animate={{ opacity: 1, transform: 'translateY(0px) rotate(-4deg)' }}
        transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}>
        <div className="bv-label">
          <span>{NEGOCIO.nombre}</span>
          <span className="num">stock en vivo</span>
        </div>
        <div className="bv-grid">
          {celdas.map((p, i) => (
            <motion.button key={p?.id || i} className="bv-pocket" disabled={!p} onClick={() => p && onAbrir(p)}
              aria-label={p ? `${p.nombre}: ${p.stock} en stock` : 'Cargando'}
              initial={reduce ? false : { opacity: 0, transform: 'scale(0.85)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              transition={{ duration: 0.5, ease: EASE, delay: 0.45 + i * 0.05 }}>
              {p ? <>
                <Pastilla forma={p.forma} tono={p.tono} size={46} />
                <span className="bv-n">{p.nombre.split(' ').slice(0, 2).join(' ')}</span>
                <span className={`bv-s num ${stockBajo(p) ? 'low' : ''}`}>{p.stock}</span>
              </> : <span className="skel" style={{ width: 40, height: 40, borderRadius: 99 }} />}
            </motion.button>
          ))}
        </div>
        <div className="bv-perf" aria-hidden="true" />
      </motion.div>
    </div>
  )
}

function PastilleroDemo() {
  const [tomas, setTomas] = useState({ 0: true })
  const dosis = [
    { h: '07:00', m: 'Losartán 50 mg', d: '1 tableta en ayunas', forma: 'tableta', tono: 280 },
    { h: '13:00', m: 'Metformina 850 mg', d: '1 tableta con el almuerzo', forma: 'tableta', tono: 250 },
    { h: '20:00', m: 'Atorvastatina 20 mg', d: '1 tableta después de cenar', forma: 'tableta', tono: 185 },
    { h: '22:00', m: 'Omeprazol 20 mg', d: '1 cápsula antes de dormir', forma: 'cápsula', tono: 320 },
  ]
  const hechas = Object.values(tomas).filter(Boolean).length
  return (
    <div className="pd" aria-label="Ejemplo de pastillero">
      <div className="pd-head">
        <div>
          <p className="pd-dia">Hoy</p>
          <p className="pd-sub num">{hechas} de {dosis.length} tomas</p>
        </div>
        <svg className="pd-ring" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="18" />
          <circle cx="22" cy="22" r="18" className="pd-ring-v" style={{ strokeDashoffset: 113 - (113 * hechas) / dosis.length }} />
        </svg>
      </div>
      <ul className="pd-list">
        {dosis.map((x, i) => (
          <li key={i} className={tomas[i] ? 'on' : ''}>
            <span className="pd-h num">{x.h}</span>
            <Pastilla forma={x.forma} tono={x.tono} size={30} />
            <span className="pd-m">{x.m}<small>{x.d}</small></span>
            <button className="pd-chk" onClick={() => setTomas((t) => ({ ...t, [i]: !t[i] }))} aria-pressed={!!tomas[i]} aria-label={`Marcar ${x.m} como tomada`}>
              <Check size={16} strokeWidth={3} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Inicio() {
  const { productos } = useApp()
  const reduce = useReducedMotion()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(null)
  const destacados = useMemo(() => (productos || []).filter(disponible).sort((a, b) => (a.categoria === 'dolor' ? -1 : 0) - (b.categoria === 'dolor' ? -1 : 0)).slice(0, 10), [productos])
  const pocos = useMemo(() => (productos || []).filter((p) => disponible(p) && stockBajo(p)).slice(0, 4), [productos])

  const linea = (d) => (reduce ? {} : {
    initial: { opacity: 0, transform: 'translateY(18px)', filter: 'blur(6px)' },
    animate: { opacity: 1, transform: 'translateY(0px)', filter: 'blur(0px)' },
    transition: { duration: 0.7, ease: EASE, delay: d },
  })

  return (
    <main>
      {/* ── Héroe ── */}
      <section className="hero">
        <div className="wrap hero-in">
          <div className="hero-copy">
            <motion.div {...linea(0)}><EstadoTienda /></motion.div>
            <h1 className="hero-t">
              <motion.span {...linea(0.05)}>¿Lo tienen?</motion.span>
              <motion.span {...linea(0.13)}>Ahora lo sabes <span className="mark">antes de salir</span> de casa.</motion.span>
            </h1>
            <motion.p className="hero-p" {...linea(0.22)}>
              {NEGOCIO.nombre} publica su stock en vivo. Busca tu medicamento, resérvalo y recógelo en El Tambo sin hacer cola. Si llevas un tratamiento, el pastillero te recuerda cada toma.
            </motion.p>
            <motion.form className="hero-search" {...linea(0.3)} onSubmit={(e) => { e.preventDefault(); nav(`/catalogo${q ? `?q=${encodeURIComponent(q)}` : ''}`) }}>
              <Search size={20} aria-hidden="true" />
              <label className="sr-only" htmlFor="hero-q">Buscar medicamento</label>
              <input id="hero-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe un medicamento o síntoma" autoComplete="off" />
              <button className="btn btn-primary">Buscar <ArrowRight size={17} /></button>
            </motion.form>
            <motion.p className="hero-hint muted" {...linea(0.36)}>
              Prueba: {['paracetamol', 'presión', 'tos', 'vitamina c'].map((t, i) => (
                <span key={t}>{i > 0 && ' · '}<Link to={`/catalogo?q=${encodeURIComponent(t)}`}>{t}</Link></span>
              ))}
            </motion.p>
            <motion.div style={{ marginTop: 16 }} {...linea(0.42)}><Instalar /></motion.div>
          </div>
          <BlisterVivo productos={destacados.length ? destacados : null} onAbrir={setAbierto} />
        </div>
      </section>

      {/* ── Cómo funciona: es una secuencia real, por eso va numerada ── */}
      <section className="pasos wrap" aria-labelledby="pasos-t">
        <h2 id="pasos-t">Del sofá al mostrador en tres pasos</h2>
        <ol className="pasos-list">
          <li><span className="paso-n num">1</span><div><h3>Busca y mira el stock</h3><p>Cada producto muestra cuántas unidades quedan en el estante, el lote y la fecha de vencimiento.</p></div></li>
          <li><span className="paso-n num">2</span><div><h3>Reserva sin pagar</h3><p>Lo separamos a tu nombre por {NEGOCIO.horasReserva} horas. Si tiene receta, nos dices el médico y su CMP.</p></div></li>
          <li><span className="paso-n num">3</span><div><h3>Recoge con tu código</h3><p>Te escribimos por WhatsApp cuando está listo. Pagas en caja con efectivo, Yape o tarjeta.</p></div></li>
        </ol>
      </section>

      {/* ── Pastillero ── */}
      <section className="banda" aria-labelledby="pastillero-t">
        <div className="wrap banda-in">
          <div className="banda-copy">
            <BellRing size={28} aria-hidden="true" className="banda-ico" />
            <h2 id="pastillero-t">Un pastillero que no se olvida por ti.</h2>
            <p>Para quien cuida la presión de su papá o termina un antibiótico de siete días. Registra el tratamiento, elige las horas y la app te avisa. Tú solo marcas cada toma.</p>
            <Link to="/cuenta/pastillero" className="btn btn-accent btn-lg">Armar mi pastillero <ArrowRight size={17} /></Link>
          </div>
          <PastilleroDemo />
        </div>
      </section>

      {/* ── Pocos en estante ── */}
      {pocos.length > 0 && (
        <section className="wrap pocos" aria-labelledby="pocos-t">
          <div className="sec-head">
            <h2 id="pocos-t">Quedan pocos en el estante</h2>
            <Link to="/catalogo?stock=1" className="btn btn-ghost btn-sm">Todo el catálogo <ArrowRight size={15} /></Link>
          </div>
          <div className="blister blister-row">
            {pocos.map((p) => <Celda key={p.id} p={p} onAbrir={setAbierto} />)}
          </div>
        </section>
      )}

      {/* ── Mostrador ── */}
      <section className="wrap mostrador" aria-labelledby="most-t">
        <div className="most-copy">
          <h2 id="most-t">Te atiende un químico farmacéutico, no un bot.</h2>
          <p className="muted">Si tienes dudas con una dosis o una interacción, escríbenos. Respondemos en horario de atención.</p>
          <ul className="most-data">
            <li><MapPin size={18} /><span><strong>{NEGOCIO.direccion}</strong><br />{NEGOCIO.referencia}</span></li>
            <li><Clock size={18} /><span>{NEGOCIO.horario.map((h) => <span key={h.etiqueta} className="num">{h.etiqueta}: {h.abre} – {h.cierra}<br /></span>)}</span></li>
            <li><MessageCircle size={18} /><span>{NEGOCIO.quimico}</span></li>
          </ul>
          <a className="btn btn-dark" href={`https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent('Hola, tengo una consulta')}`} target="_blank" rel="noreferrer">
            <MessageCircle size={17} /> Escribir por WhatsApp
          </a>
        </div>
        <div className="most-map">
          <iframe title={`Mapa: ${NEGOCIO.direccion}`} loading="lazy"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${NEGOCIO.coords.lng - 0.006}%2C${NEGOCIO.coords.lat - 0.004}%2C${NEGOCIO.coords.lng + 0.006}%2C${NEGOCIO.coords.lat + 0.004}&layer=mapnik&marker=${NEGOCIO.coords.lat}%2C${NEGOCIO.coords.lng}`} />
          <p className="map-tag"><MapPin size={14} /> {NEGOCIO.nombre} · El Tambo</p>
        </div>
      </section>
      <FichaProducto p={abierto} onCerrar={() => setAbierto(null)} />
    </main>
  )
}

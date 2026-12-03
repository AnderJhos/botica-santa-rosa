import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { useApp } from '../lib/store'
import { ingresar, registrar, ingresarGoogle, recuperarClave, mensajeAuth, MODO_DEMO } from '../lib/api'
import { NEGOCIO } from '../config/negocio'
import { Logo } from '../components/Shell'

export default function Ingresar() {
  const { user, setBolsaAbierta, toast } = useApp()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const [modo, setModo] = useState('ingresar')
  const [f, setF] = useState({ nombre: '', email: '', pass: '' })
  const [err, setErr] = useState('')
  const [cargando, setCargando] = useState(false)

  useEffect(() => {
    if (!user) return
    const volver = sp.get('volver')
    if (volver === 'bolsa') { nav('/catalogo', { replace: true }); setBolsaAbierta(true) }
    else nav(volver || '/cuenta', { replace: true })
  }, [user, sp, nav, setBolsaAbierta])

  async function enviar(e) {
    e.preventDefault(); setErr('')
    if (modo === 'registro' && f.nombre.trim().length < 3) return setErr('Escribe tu nombre y apellido.')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Ese correo no parece válido.')
    if (f.pass.length < 6) return setErr('La contraseña debe tener al menos 6 caracteres.')
    setCargando(true)
    try {
      if (modo === 'ingresar') await ingresar(f.email.trim(), f.pass)
      else { await registrar(f.nombre.trim(), f.email.trim(), f.pass); toast('Cuenta creada. ¡Bienvenido!', { tipo: 'ok' }) }
    } catch (e2) { setErr(mensajeAuth(e2)) } finally { setCargando(false) }
  }
  async function olvide() {
    setErr('')
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Escribe tu correo arriba y vuelve a tocar "¿Olvidaste tu contraseña?".')
    setCargando(true)
    try {
      await recuperarClave(f.email.trim())
      toast('Si ese correo tiene cuenta, te llegará un enlace para crear otra contraseña. Revisa también spam.', { tipo: 'ok', duracion: 9000 })
    } catch (e2) { setErr(mensajeAuth(e2)) } finally { setCargando(false) }
  }
  async function google() {
    setErr('')
    try { await ingresarGoogle() } catch (e2) { setErr(mensajeAuth(e2)) }
  }

  return (
    <main className="auth">
      <section className="auth-form">
        <div className="auth-box">
          <Logo size={40} />
          <h1>{modo === 'ingresar' ? 'Hola de nuevo' : 'Crea tu cuenta'}</h1>
          <p className="muted">{modo === 'ingresar' ? 'Ingresa para reservar y ver tu pastillero.' : 'Te toma 20 segundos. Solo pedimos lo necesario para separar tu pedido.'}</p>

          <div className="seg" role="tablist" aria-label="Modo">
            {[['ingresar', 'Ingresar'], ['registro', 'Crear cuenta']].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={modo === k} className={modo === k ? 'on' : ''} onClick={() => { setModo(k); setErr('') }}>
                {modo === k && <motion.span layoutId="seg-pill" className="seg-pill" transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }} />}
                <span className="seg-l">{l}</span>
              </button>
            ))}
          </div>

          <form onSubmit={enviar} noValidate className="auth-fields">
            {modo === 'registro' && (
              <div className="field"><label htmlFor="a-n">Nombre y apellido</label>
                <input id="a-n" className="input" autoComplete="name" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
            )}
            <div className="field"><label htmlFor="a-e">Correo</label>
              <input id="a-e" className="input" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
            <div className="field"><label htmlFor="a-p">Contraseña</label>
              <input id="a-p" className="input" type="password" autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'} value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} /></div>
            {err && <p className="form-err" role="alert">{err}</p>}
            <button className="btn btn-primary btn-lg full" disabled={cargando}>
              {cargando && <span className="spinner" aria-hidden="true" />}
              {modo === 'ingresar' ? 'Ingresar' : 'Crear cuenta'}
            </button>
            {modo === 'ingresar' && <button type="button" className="btn btn-quiet btn-sm" onClick={olvide} disabled={cargando}>¿Olvidaste tu contraseña?</button>}
          </form>
          <div className="or"><span>o</span></div>
          <button className="btn btn-ghost btn-lg full" onClick={google}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Continuar con Google
          </button>
          {MODO_DEMO && (
            <div className="demo-box">
              <p className="small"><strong>Modo demostración.</strong> Los datos se guardan en este navegador hasta conectar Supabase.</p>
              <button className="btn btn-ghost btn-sm" onClick={() => setF({ ...f, email: 'farmaceutico@demo.pe', pass: 'demo1234' })}>Usar cuenta de farmacéutico</button>
            </div>
          )}
        </div>
      </section>
      <aside className="auth-side" aria-hidden="true">
        <div className="auth-side-in">
          <p className="auth-quote">Reserva hoy, recoge cuando pases. Tu pedido te espera {NEGOCIO.horasReserva} horas.</p>
          <p className="auth-who">{NEGOCIO.nombre} · {NEGOCIO.direccion}</p>
          <div className="auth-pills">
            {Array.from({ length: 12 }).map((_, i) => <span key={i} style={{ '--d': `${i * 60}ms` }} />)}
          </div>
        </div>
      </aside>
    </main>
  )
}

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../lib/store'
import { cambiarClave, mensajeAuth } from '../lib/api'
import { Logo } from '../components/Shell'

/** Destino del enlace "recuperar contraseña": Supabase abre la sesión y aquí se elige la clave nueva. */
export default function NuevaClave() {
  const { user, toast } = useApp()
  const nav = useNavigate()
  const [pass, setPass] = useState('')
  const [ver, setVer] = useState(false)
  const [err, setErr] = useState('')
  const [cargando, setCargando] = useState(false)

  async function enviar(e) {
    e.preventDefault(); setErr('')
    if (pass.length < 6) return setErr('La contraseña debe tener al menos 6 caracteres.')
    setCargando(true)
    try {
      await cambiarClave(pass)
      toast('Contraseña cambiada', { tipo: 'ok' })
      nav('/cuenta', { replace: true })
    } catch (e2) { setErr(mensajeAuth(e2)) } finally { setCargando(false) }
  }

  return (
    <main className="auth">
      <section className="auth-form">
        <div className="auth-box">
          <Logo size={40} />
          <h1>Nueva contraseña</h1>
          {user === undefined ? <div className="skel" style={{ height: 120 }} /> : !user ? (
            <>
              <p className="muted">El enlace venció o ya se usó. Pide uno nuevo desde la pantalla de ingreso.</p>
              <Link className="btn btn-primary btn-lg full" to="/ingresar">Ir a ingresar</Link>
            </>
          ) : (
            <form onSubmit={enviar} noValidate className="auth-fields">
              <p className="muted">Cuenta: {user.email}</p>
              <div className="field"><label htmlFor="n-p">Contraseña nueva</label>
                <input id="n-p" className="input" type={ver ? 'text' : 'password'} autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} /></div>
              <label className="small"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar contraseña</label>
              {err && <p className="form-err" role="alert">{err}</p>}
              <button className="btn btn-primary btn-lg full" disabled={cargando}>{cargando && <span className="spinner" aria-hidden="true" />}Guardar contraseña</button>
            </form>
          )}
        </div>
      </section>
      <aside className="auth-side" aria-hidden="true" />
    </main>
  )
}

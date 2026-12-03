import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { useApp } from '../lib/store'

// El navegador avisa una sola vez que la app se puede instalar: guardamos el aviso apenas carga la web.
let aviso = null
const oyentes = new Set()
const emitir = () => oyentes.forEach((f) => f())
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); aviso = e; emitir() })
window.addEventListener('appinstalled', () => { aviso = null; emitir() })

const instalada = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

export default function Instalar({ className = 'btn btn-accent btn-lg' }) {
  const { toast } = useApp()
  const [, refrescar] = useState(0)
  useEffect(() => {
    const f = () => refrescar((n) => n + 1)
    oyentes.add(f)
    return () => oyentes.delete(f)
  }, [])
  if (instalada()) return null

  async function instalar() {
    if (aviso) {
      const a = aviso
      aviso = null
      await a.prompt()
      return
    }
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    toast(ios
      ? 'En Safari: toca Compartir y luego "Agregar a inicio".'
      : 'Abre el menú del navegador (⋮) y elige "Instalar app" o "Agregar a pantalla principal".', { duracion: 9000 })
  }
  return <button type="button" className={className} onClick={instalar}><Download size={17} /> Descargar la app</button>
}

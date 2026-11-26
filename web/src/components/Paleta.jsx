// Buscador rápido (Ctrl/⌘ K). Se usa muchas veces al día: sin animación de apertura, a propósito.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, CornerDownLeft } from 'lucide-react'
import { useApp } from '../lib/store'
import { soles } from '../config/negocio'
import { disponible } from '../lib/reglas'
import { Pastilla } from './Blister'

export const normalizar = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function buscar(productos, q) {
  const t = normalizar(q).trim()
  if (!t) return productos
  const partes = t.split(/\s+/)
  return productos
    .map((p) => {
      const hay = normalizar(`${p.nombre} ${p.principio} ${p.laboratorio} ${p.categoria} ${p.descripcion}`)
      if (!partes.every((x) => hay.includes(x))) return null
      const score = normalizar(p.nombre).startsWith(t) ? 0 : normalizar(p.nombre).includes(t) ? 1 : 2
      return { p, score }
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score)
    .map((x) => x.p)
}

export default function Paleta() {
  const { paleta, setPaleta, productos, agregar, toast } = useApp()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const input = useRef(null)
  const nav = useNavigate()

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaleta((v) => !v) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setPaleta])
  useEffect(() => { if (paleta) { setQ(''); setI(0); requestAnimationFrame(() => input.current?.focus()) } }, [paleta])

  const res = useMemo(() => buscar(productos || [], q).slice(0, 7), [productos, q])
  if (!paleta) return null

  const elegir = (p, reservar) => {
    if (reservar && disponible(p)) {
      const r = agregar(p)
      toast(r === 'tope' ? 'Ya tienes el máximo de este producto' : `${p.nombre} en tu bolsa`, { tipo: r === 'tope' ? 'info' : 'ok' })
    } else nav(`/catalogo?p=${p.id}`)
    setPaleta(false)
  }
  const onKey = (e) => {
    if (e.key === 'Escape') setPaleta(false)
    else if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, res.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) }
    else if (e.key === 'Enter' && res[i]) elegir(res[i], e.shiftKey)
  }

  return (
    <div className="palette-back" onMouseDown={() => setPaleta(false)}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Buscar medicamento" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-in">
          <Search size={19} aria-hidden="true" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0) }} onKeyDown={onKey}
            placeholder="Paracetamol, presión, vitamina C…" aria-label="Buscar medicamento"
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={res[i] ? `pal-${res[i].id}` : undefined} />
          <kbd>Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" className="palette-list">
          {productos === null && <li className="palette-empty">Cargando catálogo…</li>}
          {productos && res.length === 0 && <li className="palette-empty">No encontramos “{q}”. Pregunta por WhatsApp: a veces lo traemos el mismo día.</li>}
          {res.map((p, k) => (
            <li key={p.id} id={`pal-${p.id}`} role="option" aria-selected={k === i}
              className={k === i ? 'on' : ''} onMouseMove={() => setI(k)} onClick={() => elegir(p)}>
              <Pastilla forma={p.forma} tono={p.tono} size={28} />
              <span className="pl-n">{p.nombre}<small>{p.presentacion}</small></span>
              <span className={`pl-s num ${disponible(p) ? '' : 'out'}`}>{disponible(p) ? `${p.stock} en stock` : 'Agotado'}</span>
              <span className="pl-p num">{soles(p.precio)}</span>
            </li>
          ))}
        </ul>
        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> moverse</span>
          <span><kbd><CornerDownLeft size={11} /></kbd> ver</span>
          <span><kbd>Shift</kbd>+<kbd><CornerDownLeft size={11} /></kbd> reservar</span>
        </div>
      </div>
    </div>
  )
}

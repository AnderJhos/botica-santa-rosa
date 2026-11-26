// Motivo de marca: cada producto vive en una celda de blíster.
import { FORMAS } from '../data/catalogo'

export function Pastilla({ forma = 'tableta', tono = 240, size = 44 }) {
  const c1 = `oklch(0.9 0.06 ${tono})`
  const c2 = `oklch(0.7 0.13 ${tono})`
  const c3 = `oklch(0.5 0.13 ${tono})`
  const f = FORMAS.includes(forma) ? forma : 'tableta'
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {f === 'cápsula' && (
        <g transform="rotate(-35 24 24)">
          <rect x="6" y="16" width="36" height="16" rx="8" fill={c1} />
          <path d="M24 16h10a8 8 0 0 1 0 16H24z" fill={c2} />
          <rect x="10" y="19" width="10" height="3" rx="1.5" fill="white" opacity=".7" />
        </g>
      )}
      {f === 'tableta' && (
        <g>
          <circle cx="24" cy="24" r="15" fill={c1} />
          <circle cx="24" cy="24" r="15" fill="none" stroke={c2} strokeWidth="2" />
          <path d="M14 24h20" stroke={c2} strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="18" cy="17" rx="5" ry="2.5" fill="white" opacity=".7" />
        </g>
      )}
      {f === 'jarabe' && (
        <g>
          <rect x="18" y="6" width="12" height="6" rx="2" fill={c3} />
          <path d="M16 14h16l2 4v20a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V18z" fill={c1} />
          <rect x="16" y="24" width="16" height="10" rx="2" fill={c2} />
        </g>
      )}
      {f === 'gotas' && (
        <g>
          <path d="M24 6c6 9 11 15 11 21a11 11 0 0 1-22 0c0-6 5-12 11-21z" fill={c1} />
          <path d="M24 6c6 9 11 15 11 21a11 11 0 0 1-11 11z" fill={c2} opacity=".6" />
          <ellipse cx="19" cy="27" rx="2.5" ry="4" fill="white" opacity=".7" />
        </g>
      )}
      {f === 'crema' && (
        <g transform="rotate(-30 24 24)">
          <path d="M10 18h22l6 4v4l-6 4H10z" fill={c1} />
          <rect x="38" y="21" width="4" height="6" rx="1" fill={c3} />
          <rect x="12" y="20" width="10" height="8" rx="1" fill={c2} />
        </g>
      )}
      {f === 'sobre' && (
        <g>
          <path d="M10 12h28v26H10z" fill={c1} />
          <path d="M10 12h28l-3 4 3 4H10l3-4z" fill={c2} />
          <rect x="15" y="26" width="18" height="3" rx="1.5" fill={c3} opacity=".6" />
        </g>
      )}
      {f === 'unidad' && (
        <g>
          <rect x="12" y="10" width="24" height="30" rx="5" fill={c1} />
          <rect x="16" y="6" width="16" height="6" rx="2" fill={c3} />
          <path d="M20 25h8M24 21v8" stroke={c3} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}

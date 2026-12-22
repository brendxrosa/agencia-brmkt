'use client'
import { useState } from 'react'

export default function Comparador() {
  const [v, setV] = useState(50)
  return (
    <div className="relative w-full max-w-[520px] mx-auto aspect-[4/5] rounded-[28px] overflow-hidden bg-vinho focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-vinho">
      <img src="/portfolio/sem-maquiagem.jpg" alt="Brenda sem maquiagem" className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${v}%)` }}>
        <img src="/portfolio/com-maquiagem.jpg" alt="Brenda maquiada" className="absolute inset-0 w-full h-full object-cover" />
      </div>
      <span className="absolute left-4 bottom-4 rounded-full bg-offwhite text-vinho text-sm px-3 py-1.5">Sem maquiagem</span>
      <span className="absolute right-4 bottom-4 rounded-full bg-vinho text-offwhite text-sm px-3 py-1.5">Com maquiagem</span>
      <div className="absolute inset-y-0 w-[3px] -ml-[1.5px] bg-lima pointer-events-none" style={{ left: `${v}%` }}>
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-lima text-[#2B3A00] grid place-items-center">
          <svg width="22" height="14" viewBox="0 0 22 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 1 1 7l5 6M16 1l5 6-5 6" /></svg>
        </span>
      </div>
      <input type="range" min={0} max={100} value={v} onChange={e => setV(Number(e.target.value))} aria-label="Comparar sem e com maquiagem"
        className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize m-0 touch-pan-y" />
    </div>
  )
}

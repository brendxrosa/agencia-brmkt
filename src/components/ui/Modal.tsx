'use client'
import { useEffect } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

// Janela: no celular sobe de baixo e ocupa a tela; no computador fica no centro.
// O rodapé (botões de ação) fica sempre visível.
export default function Modal({ titulo, topo, rodape, largo, onClose, children }: {
  titulo: React.ReactNode; topo?: React.ReactNode; rodape?: React.ReactNode; largo?: boolean
  onClose: () => void; children: React.ReactNode
}) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', tecla)
    return () => { document.body.style.overflow = antes; window.removeEventListener('keydown', tecla) }
  }, [onClose])

  return (
    <div className="!m-0 fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className={cn('relative bg-white rounded-t-3xl sm:rounded-3xl shadow-modal w-full flex flex-col max-h-[94dvh] sm:max-h-[90vh] animate-slide-up', largo ? 'sm:max-w-3xl' : 'sm:max-w-xl')}>
        <div className="flex items-start gap-3 px-5 sm:px-6 pt-5 pb-3">
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-xl font-semibold text-vinho leading-tight break-words">{titulo}</h2>
            {topo && <div className="flex items-center gap-2 mt-1.5 flex-wrap">{topo}</div>}
          </div>
          <button onClick={onClose} className="btn-ghost p-2 -mr-2 -mt-1 flex-shrink-0" aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 pb-5 space-y-5">{children}</div>
        {rodape && <div className="border-t border-gray-100 px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{rodape}</div>}
      </div>
    </div>
  )
}

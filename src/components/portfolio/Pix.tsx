'use client'
import { useState } from 'react'
import { PIX_CHAVE, TELEFONE, reais } from '@/lib/portfolio'

export default function Pix({ valor, rotulo }: { valor: number; rotulo: string }) {
  const [ok, setOk] = useState('')
  async function copiar() {
    try { await navigator.clipboard.writeText(PIX_CHAVE); setOk('Copiado') } catch { setOk('Copie o número acima') }
    setTimeout(() => setOk(''), 2500)
  }
  return (
    <div className="bg-vinho text-offwhite rounded-[24px] p-6 sm:p-8">
      <p className="m-0 text-[16px]">{rotulo}</p>
      <p className="font-display text-[52px] leading-none mt-1 mb-6">{reais(valor)}</p>
      <p className="m-0 text-[15px]">Chave Pix (celular), Brenda Rosa</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-1">
        <span className="text-[24px] font-semibold tabular-nums">{TELEFONE}</span>
        <button onClick={copiar} aria-live="polite" className="min-h-[44px] px-6 rounded-full bg-lima text-[#2B3A00] font-semibold border-0 cursor-pointer">{ok || 'Copiar chave'}</button>
      </div>
    </div>
  )
}

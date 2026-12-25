'use client'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { CheckCircle, PenLine } from 'lucide-react'

// Os dois botões da cliente: "Aprovar" ou "Pedir ajuste" (com o motivo obrigatório). Usado em post e documento.
export default function ResponderAprovacao({ textoAprovar = 'Aprovar', opcoes, onAprovar, onAjuste }: {
  textoAprovar?: string
  opcoes?: { key: string; label: string }[]
  onAprovar: () => Promise<void>
  onAjuste: (motivo: string, opcao: string) => Promise<void>
}) {
  const [pedindo, setPedindo] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [opcao, setOpcao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  async function rodar(acao: () => Promise<void>) {
    setSalvando(true); setErro('')
    try { await acao() } catch (e: any) { setErro(e.message || 'Não consegui salvar. Tente de novo.'); setSalvando(false) }
  }
  function mandarAjuste() {
    if (opcoes && !opcao) return setErro('Escolha o que precisa mudar.')
    if (!motivo.trim()) return setErro('Conta pra gente o que precisa mudar.')
    rodar(() => onAjuste(motivo.trim(), opcao))
  }

  return (
    <div className="space-y-3">
      {pedindo && (
        <>
          {opcoes && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">O que precisa mudar?</p>
              <div className="flex flex-wrap gap-2">
                {opcoes.map(o => (
                  <button key={o.key} onClick={() => { setOpcao(o.key); setErro('') }} aria-pressed={opcao === o.key}
                    className={cn('px-3.5 py-2 rounded-full text-sm border transition-all', opcao === o.key ? 'bg-vinho text-white border-vinho' : 'bg-white text-gray-700 border-gray-300')}>{o.label}</button>
                ))}
              </div>
            </div>
          )}
          <textarea autoFocus className="input resize-none text-sm" rows={3} value={motivo} aria-label="O que precisa mudar"
            onChange={e => { setMotivo(e.target.value); setErro('') }} placeholder="Ex.: trocar a foto da capa e tirar o preço do final" />
        </>
      )}
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <div className="flex gap-3">
        {pedindo ? (
          <>
            <button onClick={() => { setPedindo(false); setErro('') }} disabled={salvando} className="btn-secondary px-5">Voltar</button>
            <button onClick={mandarAjuste} disabled={salvando} className="btn-primary flex-1 justify-center">{salvando ? 'Enviando...' : 'Enviar pedido de ajuste'}</button>
          </>
        ) : (
          <>
            <button onClick={() => setPedindo(true)} disabled={salvando} className="flex-1 flex items-center justify-center gap-2 border border-vinho text-vinho bg-white px-3 py-3 rounded-xl font-medium text-sm"><PenLine size={16} /> Pedir ajuste</button>
            <button onClick={() => rodar(onAprovar)} disabled={salvando} className="flex-1 flex items-center justify-center gap-2 bg-emerald-700 text-white px-3 py-3 rounded-xl font-medium text-sm hover:bg-emerald-800"><CheckCircle size={16} /> {salvando ? 'Salvando...' : textoAprovar}</button>
          </>
        )}
      </div>
    </div>
  )
}

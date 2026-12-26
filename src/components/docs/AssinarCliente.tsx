'use client'
import { useState } from 'react'
import { ASSINAR_GOVBR } from '@/lib/docs'
import { ehLink } from '@/lib/arquivos'
import { CheckCircle, PenLine, Upload } from 'lucide-react'

// Assinatura da cliente: pelo link (Autentique ou parecido) ou assinando no gov.br e enviando o arquivo.
export default function AssinarCliente({ doc, onAssinar, onAjuste }: {
  doc: any; onAssinar: (arquivo: File | null) => Promise<void>; onAjuste: (motivo: string) => Promise<void>
}) {
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [pedindo, setPedindo] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const porLink = !!doc.link_assinatura && ehLink(doc.link_assinatura)

  async function rodar(acao: () => Promise<void>) {
    setSalvando(true); setErro('')
    try { await acao() } catch (e: any) { setErro(e.message || 'Não consegui salvar. Tente de novo.'); setSalvando(false) }
  }

  if (pedindo) return (
    <div className="space-y-3">
      <textarea autoFocus className="input resize-none text-sm" rows={3} value={motivo} aria-label="O que precisa mudar" onChange={e => { setMotivo(e.target.value); setErro('') }} placeholder="Ex.: corrigir meu endereço na primeira página" />
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <div className="flex gap-3">
        <button onClick={() => { setPedindo(false); setErro('') }} disabled={salvando} className="btn-secondary px-5">Voltar</button>
        <button onClick={() => motivo.trim() ? rodar(() => onAjuste(motivo.trim())) : setErro('Conta pra gente o que precisa mudar.')} disabled={salvando} className="btn-primary flex-1 justify-center">{salvando ? 'Enviando...' : 'Enviar pedido de ajuste'}</button>
      </div>
    </div>
  )

  return (
    <div className="space-y-3">
      {porLink ? (
        <a href={doc.link_assinatura} target="_blank" rel="noopener noreferrer" className="btn-primary w-full flex items-center justify-center gap-2 no-underline"><PenLine size={16} /> 1. Assinar online</a>
      ) : (
        <p className="text-sm text-gray-700">Baixe o contrato, assine de graça no <a href={ASSINAR_GOVBR} target="_blank" rel="noopener noreferrer" className="underline text-vinho font-medium">gov.br</a> (ou no app que você já usa) e envie aqui.</p>
      )}
      <label className="flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl px-3 py-2.5 cursor-pointer hover:border-vinho text-sm text-gray-700">
        <Upload size={16} className="flex-shrink-0" /> <span className="truncate">{arquivo ? arquivo.name : porLink ? 'Anexar o assinado (opcional)' : 'Escolher o contrato assinado'}</span>
        <input type="file" accept="application/pdf,image/*" className="hidden" onChange={e => { setArquivo(e.target.files?.[0] || null); setErro('') }} />
      </label>
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
      <div className="flex gap-3">
        <button onClick={() => { setPedindo(true); setErro('') }} disabled={salvando} className="btn-secondary text-sm px-4">Pedir ajuste</button>
        <button disabled={salvando} onClick={() => porLink || arquivo ? rodar(() => onAssinar(arquivo)) : setErro('Escolha o arquivo assinado primeiro.')}
          className="flex-1 flex items-center justify-center gap-2 bg-emerald-700 text-white px-3 py-3 rounded-xl font-medium text-sm hover:bg-emerald-800">
          <CheckCircle size={16} /> {salvando ? 'Enviando...' : porLink ? '2. Já assinei' : 'Enviar assinado'}</button>
      </div>
    </div>
  )
}

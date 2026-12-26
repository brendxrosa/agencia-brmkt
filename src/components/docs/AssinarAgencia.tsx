'use client'
import { useState } from 'react'
import { ASSINAR_GOVBR } from '@/lib/docs'
import { formatDate } from '@/lib/utils'
import { ExternalLink, FileText, FolderOpen, Upload } from 'lucide-react'

// Lado da agência: mostra em que pé está a assinatura e recebe a versão final, com as duas assinaturas.
export default function AssinarAgencia({ doc, onFinalizar }: { doc: any; onFinalizar: (arquivo: File | null) => Promise<void> }) {
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const b = 'btn-secondary text-sm flex items-center justify-center gap-2 no-underline'

  async function finalizar() {
    if (!arquivo && !doc.link_assinatura) return setErro('Escolha o arquivo com as duas assinaturas.')
    setSalvando(true); setErro('')
    try { await onFinalizar(arquivo) } catch (e: any) { setErro(e.message) }
    setSalvando(false)
  }

  const passo = (feito: boolean, texto: string) => <li className="flex gap-2"><span className={feito ? 'text-emerald-700 font-bold' : 'text-gray-400'}>{feito ? '✓' : '○'}</span><span className={feito ? 'text-gray-800' : 'text-gray-600'}>{texto}</span></li>
  return (
    <div className="bg-creme rounded-2xl p-4 space-y-3 text-sm">
      <ol className="space-y-1.5">
        {passo(!!doc.assinado_cliente_em, doc.assinado_cliente_em ? 'Cliente assinou em ' + formatDate(doc.assinado_cliente_em, 'dd/MM/yyyy') : 'Esperando a cliente assinar')}
        {passo(!!doc.assinado_agencia_em, doc.assinado_agencia_em ? 'Você assinou em ' + formatDate(doc.assinado_agencia_em, 'dd/MM/yyyy') : 'Você assina')}
      </ol>
      {doc.assinado_cliente_em && !doc.assinado_agencia_em && (
        <>
          <div className="flex flex-wrap gap-2">
            {doc.assinado_cliente_url && <a href={doc.assinado_cliente_url} target="_blank" rel="noopener noreferrer" className={b}><FileText size={14} /> Abrir o que a cliente assinou</a>}
            {doc.link_assinatura
              ? <a href={doc.link_assinatura} target="_blank" rel="noopener noreferrer" className={b}><ExternalLink size={14} /> Abrir link de assinatura</a>
              : <a href={ASSINAR_GOVBR} target="_blank" rel="noopener noreferrer" className={b}><ExternalLink size={14} /> Assinar no gov.br</a>}
          </div>
          <label className="flex items-center justify-center gap-2 bg-white border-2 border-dashed border-gray-300 rounded-xl p-3 cursor-pointer hover:border-vinho text-gray-700">
            <Upload size={16} /> <span className="truncate">{arquivo ? arquivo.name : 'Subir a versão com as duas assinaturas'}</span>
            <input type="file" accept="application/pdf,image/*" className="hidden" onChange={e => { setArquivo(e.target.files?.[0] || null); setErro('') }} />
          </label>
          {erro && <p className="text-red-600" role="alert">{erro}</p>}
          <button onClick={finalizar} disabled={salvando} className="btn-primary w-full justify-center">{salvando ? 'Salvando...' : 'Concluir contrato'}</button>
        </>
      )}
      {doc.assinado_agencia_em && doc.clientes?.drive_url && (
        <a href={doc.clientes.drive_url} target="_blank" rel="noopener noreferrer" className={b}><FolderOpen size={14} /> Abrir o Drive da cliente pra guardar uma cópia</a>
      )}
    </div>
  )
}

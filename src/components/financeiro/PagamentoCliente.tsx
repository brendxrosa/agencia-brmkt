'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { enviarArquivo } from '@/lib/arquivos'
import { situacaoPag } from '@/lib/pagamentos'
import { CheckCircle, CreditCard, FileText, Paperclip } from 'lucide-react'

const SIT = {
  pago: { t: 'Pago', cor: 'bg-emerald-100 text-emerald-800', borda: '' },
  avisou: { t: 'Você avisou que pagou', cor: 'bg-blue-100 text-blue-800', borda: 'border-l-4 border-l-blue-400' },
  atrasado: { t: 'Venceu', cor: 'bg-red-100 text-red-800', borda: 'border-l-4 border-l-red-500' },
  pendente: { t: 'Em aberto', cor: 'bg-orange-100 text-orange-800', borda: 'border-l-4 border-l-orange-400' },
}

// Um mês no portal da cliente: abre o boleto, paga pelo link e avisa que pagou.
export default function PagamentoCliente({ pag, onMudou }: { pag: any; onMudou: () => void }) {
  const supabase = createClient()
  const [avisando, setAvisando] = useState(false)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const s = situacaoPag(pag)
  const boletos = [[pag.boleto_arquivo, 'Abrir boleto'], [pag.boleto_link, pag.boleto_arquivo ? 'Boleto online' : 'Abrir boleto']].filter(([l]) => l)
  const temComo = boletos.length > 0 || pag.link_pagamento

  async function gravar(dados: () => Promise<any>) {
    setSalvando(true); setErro('')
    try {
      const { data, error } = await supabase.from('pagamentos').update(await dados()).eq('id', pag.id).select('id')
      if (error || !data?.length) throw new Error('Não consegui salvar. Tente de novo.')
      setAvisando(false); setArquivo(null); onMudou()
    } catch (e: any) { setErro(e.message) }
    setSalvando(false)
  }

  return (
    <div className={cn('card space-y-3', SIT[s].borda)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-gray-800">{pag.mes_referencia || 'Pagamento'}</p>
          <p className="text-[13px] text-gray-600">{s === 'pago' ? (pag.data_pagamento ? 'Pago em ' + formatDate(pag.data_pagamento) : 'Pago') : (s === 'atrasado' ? 'Venceu em ' : 'Vence em ') + formatDate(pag.vencimento)}{pag.observacoes ? ' · ' + pag.observacoes : ''}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="font-display font-bold text-vinho">{formatCurrency(pag.valor)}</p>
          <span className={cn('badge text-xs', SIT[s].cor)}>{SIT[s].t}</span>
        </div>
      </div>

      {(s === 'pendente' || s === 'atrasado') && !avisando && (
        <>
          <div className="flex flex-wrap gap-2">
            {pag.link_pagamento && <a href={pag.link_pagamento} target="_blank" rel="noopener noreferrer" className="btn-primary text-sm flex-1 min-w-[10rem] whitespace-nowrap flex items-center justify-center gap-2 no-underline"><CreditCard size={15} /> Pagar pelo link</a>}
            {boletos.map(([l, t]) => <a key={t} href={l} target="_blank" rel="noopener noreferrer" className={cn(pag.link_pagamento ? 'btn-secondary' : 'btn-primary', 'text-sm flex-1 min-w-[10rem] whitespace-nowrap flex items-center justify-center gap-2 no-underline')}><FileText size={15} /> {t}</a>)}
            <button onClick={() => setAvisando(true)} className="btn-secondary text-sm flex-1 min-w-[10rem] whitespace-nowrap flex items-center justify-center gap-2"><CheckCircle size={15} /> Já paguei</button>
          </div>
          {!temComo && <p className="text-[13px] text-gray-600">O boleto e o link deste mês aparecem aqui assim que a agência colocar.</p>}
        </>
      )}

      {avisando && (
        <div className="bg-creme rounded-xl p-4 space-y-3">
          <p className="text-sm text-gray-700">Boa! Se quiser, mande o comprovante junto. Não é obrigatório.</p>
          <label className="flex items-center gap-2 text-sm text-vinho underline cursor-pointer">
            <Paperclip size={14} /> <span className="truncate">{arquivo ? arquivo.name : 'Anexar comprovante'}</span>
            <input type="file" accept="application/pdf,image/*" className="hidden" onChange={e => setArquivo(e.target.files?.[0] || null)} />
          </label>
          <div className="flex gap-2">
            <button onClick={() => { setAvisando(false); setArquivo(null) }} disabled={salvando} className="btn-secondary text-sm px-4">Voltar</button>
            <button disabled={salvando} className="btn-primary text-sm flex-1 justify-center"
              onClick={() => gravar(async () => ({ cliente_informou_em: new Date().toISOString(), ...(arquivo ? { comprovante_url: await enviarArquivo(arquivo, 'comprovantes') } : {}) }))}>
              {salvando ? 'Avisando...' : 'Avisar que paguei'}</button>
          </div>
        </div>
      )}

      {s === 'avisou' && (
        <p className="text-[13px] text-gray-600">Obrigada! A agência vai conferir e confirmar.{' '}
          {pag.comprovante_url && <a href={pag.comprovante_url} target="_blank" rel="noopener noreferrer" className="underline text-vinho mr-2">Ver comprovante</a>}
          <button disabled={salvando} onClick={() => gravar(async () => ({ cliente_informou_em: null, comprovante_url: null }))} className="underline">Marquei sem querer</button></p>
      )}
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
    </div>
  )
}

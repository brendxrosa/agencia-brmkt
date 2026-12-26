'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ehLink, enviarArquivo, nomeDoArquivo } from '@/lib/arquivos'
import { nomeMes } from '@/lib/pagamentos'
import Modal from '@/components/ui/Modal'
import { Paperclip, Upload, X } from 'lucide-react'

// Um mês de uma cliente: valor, vencimento, boleto e links. Serve pra criar e pra editar.
export default function EditarPagamento({ pag, clientes, onClose, onSalvo }: {
  pag: any; clientes: any[]; onClose: () => void; onSalvo: (aviso: string) => void
}) {
  const supabase = createClient()
  const novo = !pag.id
  const [f, setF] = useState({
    cliente_id: pag.cliente_id || '', valor: pag.valor != null ? String(pag.valor) : '', vencimento: String(pag.vencimento || '').slice(0, 10),
    mes_referencia: pag.mes_referencia || '', observacoes: pag.observacoes || '', status: pag.status || 'pendente',
    boleto_arquivo: pag.boleto_arquivo || '', boleto_link: pag.boleto_link || '', link_pagamento: pag.link_pagamento || '',
  })
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const muda = (campo: string) => (e: any) => { const v = e.target.value; setErro(''); setF(x => ({ ...x, [campo]: v })) }

  async function salvar() {
    const valor = Number(f.valor.replace(',', '.'))
    if (!f.cliente_id || !(valor > 0) || !f.vencimento) return setErro('Preencha cliente, valor e vencimento.')
    if ([f.boleto_link, f.link_pagamento].some(l => l.trim() && !ehLink(l))) return setErro('Os links precisam começar com https://')
    setSalvando(true); setErro('')
    try {
      const boleto_arquivo = arquivo ? await enviarArquivo(arquivo, 'boletos') : f.boleto_arquivo || null
      const dados: any = {
        cliente_id: f.cliente_id, valor, vencimento: f.vencimento, mes_referencia: f.mes_referencia.trim() || nomeMes(f.vencimento),
        observacoes: f.observacoes.trim() || null, boleto_arquivo, boleto_link: f.boleto_link.trim() || null, link_pagamento: f.link_pagamento.trim() || null,
        ...(novo ? { status: f.status } : {}),
      }
      const { error } = novo ? await supabase.from('pagamentos').insert(dados) : await supabase.from('pagamentos').update(dados).eq('id', pag.id)
      if (error) throw new Error('Não salvou: ' + error.message)
      onSalvo(dados.boleto_arquivo || dados.boleto_link || dados.link_pagamento ? 'Salvo. A cliente já vê o boleto e os links no portal.' : 'Salvo.')
    } catch (e: any) { setErro(e.message); setSalvando(false) }
  }

  return (
    <Modal titulo={novo ? 'Novo lançamento' : `${String(pag.clientes?.nome || '').trim()} · ${pag.mes_referencia || 'pagamento'}`} onClose={onClose}
      rodape={<>
        {erro && <p className="text-sm text-red-600 mb-3" role="alert">{erro}</p>}
        <button onClick={salvar} disabled={salvando} className="btn-primary w-full justify-center py-3">{salvando ? (arquivo ? 'Enviando boleto...' : 'Salvando...') : 'Salvar'}</button>
      </>}>
      {novo && (
        <div><label className="label" htmlFor="p-cli">Cliente</label>
          <select id="p-cli" className="input" value={f.cliente_id} onChange={e => {
            const c = clientes.find(x => x.id === e.target.value)
            setF(x => ({ ...x, cliente_id: e.target.value, valor: c?.valor_mensal ? String(c.valor_mensal) : x.valor }))
          }}>
            <option value="">Selecione</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select></div>
      )}
      <div className="grid grid-cols-2 gap-4">
        <div><label className="label" htmlFor="p-val">Valor</label><input id="p-val" className="input" inputMode="decimal" value={f.valor} onChange={muda('valor')} placeholder="0,00" /></div>
        <div><label className="label" htmlFor="p-ven">Vencimento</label><input id="p-ven" className="input" type="date" value={f.vencimento} onChange={muda('vencimento')} /></div>
      </div>
      <div><label className="label" htmlFor="p-mes">Mês de referência</label>
        <input id="p-mes" className="input" value={f.mes_referencia} onChange={muda('mes_referencia')} placeholder={f.vencimento ? nomeMes(f.vencimento) : 'Ex.: Janeiro 2027'} /></div>

      <fieldset className="bg-creme rounded-2xl p-4 space-y-4">
        <legend className="sr-only">Como a cliente paga</legend>
        <p className="text-sm text-gray-700"><strong className="block text-vinho">Como a cliente paga</strong>Preencha o que tiver. Cada um vira um botão no portal dela.</p>
        <div>
          <span className="label">Boleto em PDF</span>
          {arquivo || f.boleto_arquivo ? (
            <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-sm text-emerald-800">
              <Paperclip size={14} /><span className="flex-1 truncate">{arquivo ? arquivo.name : nomeDoArquivo(f.boleto_arquivo)}</span>
              <button onClick={() => { setArquivo(null); setF(x => ({ ...x, boleto_arquivo: '' })) }} className="underline text-xs flex items-center gap-1"><X size={12} /> Trocar</button>
            </div>
          ) : (
            <label className="flex items-center justify-center gap-2 bg-white border-2 border-dashed border-gray-300 rounded-xl p-3 cursor-pointer hover:border-vinho text-sm text-gray-600">
              <Upload size={16} /> Escolher boleto
              <input type="file" accept="application/pdf,image/*" className="hidden" onChange={e => { setArquivo(e.target.files?.[0] || null); setErro('') }} />
            </label>
          )}
        </div>
        <div><label className="label" htmlFor="p-bol">Link do boleto</label><input id="p-bol" className="input" value={f.boleto_link} onChange={muda('boleto_link')} placeholder="https://" /></div>
        <div><label className="label" htmlFor="p-lin">Link de pagamento (cartão, Pix)</label><input id="p-lin" className="input" value={f.link_pagamento} onChange={muda('link_pagamento')} placeholder="https://" /></div>
      </fieldset>

      {novo && (
        <div><span className="label">Situação</span>
          <div className="flex gap-2">{([['pendente', 'Em aberto'], ['pago', 'Já pago']] as const).map(([k, t]) => (
            <button key={k} onClick={() => setF(x => ({ ...x, status: k }))} aria-pressed={f.status === k}
              className={'flex-1 py-2 rounded-xl text-sm font-medium ' + (f.status === k ? 'bg-vinho text-white' : 'bg-creme text-gray-700')}>{t}</button>
          ))}</div></div>
      )}
      <div><label className="label" htmlFor="p-obs">Observação (a cliente também vê)</label>
        <input id="p-obs" className="input" value={f.observacoes} onChange={muda('observacoes')} placeholder="Ex.: parcela 1 de 3" /></div>
    </Modal>
  )
}

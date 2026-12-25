'use client'
import { clienteDoPortal } from '@/lib/portal'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, formatDate } from '@/lib/utils'
import { TIPOS_FINANCEIROS, tipoDoc } from '@/lib/docs'
import DocCliente from '@/components/docs/DocCliente'
import { FileText, ExternalLink, CreditCard, FileCheck, ChevronRight, FolderOpen, Search, X } from 'lucide-react'

export default function ClienteDocsPage() {
  const supabase = createClient()
  const [docs, setDocs] = useState<any[]>([])
  const [pagamentos, setPagamentos] = useState<any[]>([])
  const [clienteInfo, setClienteInfo] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [docAberto, setDocAberto] = useState<any>(null)
  const [erro, setErro] = useState('')
  const [aba, setAba] = useState('documentos')
  const [busca, setBusca] = useState('')

  async function carregar() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setErro('Seu acesso expirou. Entre de novo no portal.'); return setLoading(false) }

    const { data: profile } = await supabase
      .from('profiles').select('cliente_id, role').eq('id', user.id).single()
    if (profile) profile.cliente_id = clienteDoPortal(profile)
    if (!profile?.cliente_id) { setErro('Seu acesso ainda não está ligado a uma empresa. Fale com a agência.'); return setLoading(false) }

    const [{ data: d }, { data: p }, { data: c }] = await Promise.all([
      supabase.from('docs').select('*')
        .eq('cliente_id', profile.cliente_id).eq('visivel_cliente', true).neq('status_aprovacao', 'arquivado')
        .order('updated_at', { ascending: false }),
      supabase.from('pagamentos').select('*')
        .eq('cliente_id', profile.cliente_id)
        .order('vencimento', { ascending: false }),
      supabase.from('clientes').select('*').eq('id', profile.cliente_id).single()
    ])

    setDocs(d || [])
    setPagamentos(p || [])
    setClienteInfo(c)
    setLoading(false)
  }

  useEffect(() => { carregar() }, [])

  const financeiros = docs.filter(d => TIPOS_FINANCEIROS.includes(d.tipo))
  const comuns = docs.filter(d => !TIPOS_FINANCEIROS.includes(d.tipo))
  const achados = busca ? comuns.filter(d => d.titulo?.toLowerCase().includes(busca.toLowerCase())) : comuns

  const cartaoDoc = (doc: any) => (
    <button key={doc.id} onClick={() => setDocAberto(doc)} className="card w-full flex items-center gap-3 text-left hover:shadow-card-hover transition-all">
      <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', tipoDoc(doc.tipo).cor)}><FileText size={17} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-gray-800 break-words">{doc.titulo}</span>
        <span className="block text-[13px] text-gray-600 mt-0.5">{tipoDoc(doc.tipo).label} · {formatDate(doc.updated_at, 'dd/MM/yyyy')}</span>
        {doc.status_aprovacao === 'aguardando' && <span className="badge text-xs mt-1.5 inline-block bg-orange-100 text-orange-800">Esperando sua aprovação</span>}
        {doc.status_aprovacao === 'reprovado' && <span className="badge text-xs mt-1.5 inline-block bg-blue-100 text-blue-700">Em ajuste pela agência</span>}
      </span>
      <ChevronRight size={18} className="text-gray-400 flex-shrink-0" />
    </button>
  )
  const pagosMes = pagamentos.filter(p => p.status === 'pago')
  const pendentes = pagamentos.filter(p => p.status === 'pendente' || p.status === 'atrasado')

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Meus Documentos</h1>
        <p className="text-gray-600 text-sm mt-1">Toque em um documento pra abrir.</p>
      </div>

      {erro && <p className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm" role="alert">{erro}</p>}

      <div className="flex gap-1 bg-creme rounded-xl p-1">
        {[
          ['documentos', 'Documentos', FileText],
          ['financeiro', 'Financeiro', CreditCard],
        ].map(([v, l, Icon]: any) => (
          <button key={v} onClick={() => setAba(v)}
            className={cn('flex-1 py-2 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2',
              aba === v ? 'bg-white shadow-card text-vinho' : 'text-gray-500 hover:text-gray-700')}>
            <Icon size={14} /> {l}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="card h-16 animate-pulse bg-creme" />)}</div>
      ) : (
        <>
          {aba === 'documentos' && (
            <div className="space-y-4">

              {/* Barra de busca */}
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input className="input pl-9 pr-9 text-sm" placeholder="Pesquisar documentos..."
                  value={busca} onChange={e => setBusca(e.target.value)} />
                {busca && (
                  <button onClick={() => setBusca('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Google Drive */}
              {clienteInfo?.drive_url && (
                <a href={clienteInfo.drive_url} target="_blank" rel="noopener noreferrer"
                  className="card flex items-center gap-3 hover:shadow-card-hover transition-all group">
                  <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                    <FolderOpen size={18} className="text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">Google Drive</p>
                    <p className="text-xs text-gray-400">Clique para acessar seus arquivos</p>
                  </div>
                  <ExternalLink size={16} className="text-gray-400 group-hover:text-vinho transition-colors" />
                </a>
              )}

              {/* Docs */}
              {achados.length === 0 ? (
                <div className="card text-center py-12">
                  <FileText size={32} className="mx-auto mb-2 text-gray-300" />
                  <p className="text-gray-600 text-sm">{busca ? 'Nenhum documento com esse nome.' : 'Nenhum documento por aqui ainda. Quando a agência enviar, aparece nesta tela.'}</p>
                </div>
              ) : <div className="space-y-2">{achados.map(cartaoDoc)}</div>}
            </div>
          )}

          {aba === 'financeiro' && (
            <div className="space-y-4">
              {pendentes.length > 0 && (
                <div className="space-y-2">
                  <h3 className="section-title text-sm text-orange-600">⚠️ Pendente de pagamento</h3>
                  {pendentes.map(pag => (
                    <div key={pag.id} className="card border-l-4 border-l-orange-400">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-800">{pag.mes_referencia || 'Pagamento'}</p>
                          <p className="text-xs text-gray-400">Vence {formatDate(pag.vencimento)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-display font-bold text-vinho">
                            R$ {pag.valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                          <span className={cn('badge text-xs', {
                            'bg-orange-100 text-orange-700': pag.status === 'pendente',
                            'bg-red-100 text-red-700': pag.status === 'atrasado',
                          })}>
                            {pag.status === 'atrasado' ? '🔴 Atrasado' : '🟡 Pendente'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {pagosMes.length > 0 && (
                <div className="space-y-2">
                  <h3 className="section-title text-sm">Histórico de pagamentos</h3>
                  {pagosMes.map(pag => (
                    <div key={pag.id} className="card flex items-center gap-4">
                      <div className="w-8 h-8 bg-emerald-100 rounded-xl flex items-center justify-center flex-shrink-0">
                        <FileCheck size={14} className="text-emerald-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">{pag.mes_referencia || 'Pagamento'}</p>
                        {pag.data_pagamento && <p className="text-xs text-gray-400">Pago em {formatDate(pag.data_pagamento)}</p>}
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-emerald-700">
                          R$ {pag.valor?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                        <span className="badge bg-emerald-100 text-emerald-700 text-xs">Pago ✓</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Boleto, nota e comprovante */}
              {financeiros.length > 0 && (
                <div className="space-y-2">
                  <h3 className="section-title text-sm">Boletos, notas e comprovantes</h3>
                  {financeiros.map(cartaoDoc)}
                </div>
              )}
              {pagamentos.length === 0 && financeiros.length === 0 && (
                <div className="card text-center py-12">
                  <CreditCard size={32} className="mx-auto mb-2 text-gray-200" />
                  <p className="text-gray-500 text-sm">Nenhum registro financeiro ainda</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
      {docAberto && <DocCliente doc={docAberto} onClose={() => setDocAberto(null)} onRespondido={() => { setDocAberto(null); carregar() }} />}
    </div>
  )
}

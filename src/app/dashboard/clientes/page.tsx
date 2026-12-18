'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { type Cliente } from '@/types'
import { formatCurrency, getInitials, cn, CORES_CLIENTES } from '@/lib/utils'
import { Plus, Search, Users, MoreVertical, Instagram, Phone, Mail, X, FileText, Send, ExternalLink, MessageCircle, Folder, Pencil } from 'lucide-react'
import ContratoUpload from '@/components/ContratoUpload'
import ModelosEmail from '@/components/ModelosEmail'

const SEGMENTOS = ['Saúde', 'Beleza', 'Moda', 'Esporte', 'Alimentação', 'Educação', 'Tecnologia', 'Imobiliário', 'Jurídico', 'Outro']
const PLANOS = ['Básico', 'Intermediário', 'Premium', 'Personalizado']

function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-3xl shadow-modal w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-slide-up">
        {children}
      </div>
    </div>
  )
}

export default function ClientesPage() {
  const supabase = createClient()
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [modalAberto, setModalAberto] = useState(false)
  const [modalEstrategia, setModalEstrategia] = useState(false)
  const [editando, setEditando] = useState<Cliente | null>(null)
  const [clienteEstrategia, setClienteEstrategia] = useState<any>(null)
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [userId, setUserId] = useState('')
  const [enviandoDoc, setEnviandoDoc] = useState(false)
  const [detalhe, setDetalhe] = useState<any>(null)
  const [pagsDetalhe, setPagsDetalhe] = useState<any[]>([])
  const [formDoc, setFormDoc] = useState({ titulo: '', descricao: '', conteudo: '', link_arquivo: '' })
  const [form, setForm] = useState<Partial<Cliente & { data_inicio_contrato: string; data_fim_contrato: string; drive_url: string }>>({
    nome: '', email: '', telefone: '', instagram: '', empresa: '',
    segmento: '', plano: 'Básico', valor_mensal: 0, dia_vencimento: 10,
    status: 'ativo', cor: CORES_CLIENTES[0], persona: '', tom_de_voz: '',
    objetivo: '', observacoes: '', data_inicio_contrato: '', data_fim_contrato: '', drive_url: '', forma_pagamento: '', servicos_contratados: ''
  })

  async function carregar() {
    const { data } = await supabase.from('clientes').select('*').order('nome')
    setClientes(data || [])
    setLoading(false)
    const { data: { user } } = await supabase.auth.getUser()
    if (user) setUserId(user.id)
  }

  useEffect(() => { carregar() }, [])

async function salvar(f: any) {
  if (!f.nome || !f.email) return alert('Nome e e-mail são obrigatórios!')
  
  const dados = {
    nome: f.nome,
    email: f.email,
    telefone: f.telefone || null,
    instagram: f.instagram || null,
    empresa: f.empresa || null,
    segmento: f.segmento || null,
    plano: f.plano || 'Básico',
    valor_mensal: f.valor_mensal || 0,
    dia_vencimento: f.dia_vencimento || 10,
    status: f.status || 'ativo',
    cor: f.cor || CORES_CLIENTES[0],
    persona: f.persona || null,
    tom_de_voz: f.tom_de_voz || null,
    objetivo: f.objetivo || null,
    observacoes: f.observacoes || null,
    data_inicio_contrato: f.data_inicio_contrato || null,
    data_fim_contrato: f.data_fim_contrato || null,
    forma_pagamento: (f as any).forma_pagamento || null,
    servicos_contratados: (f as any).servicos_contratados || null,
    drive_url: f.drive_url || null,
    tipo: (f as any).tipo || 'direto',
    publica_sem_aprovacao: !!(f as any).publica_sem_aprovacao,
    ...(f.briefing_url ? { briefing_url: f.briefing_url } : {}),
  }

  if (editando?.id) {
    await supabase.from('clientes').update(dados).eq('id', editando.id)
  } else {
    await supabase.from('clientes').insert(dados)
  }
  setModalAberto(false)
  setEditando(null)
  carregar()
}

  async function abrirDetalhe(c: any) {
    setDetalhe(c)
    setPagsDetalhe([])
    const { data } = await supabase.from('pagamentos').select('*').eq('cliente_id', c.id).order('vencimento', { ascending: false }).limit(12)
    setPagsDetalhe(data || [])
  }
  async function marcarPagoDetalhe(id: string) {
    await supabase.from('pagamentos').update({ status: 'pago', data_pagamento: new Date().toISOString().split('T')[0] }).eq('id', id)
    if (detalhe) abrirDetalhe(detalhe)
  }

  async function excluir(id: string) {
    if (!confirm('Tem certeza que deseja excluir este cliente?')) return
    await supabase.from('clientes').delete().eq('id', id)
    carregar()
  }

  async function enviarEstrategia() {
    if (!formDoc.titulo || !clienteEstrategia) return alert('Título é obrigatório!')
    setEnviandoDoc(true)
    await supabase.from('aprovacoes_docs').insert({
      cliente_id: clienteEstrategia.id,
      titulo: formDoc.titulo,
      descricao: formDoc.descricao,
      conteudo: formDoc.conteudo,
      link_arquivo: formDoc.link_arquivo || null,
      status: 'pendente',
      criado_por: userId,
    })
    setModalEstrategia(false)
    setFormDoc({ titulo: '', descricao: '', conteudo: '', link_arquivo: '' })
    setEnviandoDoc(false)
    alert(`Estratégia enviada para ${clienteEstrategia.nome}!`)
  }

  const filtrados = clientes.filter(c => {
    const buscaOk = c.nome.toLowerCase().includes(busca.toLowerCase()) || c.email.toLowerCase().includes(busca.toLowerCase())
    const statusOk = filtroStatus === 'todos' || c.status === filtroStatus
    return buscaOk && statusOk
  })

  const ativos = clientes.filter(c => c.status === 'ativo').length
  const receitaMensal = clientes.filter(c => c.status === 'ativo').reduce((acc, c) => acc + c.valor_mensal, 0)

  function abrirEditar(cliente: Cliente) {
    setEditando(cliente)
    setForm({
      ...cliente,
      data_inicio_contrato: (cliente as any).data_inicio_contrato || '',
      data_fim_contrato: (cliente as any).data_fim_contrato || '',
      forma_pagamento: (cliente as any).forma_pagamento || '',
      servicos_contratados: (cliente as any).servicos_contratados || '',
      drive_url: (cliente as any).drive_url || '',
    })
    setModalAberto(true)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Clientes</h1>
          <p className="text-gray-500 text-sm mt-1">{ativos} ativos · {formatCurrency(receitaMensal)}/mês</p>
        </div>
        <button onClick={() => { setEditando(null); setForm({ nome: '', email: '', telefone: '', instagram: '', empresa: '', segmento: '', plano: 'Básico', valor_mensal: 0, dia_vencimento: 10, status: 'ativo', cor: CORES_CLIENTES[0], persona: '', tom_de_voz: '', objetivo: '', observacoes: '', data_inicio_contrato: '', data_fim_contrato: '', drive_url: '', forma_pagamento: '', servicos_contratados: '' }); setModalAberto(true) }}
          className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Novo cliente
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input pl-9" placeholder="Buscar cliente..." value={busca} onChange={e => setBusca(e.target.value)} />
        </div>
        <div className="flex gap-2">
          {[['todos','Todos'],['ativo','Ativos'],['pausado','Pausados'],['encerrado','Encerrados']].map(([v,l]) => (
            <button key={v} onClick={() => setFiltroStatus(v)}
              className={cn('px-3 py-2 rounded-xl text-sm font-medium transition-all',
                filtroStatus === v ? 'bg-vinho text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-creme')}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="card h-40 animate-pulse bg-creme" />)}
        </div>
      ) : filtrados.length === 0 ? (
        <div className="card text-center py-16">
          <Users size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="text-gray-500 font-medium">Nenhum cliente encontrado</p>
          <button onClick={() => setModalAberto(true)} className="btn-primary mt-4 inline-flex items-center gap-2">
            <Plus size={16} /> Cadastrar cliente
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtrados.map(cliente => (
            <div key={cliente.id} onClick={() => abrirDetalhe(cliente)} className="card-hover group relative cursor-pointer">
              <div className="absolute top-4 right-4 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                <div className="relative">
                  <button className="btn-ghost p-1.5" onClick={e => {
                    e.stopPropagation()
                    const menu = document.getElementById(`menu-${cliente.id}`)
                    if (menu) menu.classList.toggle('hidden')
                  }}>
                    <MoreVertical size={16} />
                  </button>
                  <div id={`menu-${cliente.id}`} className="hidden absolute right-0 top-8 bg-white border border-gray-100 rounded-xl shadow-card-hover z-10 py-1 min-w-40">
                    <button onClick={() => abrirEditar(cliente)}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-creme transition-colors">Editar</button>
                    <button onClick={() => { setClienteEstrategia(cliente); setModalEstrategia(true) }}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-creme transition-colors flex items-center gap-2">
                      <FileText size={13} /> Enviar estratégia
                    </button>
                    <button onClick={() => excluir(cliente.id)}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors">Excluir</button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-display font-bold text-lg flex-shrink-0"
                  style={{ backgroundColor: cliente.cor }}>
                  {getInitials(cliente.nome)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 truncate">{cliente.nome}</p>
                  {(cliente as any).empresa && <p className="text-xs text-gray-400 truncate">{(cliente as any).empresa}</p>}
                </div>
              </div>

              <div className="space-y-1.5 mb-4">
                {cliente.email && <div className="flex items-center gap-2 text-xs text-gray-500"><Mail size={12} /><span className="truncate">{cliente.email}</span></div>}
                {cliente.instagram && <div className="flex items-center gap-2 text-xs text-gray-500"><Instagram size={12} /><span>{cliente.instagram}</span></div>}
                {cliente.telefone && <div className="flex items-center gap-2 text-xs text-gray-500"><Phone size={12} /><span>{cliente.telefone}</span></div>}
              </div>

              {(cliente as any).data_fim_contrato && (
                <div className="mb-3 text-xs text-gray-400">
                  📅 Contrato até {new Date((cliente as any).data_fim_contrato).toLocaleDateString('pt-BR')}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-gray-50">
                <div>
                  <p className="text-sm font-semibold text-vinho">{formatCurrency(cliente.valor_mensal)}</p>
                  <p className="text-xs text-gray-400">{cliente.plano}</p>
                </div>
                <span className={cn('badge text-xs', {
                  'bg-emerald-100 text-emerald-700': cliente.status === 'ativo',
                  'bg-yellow-100 text-yellow-700': cliente.status === 'pausado',
                  'bg-red-100 text-red-700': cliente.status === 'encerrado',
                })}>
                  {cliente.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detalhe do cliente */}
      <Modal open={!!detalhe} onClose={() => setDetalhe(null)}>
        {detalhe && (() => {
          const d: any = detalhe
          const tel = (d.telefone || '').replace(/\D/g, '')
          const wa = tel ? 'https://wa.me/' + (tel.length <= 11 ? '55' + tel : tel) : ''
          const ig = d.instagram ? 'https://instagram.com/' + String(d.instagram).replace('@', '') : ''
          const dias = d.data_fim_contrato ? Math.ceil((new Date(d.data_fim_contrato).getTime() - Date.now()) / 86400000) : null
          const hojeStr = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bahia' })
          const stat = (p: any) => (p.status === 'pendente' && String(p.vencimento).slice(0, 10) < hojeStr) ? 'atrasado' : p.status
          const corStat: Record<string, string> = { pago: 'bg-emerald-100 text-emerald-700', pendente: 'bg-orange-100 text-orange-700', atrasado: 'bg-red-100 text-red-700', cancelado: 'bg-gray-100 text-gray-600' }
          const Btn = ({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 rounded-xl bg-creme hover:bg-rosa-pale text-sm text-gray-700 transition-colors">{icon}{children}</a>
          )
          return (
            <div className="p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-display font-bold text-xl flex-shrink-0" style={{ backgroundColor: d.cor }}>{getInitials(d.nome)}</div>
                <div className="flex-1 min-w-0">
                  <h2 className="font-display text-xl font-semibold text-gray-800 truncate">{d.nome}</h2>
                  <p className="text-xs text-gray-400 truncate">{[d.empresa, d.segmento, d.plano].filter(Boolean).join(' · ')}</p>
                  <span className={cn('badge text-xs mt-1 inline-block', { 'bg-emerald-100 text-emerald-700': d.status === 'ativo', 'bg-yellow-100 text-yellow-700': d.status === 'pausado', 'bg-red-100 text-red-700': d.status === 'encerrado' })}>{d.status}</span>
                </div>
                <button onClick={() => { const c = d; setDetalhe(null); abrirEditar(c) }} className="btn-secondary flex items-center gap-1.5 text-sm"><Pencil size={14} /> Editar</button>
                <button onClick={() => setDetalhe(null)} className="btn-ghost p-2"><X size={18} /></button>
              </div>

              <div className="flex flex-wrap gap-2">
                {wa && <Btn href={wa} icon={<MessageCircle size={14} />}>WhatsApp</Btn>}
                {d.email && <Btn href={'mailto:' + d.email} icon={<Mail size={14} />}>E-mail</Btn>}
                {ig && <Btn href={ig} icon={<Instagram size={14} />}>Instagram</Btn>}
                {d.drive_url && <Btn href={d.drive_url} icon={<Folder size={14} />}>Drive</Btn>}
                {d.briefing_url && <Btn href={d.briefing_url} icon={<FileText size={14} />}>Briefing</Btn>}
                {d.contrato_url && <Btn href={d.contrato_url} icon={<FileText size={14} />}>Contrato</Btn>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-creme/60 rounded-xl p-3"><p className="text-xs text-gray-400">Mensalidade</p><p className="font-semibold text-vinho">{formatCurrency(d.valor_mensal || 0)}</p><p className="text-xs text-gray-400">vence dia {d.dia_vencimento || 10}{d.forma_pagamento ? ' · ' + d.forma_pagamento : ''}</p></div>
                <div className="bg-creme/60 rounded-xl p-3"><p className="text-xs text-gray-400">Contrato</p>
                  <p className="font-semibold text-gray-800">{d.data_fim_contrato ? 'até ' + new Date(d.data_fim_contrato).toLocaleDateString('pt-BR') : 'sem data'}</p>
                  {dias !== null && <p className={cn('text-xs', dias <= 30 ? 'text-orange-600' : 'text-gray-400')}>{dias >= 0 ? dias + ' dia(s) restantes' : 'venceu'}</p>}
                  {!d.contrato_url && <p className="text-xs text-gray-400">contrato não anexado (edite o cliente pra enviar)</p>}
                </div>
              </div>

              {d.servicos_contratados && (
                <div><p className="label">Serviços contratados</p>
                  <div className="flex flex-wrap gap-1.5">{String(d.servicos_contratados).split(',').map((x: string) => <span key={x} className="badge bg-creme text-gray-600 text-xs">{x.trim()}</span>)}</div></div>
              )}

              <ModelosEmail cliente={d} pagamentos={pagsDetalhe} />

              <div>
                <p className="label">Pagamentos</p>
                {pagsDetalhe.length === 0 ? <p className="text-sm text-gray-400">Nenhum lançamento ainda.</p> : (
                  <div className="space-y-1.5">
                    {pagsDetalhe.map(p => (
                      <div key={p.id} className="flex items-center gap-2 text-sm bg-white border border-gray-100 rounded-xl px-3 py-2">
                        <span className="flex-1 truncate text-gray-700">{p.mes_referencia || new Date(p.vencimento).toLocaleDateString('pt-BR')}</span>
                        <span className="text-gray-800 font-medium">{formatCurrency(p.valor)}</span>
                        <span className={cn('badge text-xs', corStat[stat(p)])}>{stat(p)}</span>
                        {p.status !== 'pago' && <button onClick={() => marcarPagoDetalhe(p.id)} className="text-xs bg-emerald-50 text-emerald-700 px-2 py-1 rounded-lg hover:bg-emerald-100">Pago ✓</button>}
                      </div>
                    ))}
                  </div>
                )}
                <a href="/dashboard/financeiro" className="text-xs text-vinho underline mt-2 inline-block">Abrir Financeiro</a>
              </div>

              {(d.persona || d.tom_de_voz || d.objetivo || d.observacoes) && (
                <div className="space-y-2 text-sm text-gray-600">
                  {d.persona && <p><span className="font-medium text-gray-800">Persona:</span> {d.persona}</p>}
                  {d.tom_de_voz && <p><span className="font-medium text-gray-800">Tom de voz:</span> {d.tom_de_voz}</p>}
                  {d.objetivo && <p><span className="font-medium text-gray-800">Objetivo:</span> {d.objetivo}</p>}
                  {d.observacoes && <p><span className="font-medium text-gray-800">Obs.:</span> {d.observacoes}</p>}
                </div>
              )}

              <div className="flex gap-2 flex-wrap pt-1 border-t border-gray-100">
                <a href="/dashboard/kanban" className="btn-secondary text-sm flex items-center gap-1.5 mt-3"><ExternalLink size={13} /> Kanban</a>
                <a href="/dashboard/docs" className="btn-secondary text-sm flex items-center gap-1.5 mt-3"><ExternalLink size={13} /> Docs</a>
              </div>
            </div>
          )
        })()}
      </Modal>

      {/* Modal cliente */}
      <Modal open={modalAberto} onClose={() => { setModalAberto(false); setEditando(null) }}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-xl font-semibold text-vinho">{editando?.id ? 'Editar cliente' : 'Novo cliente'}</h2>
            <button onClick={() => { setModalAberto(false); setEditando(null) }} className="btn-ghost p-2"><X size={18} /></button>
          </div>

          <div className="space-y-5">
            <div>
              <label className="label">Cor do cliente</label>
              <div className="flex gap-2 flex-wrap">
                {CORES_CLIENTES.map(cor => (
                  <button key={cor} onClick={() => setForm(f => ({ ...f, cor }))}
                    className={cn('w-7 h-7 rounded-full border-2 transition-all', form.cor === cor ? 'border-gray-800 scale-110' : 'border-transparent')}
                    style={{ backgroundColor: cor }} />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Nome *</label><input className="input" value={form.nome || ''} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} /></div>
              <div><label className="label">Empresa</label><input className="input" value={(form as any).empresa || ''} onChange={e => setForm(f => ({ ...f, empresa: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">E-mail *</label><input className="input" type="email" value={form.email || ''} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
              <div><label className="label">Telefone</label><input className="input" value={form.telefone || ''} onChange={e => setForm(f => ({ ...f, telefone: e.target.value }))} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Instagram</label><input className="input" value={form.instagram || ''} onChange={e => setForm(f => ({ ...f, instagram: e.target.value }))} placeholder="@cliente" /></div>
              <div><label className="label">Segmento</label>
                <select className="input" value={form.segmento || ''} onChange={e => setForm(f => ({ ...f, segmento: e.target.value }))}>
                  <option value="">Selecione</option>
                  {SEGMENTOS.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div><label className="label">Plano</label>
                <select className="input" value={form.plano || 'Básico'} onChange={e => setForm(f => ({ ...f, plano: e.target.value }))}>
                  {PLANOS.map(p => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div><label className="label">Valor (R$)</label><input className="input" type="number" value={form.valor_mensal || 0} onChange={e => setForm(f => ({ ...f, valor_mensal: Number(e.target.value) }))} /></div>
              <div><label className="label">Dia vencimento</label><input className="input" type="number" min={1} max={31} value={form.dia_vencimento || 10} onChange={e => setForm(f => ({ ...f, dia_vencimento: Number(e.target.value) }))} /></div>
            </div>

            {/* Datas de contrato */}
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Início do contrato</label><input className="input" type="date" value={(form as any).data_inicio_contrato || ''} onChange={e => setForm(f => ({ ...f, data_inicio_contrato: e.target.value }))} /></div>
              <div><label className="label">Fim do contrato</label><input className="input" type="date" value={(form as any).data_fim_contrato || ''} onChange={e => setForm(f => ({ ...f, data_fim_contrato: e.target.value }))} /></div>
            </div>

            {/* Dados do contrato */}
            <div className="pt-2 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">📄 Dados do contrato</p>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Forma de pagamento</label>
                    <select className="input" value={(form as any).forma_pagamento || ''} onChange={e => setForm(f => ({ ...f, forma_pagamento: e.target.value }))}>
                      <option value="">Selecione</option>
                      <option value="pix">PIX</option>
                      <option value="boleto">Boleto</option>
                      <option value="cartao">Cartão</option>
                      <option value="transferencia">Transferência</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Dia de vencimento</label>
                    <input className="input" type="number" min={1} max={31} value={form.dia_vencimento || ''} onChange={e => setForm(f => ({ ...f, dia_vencimento: Number(e.target.value) }))} />
                  </div>
                </div>
                <div>
                  <label className="label">Serviços contratados</label>
                  <textarea className="input resize-none" rows={2}
                    value={(form as any).servicos_contratados || ''}
                    onChange={e => setForm(f => ({ ...f, servicos_contratados: e.target.value }))}
                    placeholder="Ex: Gestão de Instagram, Tráfego pago, Criação de conteúdo..." />
                  <p className="text-xs text-gray-400 mt-1">Separe por vírgula para aparecer em badges no portal</p>
                </div>
                <div>
                  <label className="label">Observações do contrato</label>
                  <textarea className="input resize-none" rows={2}
                    value={form.observacoes || ''}
                    onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))}
                    placeholder="Cláusulas importantes, notas especiais..." />
                </div>
              </div>
            </div>

            {/* Upload de contrato com extração IA — só disponível ao editar cliente existente */}
            {editando?.id && (
              <div>
                <label className="label flex items-center gap-2">
                  📄 Contrato
                  {(editando as any).contrato_nome && (
                    <span className="text-xs text-gray-400 font-normal">· {(editando as any).contrato_nome}</span>
                  )}
                </label>
                {(editando as any).contrato_nome ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2 text-sm text-emerald-700">
                      ✓ Contrato já enviado — faça novo upload para substituir
                    </div>
                    <ContratoUpload
                      clienteId={editando.id}
                      onExtraido={(dados) => setForm(f => ({ ...f, ...dados }))}
                    />
                  </div>
                ) : (
                  <ContratoUpload
                    clienteId={editando.id}
                    onExtraido={(dados) => setForm(f => ({ ...f, ...dados }))}
                  />
                )}
              </div>
            )}

            {/* Drive */}
            <div><label className="label">Link do Google Drive</label><input className="input" value={(form as any).drive_url || ''} onChange={e => setForm(f => ({ ...f, drive_url: e.target.value }))} placeholder="https://drive.google.com/..." /></div>

            <div><label className="label">Link do briefing</label>
              <input className="input" value={(form as any).briefing_url || ''} onChange={e => setForm(f => ({ ...f, briefing_url: e.target.value }))} placeholder="Link do Google Docs / Forms do briefing" /></div>

            <div>
              <label className="label">Tipo de cliente</label>
              <div className="flex gap-2 flex-wrap">
                {([['direto', 'Cliente direto'], ['terceirizado', 'Terceirizado (ex.: via Nibs)']] as const).map(([v, t]) => (
                  <button key={v} type="button" onClick={() => setForm(f => ({ ...f, tipo: v } as any))}
                    className={cn('px-4 py-2 rounded-xl text-sm font-medium transition-all',
                      ((form as any).tipo || 'direto') === v ? 'bg-vinho text-white' : 'bg-creme text-gray-600 hover:bg-rosa-pale')}>
                    {t}
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1">Terceirizado entra na sua lista do dia, mas não tem portal nem aprovação.</p>
            </div>

            <label className="flex items-start gap-3 text-sm cursor-pointer">
              <input type="checkbox" className="mt-1" checked={!!(form as any).publica_sem_aprovacao}
                onChange={e => setForm(f => ({ ...f, publica_sem_aprovacao: e.target.checked } as any))} />
              <span><b>Publica sem aprovação</b><br /><span className="text-gray-500">A cliente deu autonomia: os posts dela não aparecem como "esperando a cliente".</span></span>
            </label>

            <div>
              <label className="label">Status</label>
              <div className="flex gap-2">
                {(['ativo','pausado','encerrado'] as const).map(s => (
                  <button key={s} onClick={() => setForm(f => ({ ...f, status: s }))}
                    className={cn('px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all',
                      form.status === s ? 'bg-vinho text-white' : 'bg-creme text-gray-600 hover:bg-rosa-pale')}>
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div><label className="label">Persona</label><textarea className="input resize-none" rows={2} value={form.persona || ''} onChange={e => setForm(f => ({ ...f, persona: e.target.value }))} /></div>
            <div><label className="label">Tom de voz</label><input className="input" value={form.tom_de_voz || ''} onChange={e => setForm(f => ({ ...f, tom_de_voz: e.target.value }))} /></div>
            <div><label className="label">Objetivo</label><input className="input" value={form.objetivo || ''} onChange={e => setForm(f => ({ ...f, objetivo: e.target.value }))} /></div>
            <div><label className="label">Observações</label><textarea className="input resize-none" rows={2} value={form.observacoes || ''} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} /></div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => { setModalAberto(false); setEditando(null) }} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={() => salvar(form)} className="btn-primary flex-1 justify-center">
                {editando?.id ? 'Salvar alterações' : 'Cadastrar cliente'}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Modal enviar estratégia */}
      <Modal open={modalEstrategia} onClose={() => setModalEstrategia(false)}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-vinho">Enviar estratégia</h2>
              {clienteEstrategia && <p className="text-sm text-gray-500">para {clienteEstrategia.nome}</p>}
            </div>
            <button onClick={() => setModalEstrategia(false)} className="btn-ghost p-2"><X size={18} /></button>
          </div>

          <div className="space-y-4">
            <div><label className="label">Título *</label><input className="input" value={formDoc.titulo} onChange={e => setFormDoc(f => ({ ...f, titulo: e.target.value }))} placeholder="Ex: Estratégia de conteúdo — Maio 2026" /></div>
            <div><label className="label">Descrição</label><input className="input" value={formDoc.descricao} onChange={e => setFormDoc(f => ({ ...f, descricao: e.target.value }))} placeholder="Breve descrição do documento" /></div>
            <div>
              <label className="label">Conteúdo</label>
              <textarea className="input resize-none" rows={6} value={formDoc.conteudo}
                onChange={e => setFormDoc(f => ({ ...f, conteudo: e.target.value }))}
                placeholder="Cole aqui o conteúdo da estratégia..." />
            </div>
            <div><label className="label">Link do arquivo (opcional)</label><input className="input" value={formDoc.link_arquivo} onChange={e => setFormDoc(f => ({ ...f, link_arquivo: e.target.value }))} placeholder="Link do Drive, Canva, etc..." /></div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => setModalEstrategia(false)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={enviarEstrategia} disabled={enviandoDoc}
                className="btn-primary flex-1 justify-center flex items-center gap-2">
                <Send size={14} /> {enviandoDoc ? 'Enviando...' : 'Enviar para aprovação'}
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}

'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { cn, formatDate } from '@/lib/utils'
import { ehLink, enviarArquivo, nomeDoArquivo } from '@/lib/arquivos'
import { PEDIU_AJUSTE, SITUACOES, SituacaoDoc, TIPOS_DOC, TIPOS_FINANCEIROS, situacaoDoc, tipoDoc } from '@/lib/docs'
import Modal from '@/components/ui/Modal'
import Conversa, { quemSou } from '@/components/Conversa'
import AssinarAgencia from '@/components/docs/AssinarAgencia'
import VerArquivo from '@/components/docs/VerArquivo'
import { Plus, Search, FileText, Upload, Send, CheckCircle, MessageCircle, Paperclip, Pencil, X } from 'lucide-react'

const ABAS: SituacaoDoc[] = ['ajuste', 'assinar', 'esperando', 'aprovado', 'ver', 'rascunho', 'arquivado']
type Destino = 'aprovar' | 'assinar' | 'ver' | 'agencia' | 'manter'
const VAZIO = { cliente_id: '', titulo: '', tipo: 'estrategia', conteudo: '', drive_url: '', link_arquivo: '', link_assinatura: '', recado: '' }

// Mandar de novo pra assinar zera as assinaturas da versão anterior.
const SEM_ASSINATURA = { assinado_cliente_em: null, assinado_cliente_url: null, assinado_agencia_em: null, arquivo_assinado: null }

export default function DocsPage() {
  return <Suspense><Documentos /></Suspense>
}

function Documentos() {
  const q = useSearchParams()
  const supabase = createClient()
  const [docs, setDocs] = useState<any[]>([])
  const [clientes, setClientes] = useState<any[]>([])
  const [motivos, setMotivos] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [busca, setBusca] = useState('')
  const [aba, setAba] = useState<'todos' | SituacaoDoc>('todos')
  const [filtroCliente, setFiltroCliente] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [abertoId, setAbertoId] = useState<string | null>(null)
  const [versao, setVersao] = useState(0)

  // Formulário (novo ou editar)
  const [editando, setEditando] = useState<any>(null) // null = fechado, {} = novo
  const [form, setForm] = useState(VAZIO)
  const [destino, setDestino] = useState<Destino>('aprovar')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erroForm, setErroForm] = useState('')

  async function carregar() {
    const [{ data: d, error }, { data: c }] = await Promise.all([
      supabase.from('docs').select('*, clientes(nome, cor, telefone, status, drive_url)').order('updated_at', { ascending: false }),
      supabase.from('clientes').select('id, nome, cor').eq('status', 'ativo').order('nome'),
    ])
    if (error) setErro('Não consegui carregar os documentos. Atualize a página.')
    const lista = d || []
    setDocs(lista)
    setClientes(c || [])
    setLoading(false)

    // O que a cliente pediu, direto no cartão
    const ids = lista.filter(x => x.status_aprovacao === 'reprovado').map(x => x.id)
    if (!ids.length) return setMotivos({})
    const { data: falas } = await supabase.from('aprovacao_comentarios').select('doc_id, conteudo')
      .in('doc_id', ids).eq('autor_role', 'cliente').not('conteudo', 'is', null).order('created_at')
    const m: Record<string, string> = {}
    ;(falas || []).forEach((f: any) => { if (!f.conteudo.startsWith('❌')) m[f.doc_id] = f.conteudo.replace(PEDIU_AJUSTE, '') })
    setMotivos(m)
  }

  useEffect(() => { carregar() }, [])
  // Links de outras telas: ?doc= abre um documento, ?novo= abre o formulário, ?situacao= escolhe a aba
  useEffect(() => {
    if (q.get('doc')) setAbertoId(q.get('doc'))
    if (q.get('novo')) abrirNovo(q.get('novo')!)
    if (q.get('situacao') && ABAS.includes(q.get('situacao') as SituacaoDoc)) setAba(q.get('situacao') as SituacaoDoc)
  }, [q])
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 5000); return () => clearTimeout(t) }, [aviso])

  function abrirNovo(tipo = 'estrategia') {
    const t = TIPOS_DOC[tipo] ? tipo : 'outro'
    setForm({ ...VAZIO, tipo: t, cliente_id: filtroCliente })
    setDestino(TIPOS_FINANCEIROS.includes(t) ? 'ver' : t === 'contrato' ? 'assinar' : 'aprovar')
    setArquivo(null); setErroForm(''); setEditando({})
  }
  function abrirEditar(doc: any) {
    setForm({ cliente_id: doc.cliente_id || '', titulo: doc.titulo || '', tipo: doc.tipo || 'outro', conteudo: doc.conteudo || '', drive_url: doc.drive_url || '', link_arquivo: doc.link_arquivo || '', link_assinatura: doc.link_assinatura || '', recado: '' })
    const s = situacaoDoc(doc)
    setDestino(s === 'assinar' ? 'manter' : s === 'ajuste' || s === 'esperando' ? (doc.pede_assinatura ? 'assinar' : 'aprovar') : s === 'ver' ? 'ver' : s === 'rascunho' ? 'agencia' : 'manter')
    setArquivo(null); setErroForm(''); setAbertoId(null); setEditando(doc)
  }
  const fecharForm = () => {
    const mexeu = arquivo || (editando?.id ? form.titulo !== editando.titulo || form.conteudo !== (editando.conteudo || '') : form.titulo || form.conteudo)
    if (mexeu && !confirm('Fechar sem salvar?')) return
    setEditando(null)
  }

  async function salvar() {
    const titulo = form.titulo.trim() || (arquivo ? arquivo.name.replace(/\.[^.]+$/, '') : '')
    if (!titulo) return setErroForm('Dê um título pro documento.')
    if (!form.cliente_id && ['aprovar', 'assinar', 'ver'].includes(destino)) return setErroForm('Escolha a cliente que vai receber.')
    if (form.drive_url.trim() && !ehLink(form.drive_url)) return setErroForm('O link precisa começar com https://')
    if (destino === 'aprovar' && !arquivo && !form.link_arquivo && !form.drive_url.trim() && !form.conteudo.trim()) return setErroForm('Coloque um arquivo, um link ou um texto pra cliente ler antes de aprovar.')
    if (destino === 'assinar' && !arquivo && !form.link_arquivo && !form.drive_url.trim() && !form.link_assinatura.trim()) return setErroForm('Coloque o contrato (arquivo ou link) pra cliente ler e assinar.')
    if (form.link_assinatura.trim() && !ehLink(form.link_assinatura)) return setErroForm('O link de assinatura precisa começar com https://')
    setSalvando(true); setErroForm('')
    try {
      const link_arquivo = arquivo ? await enviarArquivo(arquivo, 'docs') : form.link_arquivo || null
      const dados: any = {
        titulo, tipo: form.tipo, cliente_id: form.cliente_id || null, conteudo: form.conteudo.trim(),
        link_arquivo, drive_url: form.drive_url.trim() || null, updated_at: new Date().toISOString(),
        ...(destino === 'assinar'
          ? { status_aprovacao: 'aguardando', visivel_cliente: true, data_aprovacao: null, pede_assinatura: true, link_assinatura: form.link_assinatura.trim() || null, ...SEM_ASSINATURA }
          : destino !== 'manter' && editando?.pede_assinatura ? { pede_assinatura: false, ...SEM_ASSINATURA } : {}),
        ...(destino === 'aprovar' ? { status_aprovacao: 'aguardando', visivel_cliente: true, data_aprovacao: null }
          : destino === 'ver' ? { status_aprovacao: 'rascunho', visivel_cliente: true, data_aprovacao: null }
          : destino === 'agencia' ? { status_aprovacao: 'rascunho', visivel_cliente: false, data_aprovacao: null } : {}),
      }
      const { data, error } = editando?.id
        ? await supabase.from('docs').update(dados).eq('id', editando.id).select('id').single()
        : await supabase.from('docs').insert(dados).select('id').single()
      if (error) throw new Error('Não salvou: ' + error.message)
      const mandou = destino === 'aprovar' || destino === 'assinar'
      const reenvio = editando?.status_aprovacao === 'reprovado' && mandou
      const recado = form.recado.trim()
      if (reenvio || recado) await comentar(data.id, [reenvio && '🔁 Nova versão pra você ver.', recado].filter(Boolean).join('\n'))
      setEditando(null)
      setAviso(destino === 'assinar' ? 'Pronto! Já está no portal pra cliente assinar. Quando ela assinar, você é avisada.' : destino === 'aprovar' ? 'Pronto! Já está nas aprovações da cliente.' : destino === 'ver' ? 'Pronto! A cliente já vê esse documento.' : 'Documento salvo.')
      await carregar()
      if (mandou) setAbertoId(data.id)
    } catch (e: any) { setErroForm(e.message) }
    setSalvando(false)
  }

  async function comentar(id: string, conteudo: string) {
    const { error } = await supabase.from('aprovacao_comentarios').insert({ doc_id: id, ...(await quemSou()), autor_role: 'admin', conteudo })
    if (error) setErro('O documento foi salvo, mas o recado não. Escreva na conversa do documento.')
  }

  async function mudar(doc: any, dados: any, ok: string, comentario?: string) {
    setErro('')
    const { error } = await supabase.from('docs').update({ ...dados, updated_at: new Date().toISOString() }).eq('id', doc.id)
    if (error) return setErro('Não consegui salvar: ' + error.message)
    if (comentario) await comentar(doc.id, comentario)
    setAviso(ok); setVersao(v => v + 1)
    carregar()
  }
  const enviarParaAprovar = (d: any) => {
    if (d.tipo === 'contrato') { abrirEditar(d); return setDestino('assinar') } // contrato: escolhe entre assinar e só aprovar
    if (!d.link_arquivo && !d.drive_url && !d.conteudo) { abrirEditar(d); setDestino('aprovar'); return setErroForm('Falta o arquivo, link ou texto pra cliente ler.') }
    mudar(d, { status_aprovacao: 'aguardando', visivel_cliente: true, data_aprovacao: null }, 'Enviado pra aprovação.')
  }
  async function finalizar(d: any, arq: File | null) {
    const agora = new Date().toISOString()
    const arquivo_assinado = arq ? await enviarArquivo(arq, 'contratos') : d.assinado_cliente_url || null
    const { error } = await supabase.from('docs').update({ assinado_agencia_em: agora, arquivo_assinado, status_aprovacao: 'aprovado', data_aprovacao: agora, updated_at: agora }).eq('id', d.id)
    if (error) throw new Error('Não consegui salvar: ' + error.message)
    await comentar(d.id, '✍️ Contrato assinado pelas duas partes. A versão final já está aqui pra você baixar.')
    setAviso('Contrato concluído! A cliente já vê a versão final no portal.'); setVersao(v => v + 1); carregar()
  }
  const aprovarPorFora = (d: any) => {
    if (confirm('Marcar como aprovado? Use quando a cliente aprovou por fora (WhatsApp, reunião).'))
      mudar(d, { status_aprovacao: 'aprovado', data_aprovacao: new Date().toISOString() }, 'Marcado como aprovado.', '✅ Aprovado por fora do portal, registrado pela agência.')
  }
  async function excluir(d: any) {
    if (!confirm(`Excluir “${d.titulo}” de vez? Não dá pra desfazer. Se quiser só tirar da frente, use Arquivar.`)) return
    const { error } = await supabase.from('docs').delete().eq('id', d.id)
    if (error) return setErro('Não consegui excluir: ' + error.message)
    setAbertoId(null); setAviso('Documento excluído.'); carregar()
  }

  function linkWhats(d: any) {
    let tel = String(d.clientes?.telefone || '').replace(/\D/g, '')
    if (tel.length === 10 || tel.length === 11) tel = '55' + tel
    const base = process.env.NEXT_PUBLIC_APP_URL || window.location.origin
    const texto = `Oi! Tudo bem? Deixei “${d.titulo}” no seu portal, só esperando ${d.pede_assinatura ? 'a sua assinatura' : 'o seu ok'} 💛\nDá uma olhadinha aqui: ${base}/cliente/aprovacoes?item=${d.id}\nSe quiser mudar algo, é só escrever por lá mesmo.`
    return `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
  }

  const base = docs.filter(d =>
    (!busca || d.titulo?.toLowerCase().includes(busca.toLowerCase())) &&
    (!filtroCliente || d.cliente_id === filtroCliente) && (!filtroTipo || d.tipo === filtroTipo))
  const conta = (s: SituacaoDoc) => base.filter(d => situacaoDoc(d) === s).length
  const ordem = (d: any) => ABAS.indexOf(situacaoDoc(d))
  const lista = aba === 'todos'
    ? base.filter(d => situacaoDoc(d) !== 'arquivado').sort((a, b) => Math.min(ordem(a), 2) - Math.min(ordem(b), 2))
    : base.filter(d => situacaoDoc(d) === aba)
  const aberto = docs.find(d => d.id === abertoId)
  const tipos = Array.from(new Set([...Object.keys(TIPOS_DOC), ...docs.map(d => d.tipo).filter(Boolean)]))

  function acaoPrincipal(d: any) {
    const s = situacaoDoc(d)
    const b = 'btn-primary text-sm py-2 px-4 flex items-center justify-center gap-2 no-underline'
    if (s === 'ajuste') return <button onClick={() => abrirEditar(d)} className={b}><Pencil size={14} /> Ajustar e reenviar</button>
    if (s === 'esperando') return <a href={linkWhats(d)} target="_blank" rel="noopener noreferrer" className={b}><MessageCircle size={14} /> Lembrar no WhatsApp</a>
    if (s === 'rascunho' && d.cliente_id) return <button onClick={() => enviarParaAprovar(d)} className={b}><Send size={14} /> Enviar pra aprovar</button>
    return null
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Documentos</h1>
          <p className="text-gray-600 text-sm mt-1">Envie, acompanhe o que a cliente respondeu e guarde o que foi aprovado.</p>
        </div>
        <button onClick={() => abrirNovo()} className="btn-primary flex items-center gap-2 flex-shrink-0"><Plus size={16} /> Novo</button>
      </div>

      {aviso && <p className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm" role="status">{aviso}</p>}
      {erro && <p className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm" role="alert">{erro}</p>}

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {(['todos', ...ABAS] as const).map(k => {
          const n = k === 'todos' ? 0 : conta(k)
          if (k === 'arquivado' && !n && aba !== k) return null
          return (
            <button key={k} onClick={() => setAba(k)} aria-pressed={aba === k}
              className={cn('px-4 py-2 rounded-full text-sm whitespace-nowrap border transition-all flex-shrink-0', aba === k ? 'bg-vinho text-white border-vinho' : 'bg-white text-gray-700 border-gray-200')}>
              {k === 'todos' ? 'Todos' : SITUACOES[k].aba}
              {n > 0 && <span className={cn('ml-2 text-xs font-semibold rounded-full px-1.5 py-0.5', aba === k ? 'bg-white/20' : k === 'ajuste' ? 'bg-red-100 text-red-700' : 'bg-creme')}>{n}</span>}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-[1fr_auto_auto] gap-3">
        <div className="relative col-span-2 sm:col-span-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input pl-9" placeholder="Buscar pelo título" value={busca} onChange={e => setBusca(e.target.value)} />
        </div>
        <select className="input sm:w-auto" aria-label="Cliente" value={filtroCliente} onChange={e => setFiltroCliente(e.target.value)}>
          <option value="">Todas as clientes</option>
          {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <select className="input sm:w-auto" aria-label="Tipo" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}>
          <option value="">Todos os tipos</option>
          {tipos.map(t => <option key={t} value={t}>{tipoDoc(t).label}</option>)}
        </select>
      </div>

      {loading ? <div className="grid md:grid-cols-2 gap-4">{[1, 2, 3, 4].map(i => <div key={i} className="card animate-pulse bg-creme h-32" />)}</div>
        : lista.length === 0 ? (
          <div className="card text-center py-14">
            <FileText size={36} className="mx-auto mb-3 text-gray-300" />
            <p className="text-gray-600">{docs.length === 0 ? 'Nenhum documento ainda.' : aba === 'ajuste' ? 'Nenhum pedido de ajuste. 🎉' : 'Nada por aqui com esse filtro.'}</p>
            {docs.length === 0 && <button onClick={() => abrirNovo()} className="btn-primary mt-4">Enviar o primeiro</button>}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {lista.map(d => {
              const s = situacaoDoc(d)
              return (
                <div key={d.id} className="card flex flex-col gap-3">
                  <button onClick={() => setAbertoId(d.id)} className="text-left w-full">
                    <span className={cn('badge text-xs', SITUACOES[s].cor)}>{SITUACOES[s].label}</span>
                    <span className="block font-semibold text-gray-800 mt-2 break-words">{d.titulo}</span>
                    <span className="flex items-center gap-1.5 text-[13px] text-gray-600 mt-1">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: d.clientes?.cor || '#9CA3AF' }} />
                      {d.clientes?.nome || 'Interno'} · {tipoDoc(d.tipo).label} · {formatDate(d.updated_at, 'dd/MM')}
                    </span>
                    {s === 'ajuste' && motivos[d.id] && <span className="block mt-3 bg-red-50 text-red-800 rounded-xl px-3 py-2 text-sm line-clamp-3">“{motivos[d.id]}”</span>}
                  </button>
                  <div className="flex gap-2 mt-auto">
                    {acaoPrincipal(d)}
                    <button onClick={() => setAbertoId(d.id)} className="btn-secondary text-sm py-2 px-4">Abrir</button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

      {aberto && (
        <Modal largo titulo={aberto.titulo} onClose={() => setAbertoId(null)}
          topo={<>
            <span className={cn('badge text-xs', SITUACOES[situacaoDoc(aberto)].cor)}>{SITUACOES[situacaoDoc(aberto)].label}</span>
            <span className={cn('badge text-xs', tipoDoc(aberto.tipo).cor)}>{tipoDoc(aberto.tipo).label}</span>
            <span className="text-[13px] text-gray-600">{aberto.clientes?.nome || 'Interno'}</span>
          </>}
          rodape={<div className="flex gap-2 flex-wrap">{acaoPrincipal(aberto)}<button onClick={() => abrirEditar(aberto)} className="btn-secondary text-sm py-2 px-4">Editar</button></div>}>
          {aberto.status_aprovacao === 'reprovado' && motivos[aberto.id] && <p className="bg-red-50 text-red-800 rounded-xl p-4 text-sm"><strong className="block mb-1">O que a cliente pediu</strong>{motivos[aberto.id]}</p>}
          {aberto.pede_assinatura && ['esperando', 'assinar', 'aprovado'].includes(situacaoDoc(aberto)) && <AssinarAgencia key={aberto.id} doc={aberto} onFinalizar={a => finalizar(aberto, a)} />}
          <VerArquivo doc={aberto} />
          {aberto.cliente_id && aberto.visivel_cliente && <Conversa itemId={aberto.id} papel="admin" versao={versao} />}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm pt-3 border-t border-gray-100">
            {!aberto.pede_assinatura && ['esperando', 'ajuste'].includes(situacaoDoc(aberto)) && <button onClick={() => aprovarPorFora(aberto)} className="text-emerald-800 underline">Cliente aprovou por fora</button>}
            {situacaoDoc(aberto) === 'esperando' && <button onClick={() => mudar(aberto, { status_aprovacao: 'rascunho', visivel_cliente: false }, 'Recolhido. A cliente não vê mais.')} className="text-gray-700 underline">Recolher</button>}
            {situacaoDoc(aberto) === 'ver' && <button onClick={() => enviarParaAprovar(aberto)} className="text-gray-700 underline">Pedir aprovação</button>}
            {aberto.status_aprovacao === 'arquivado'
              ? <button onClick={() => mudar(aberto, aberto.data_aprovacao ? { status_aprovacao: 'aprovado', visivel_cliente: true } : { status_aprovacao: 'rascunho' }, 'Desarquivado.')} className="text-gray-700 underline">Desarquivar</button>
              : <button onClick={() => { mudar(aberto, { status_aprovacao: 'arquivado', visivel_cliente: false, ...(aberto.status_aprovacao === 'aprovado' ? {} : { data_aprovacao: null }) }, 'Arquivado. A cliente não vê mais.'); setAbertoId(null) }} className="text-gray-700 underline">Arquivar</button>}
            <button onClick={() => excluir(aberto)} className="text-red-700 underline">Excluir</button>
          </div>
        </Modal>
      )}

      {editando && (
        <Modal titulo={editando.id ? 'Editar documento' : 'Novo documento'} onClose={fecharForm}
          rodape={<>
            {erroForm && <p className="text-sm text-red-600 mb-3" role="alert">{erroForm}</p>}
            <button onClick={salvar} disabled={salvando} className="btn-primary w-full flex items-center justify-center gap-2 py-3">
              {destino === 'aprovar' || destino === 'assinar' ? <Send size={16} /> : <CheckCircle size={16} />}
              {salvando ? (arquivo ? 'Enviando arquivo...' : 'Salvando...')
                : destino === 'assinar' ? 'Enviar pra assinatura'
                : destino === 'aprovar' ? (editando.status_aprovacao === 'reprovado' ? 'Salvar e reenviar' : editando.status_aprovacao === 'aguardando' ? 'Salvar mudanças' : 'Enviar pra aprovação')
                : destino === 'ver' ? 'Salvar e mostrar pra cliente' : 'Salvar'}
            </button>
          </>}>
          {editando.status_aprovacao === 'reprovado' && motivos[editando.id] && <p className="bg-red-50 text-red-800 rounded-xl p-4 text-sm"><strong className="block mb-1">O que a cliente pediu</strong>{motivos[editando.id]}</p>}
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label" htmlFor="d-cli">Cliente</label>
              <select id="d-cli" className="input" value={form.cliente_id} onChange={e => { const v = e.target.value; setForm(f => ({ ...f, cliente_id: v })); if (!v) setDestino('agencia') }}>
                <option value="">Nenhuma (uso interno)</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                {editando.cliente_id && !clientes.some(c => c.id === editando.cliente_id) && <option value={editando.cliente_id}>{editando.clientes?.nome}</option>}
              </select></div>
            <div><label className="label" htmlFor="d-tipo">Tipo</label>
              <select id="d-tipo" className="input" value={form.tipo} onChange={e => { const v = e.target.value; setForm(f => ({ ...f, tipo: v })); if (!editando.id && ['aprovar', 'assinar'].includes(destino)) setDestino(TIPOS_FINANCEIROS.includes(v) ? 'ver' : v === 'contrato' ? 'assinar' : 'aprovar') }}>
                {tipos.map(t => <option key={t} value={t}>{tipoDoc(t).label}</option>)}
              </select></div>
          </div>
          <div><label className="label" htmlFor="d-tit">Título</label>
            <input id="d-tit" className="input" value={form.titulo} onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} placeholder="Ex.: Planejamento de janeiro" /></div>
          <div>
            <span className="label">Arquivo</span>
            {arquivo || form.link_arquivo ? (
              <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-sm text-emerald-800">
                <Paperclip size={14} /><span className="flex-1 truncate">{arquivo ? arquivo.name : nomeDoArquivo(form.link_arquivo)}</span>
                <button onClick={() => { setArquivo(null); setForm(f => ({ ...f, link_arquivo: '' })) }} className="underline text-xs flex items-center gap-1"><X size={12} /> Trocar</button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl p-4 cursor-pointer hover:border-vinho text-sm text-gray-600">
                <Upload size={18} /> Escolher arquivo
                <input type="file" className="hidden" onChange={e => { const a = e.target.files?.[0]; if (a) { setArquivo(a); setErroForm('') } }} />
              </label>
            )}
          </div>
          <div><label className="label" htmlFor="d-link">Ou link (Drive, Canva...)</label>
            <input id="d-link" className="input" value={form.drive_url} onChange={e => setForm(f => ({ ...f, drive_url: e.target.value }))} placeholder="https://" /></div>
          <div><label className="label" htmlFor="d-txt">Texto pra ler junto (opcional)</label>
            <textarea id="d-txt" className="input resize-y" rows={3} value={form.conteudo} onChange={e => setForm(f => ({ ...f, conteudo: e.target.value }))} /></div>
          <fieldset className="space-y-2">
            <legend className="label">O que acontece quando salvar?</legend>
            {([
              ...(['aprovado', 'reprovado', 'arquivado'].includes(editando.status_aprovacao) || editando.assinado_cliente_em ? [['manter', editando.status_aprovacao === 'aguardando' ? 'Continua esperando a sua assinatura' : editando.status_aprovacao === 'aprovado' ? 'Continua aprovado' : editando.status_aprovacao === 'reprovado' ? 'Ainda estou ajustando' : 'Continua arquivado', 'Salva sem mudar a situação.']] : []),
              ['aprovar', 'Cliente precisa aprovar', 'Aparece nas aprovações dela, com botão de aprovar ou pedir ajuste.'],
              ...(form.tipo === 'contrato' ? [['assinar', 'Cliente precisa assinar', 'Ela assina, você é avisada, assina também e a versão final fica no portal dela.' + (editando.assinado_cliente_em ? ' Atenção: recomeça as assinaturas do zero.' : '')]] : []),
              ['ver', 'Cliente só vê', 'Fica nos documentos dela, sem pedir resposta. Bom pra nota e relatório.'],
              ['agencia', 'Só a agência vê', 'Rascunho ou uso interno.'],
            ] as [Destino, string, string][]).map(([k, t, sub]) => {
              return (
                <label key={k} className={cn('flex gap-3 items-start p-3 rounded-xl border cursor-pointer', destino === k ? 'border-vinho bg-creme' : 'border-gray-200')}>
                  <input type="radio" name="destino" className="mt-1 accent-current text-vinho" checked={destino === k} onChange={() => setDestino(k)} />
                  <span><span className="block text-sm font-medium text-gray-800">{t}</span><span className="block text-[13px] text-gray-600">{sub}</span></span>
                </label>
              )
            })}
            {!form.cliente_id && destino !== 'agencia' && destino !== 'manter' && <p className="text-[13px] text-gray-600">Escolha a cliente lá em cima pra poder enviar.</p>}
          </fieldset>
          {destino === 'assinar' && <div><label className="label" htmlFor="d-ass">Link de assinatura (opcional)</label>
            <input id="d-ass" className="input" value={form.link_assinatura} onChange={e => setForm(f => ({ ...f, link_assinatura: e.target.value }))} placeholder="Link do Autentique, por exemplo" />
            <p className="text-[13px] text-gray-600 mt-1">Sem link, a cliente baixa o contrato, assina no gov.br e envia de volta pelo portal.</p></div>}
          {(destino === 'aprovar' || destino === 'assinar') && <div><label className="label" htmlFor="d-rec">Recado pra cliente (opcional)</label>
            <textarea id="d-rec" className="input resize-none" rows={2} value={form.recado} onChange={e => setForm(f => ({ ...f, recado: e.target.value }))} placeholder="Ex.: dá uma atenção especial na página 3" /></div>}
        </Modal>
      )}
    </div>
  )
}

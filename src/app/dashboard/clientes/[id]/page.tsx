'use client'
// Página de cada cliente: posts, pendências, agenda, pagamentos, documentos e cadastro num lugar só.
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ExternalLink, FileText, Folder, Instagram, Mail, MessageCircle, Pencil } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { situacaoDoc } from '@/lib/docs'
import { situacaoPag } from '@/lib/pagamentos'
import { cn, formatCurrency, formatDate, getInitials, ETIQUETA_LABELS, STATUS_POST_LABELS } from '@/lib/utils'
import { escolherClienteDoPortal } from '@/lib/portal'
import { temaDoCliente } from '@/lib/temas'
import CalendarioConteudo, { PRECISA_CLIENTE } from '@/components/portal/CalendarioConteudo'
import FeedPreview from '@/components/FeedPreview'
import ModelosEmail from '@/components/ModelosEmail'
import PostModal from '@/components/PostModal'

const PUBLICADOS = ['publicado', 'postado', 'concluido']
const FINALIZADOS = [...PUBLICADOS, 'aprovado', 'agendado'] // mesma regra de "atrasado" da home
const TZ = 'America/Bahia'

export default function PaginaDaCliente() {
  const { id } = useParams<{ id: string }>()
  const supabase = createClient()
  const [c, setC] = useState<any>(null)
  const [d, setD] = useState<Record<string, any[]>>({})
  const [usuario, setUsuario] = useState({ id: '', nome: '' })
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [post, setPost] = useState<any>(null)

  const carregar = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: p } = await supabase.from('profiles').select('nome').eq('id', user.id).single()
      setUsuario({ id: user.id, nome: p?.nome || 'Brenda' })
    }
    const [cli, posts, pagamentos, eventos, docs, tarefas, duvidas, mensagens] = await Promise.all([
      supabase.from('clientes').select('*').eq('id', id).maybeSingle(),
      supabase.from('posts').select('*').eq('cliente_id', id).order('data_publicacao', { ascending: false }),
      supabase.from('pagamentos').select('*').eq('cliente_id', id).order('vencimento', { ascending: false }).limit(12),
      supabase.from('eventos').select('*').eq('cliente_id', id).neq('status', 'cancelado').gte('data_inicio', new Date().toISOString()).order('data_inicio').limit(8),
      supabase.from('docs').select('id, titulo, tipo, status_aprovacao, updated_at, link_arquivo, drive_url').eq('cliente_id', id).order('updated_at', { ascending: false }),
      supabase.from('tarefas').select('*').eq('cliente_id', id).neq('status', 'concluida').order('prazo'),
      supabase.from('duvidas_clientes').select('*').eq('cliente_id', id).eq('respondida', false).order('created_at', { ascending: false }),
      supabase.from('mensagens').select('*').eq('cliente_id', id).order('created_at', { ascending: false }).limit(4),
    ])
    const falhou = [cli, posts, pagamentos, eventos, docs, tarefas, duvidas, mensagens].some(r => r.error)
    setErro(falhou ? 'Algumas informações não carregaram. Atualize a página.' : '')
    setC(cli.data)
    setD({
      posts: posts.data || [], pagamentos: pagamentos.data || [], eventos: eventos.data || [], docs: docs.data || [],
      tarefas: tarefas.data || [], duvidas: duvidas.data || [], mensagens: mensagens.data || [],
    })
    setLoading(false)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { carregar() }, [carregar])

  if (loading) return <div className="card h-64 animate-pulse bg-creme" />
  if (!c) return (
    <div className="card text-center py-16">
      <p className="font-medium">Não encontrei essa cliente.</p>
      <Link href="/dashboard/clientes" className="text-vinho underline text-sm">Ver todas as clientes</Link>
    </div>
  )

  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: TZ })
  const nome = String(c.nome || '').trim()
  const tema = temaDoCliente(c)
  const dia = (p: any) => String(p.data_publicacao || '').slice(0, 10)
  const terceirizada = c.tipo === 'terceirizado'
  const autonomia = !!c.publica_sem_aprovacao

  const posts = d.posts
  const doMes = posts.filter(p => dia(p).slice(0, 7) === hoje.slice(0, 7))
  const publicadosMes = doMes.filter(p => PUBLICADOS.includes(p.status_interno))
  const atrasados = posts.filter(p => dia(p) && dia(p) < hoje && !FINALIZADOS.includes(p.status_interno)).sort((a, b) => dia(a).localeCompare(dia(b)))
  const ajustes = posts.filter(p => ['alteracao', 'reprovado'].includes(p.status_interno) && !atrasados.includes(p))
  const esperando = posts.filter(p => PRECISA_CLIENTE.includes(p.status_interno))
  const esperandoNoPrazo = esperando.filter(p => !atrasados.includes(p))
  const emProducao = posts.filter(p => !FINALIZADOS.includes(p.status_interno) && !PRECISA_CLIENTE.includes(p.status_interno))
  const pedidos = d.eventos.filter(e => e.status === 'pendente')
  const confirmados = d.eventos.filter(e => e.status !== 'pendente')
  const docsEsperando = d.docs.filter(x => situacaoDoc(x) === 'esperando')
  const docsAssinar = d.docs.filter(x => situacaoDoc(x) === 'assinar')
  const pagsAvisados = d.pagamentos.filter(p => situacaoPag(p, hoje) === 'avisou')
  const pagAtrasado = (p: any) => situacaoPag(p, hoje) === 'atrasado'
  const pagsAtrasados = d.pagamentos.filter(pagAtrasado)
  const diasContrato = c.data_fim_contrato ? Math.round((Date.parse(c.data_fim_contrato) - Date.parse(hoje)) / 86400000) : null

  const tel = String(c.telefone || '').replace(/\D/g, '')
  const quando = (e: any) => {
    const x = new Date(e.data_inicio)
    const di = x.toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit' })
    return e.dia_todo ? di : di + ' às ' + x.toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
  }

  async function marcarPago(pid: string) {
    const { error } = await supabase.from('pagamentos').update({ status: 'pago', data_pagamento: hoje }).eq('id', pid)
    if (error) setErro('Não consegui marcar como pago. Tente de novo.')
    else carregar()
  }

  function verPortal() {
    escolherClienteDoPortal(c.id)
    window.location.href = '/cliente'
  }

  const chip = 'badge !px-3 !py-1 flex-shrink-0'
  const vermelho = 'bg-[#F8D7D3] text-[#8A1F1F]', amarelo = 'bg-[#F6E7A8] text-[#5E4B00]', verde = 'bg-[#D7E9C5] text-[#2E5314]', neutro = 'bg-creme text-vinho-dark'
  const linha = 'w-full text-left flex items-center justify-between gap-4 py-3 border-t border-vinho/10 no-underline text-[#2B1218] hover:text-vinho'
  const vazio = (t: string) => <p className="text-sm text-gray-600 border-t border-vinho/10 pt-3">{t}</p>
  const conteudo = (titulo: string, detalhe: string, etiqueta: string, cor: string) => (
    <>
      <span className="min-w-0"><span className="block font-medium">{titulo}</span><span className="block text-[13px] text-gray-600">{detalhe}</span></span>
      <span className={cn(chip, cor)}>{etiqueta}</span>
    </>
  )
  const linhaPost = (p: any, etiqueta: string, cor: string) => (
    <button key={p.id} onClick={() => setPost(p)} className={linha}>
      {conteudo(p.titulo, [
        dia(p) ? formatDate(dia(p), 'dd/MM') : 'sem data', STATUS_POST_LABELS[p.status_interno] || p.status_interno,
        p.etiqueta_cliente && p.etiqueta_cliente !== 'aprovado' ? ETIQUETA_LABELS[p.etiqueta_cliente] : '',
      ].filter(Boolean).join(' · '), etiqueta, cor)}
    </button>
  )
  const atalho = (href: string | null | undefined, icone: React.ReactNode, texto: string) => href ? (
    <a key={texto} href={href} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-full bg-papel border border-vinho/15 text-sm text-vinho no-underline hover:bg-rosa-pale">{icone}{texto}</a>
  ) : null

  const nadaPegando = !docsAssinar.length && !pagsAvisados.length && !atrasados.length && !ajustes.length && !pedidos.length && !d.duvidas.length && !pagsAtrasados.length && !esperandoNoPrazo.length && !docsEsperando.length
  const numeros: [string, number | string, string][] = [
    ['publicados no mês', `${publicadosMes.length}/${doMes.length}`, 'bg-lima text-lima-texto'],
    ['em produção', emProducao.length, 'bg-rosa-pale text-vinho'],
    [autonomia ? 'pra finalizar' : 'esperando a cliente', esperando.length, 'bg-[#F6E7A8] text-[#5E4B00]'],
    ['atrasados', atrasados.length, atrasados.length ? 'bg-[#8A1F2F] text-white' : 'bg-creme text-vinho'],
  ]

  return (
    <div className="space-y-5">
      <Link href="/dashboard/clientes" className="text-sm text-vinho">← Todas as clientes</Link>

      <div className="rounded-[24px] px-5 py-7 lg:px-10 lg:py-10" style={{ background: tema.capa, color: tema.capaTexto }}>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 lg:w-20 lg:h-20 rounded-full flex items-center justify-center text-white text-2xl lg:text-3xl flex-shrink-0"
            style={{ background: tema.cores.vinho, fontFamily: tema.display }}>{getInitials(nome)}</div>
          <div className="min-w-0">
            <h1 className="leading-none m-0 !font-normal" style={{ fontFamily: tema.display, fontSize: 'clamp(38px, 6vw, 64px)' }}>{nome}</h1>
            <p className="mt-1.5 text-sm">{[c.segmento, c.plano && 'Plano ' + c.plano, terceirizada && 'Terceirizada', c.status !== 'ativo' && c.status].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {!terceirizada && <button onClick={verPortal} className="px-5 min-h-[42px] rounded-full bg-lima text-lima-texto text-sm font-bold">Ver portal dela</button>}
        <Link href={'/dashboard/clientes?editar=' + c.id} className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-full bg-vinho text-white text-sm font-medium no-underline hover:text-white"><Pencil size={14} /> Editar cadastro</Link>
        {atalho(tel && 'https://wa.me/' + (tel.length <= 11 ? '55' + tel : tel), <MessageCircle size={14} />, 'WhatsApp')}
        {atalho(c.instagram && 'https://instagram.com/' + String(c.instagram).replace('@', ''), <Instagram size={14} />, 'Instagram')}
        {atalho(c.email && 'mailto:' + c.email, <Mail size={14} />, 'E-mail')}
        {atalho(c.drive_url, <Folder size={14} />, 'Drive')}
        {atalho(c.briefing_url, <FileText size={14} />, 'Briefing')}
        {atalho(c.contrato_url, <FileText size={14} />, 'Contrato')}
      </div>

      {erro && <p role="alert" className="text-sm bg-red-50 text-red-800 rounded-xl px-4 py-3">{erro}</p>}

      <div className="grid grid-cols-4 gap-2 lg:gap-4">
        {numeros.map(([t, n, cor]) => (
          <div key={t} className={cn('rounded-2xl px-1 py-3 lg:py-5 text-center', cor)}>
            <div className="font-display text-3xl lg:text-5xl leading-none">{n}</div>
            <div className="text-[11px] lg:text-sm mt-1.5 leading-tight">{t}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-[1.6fr_1fr] gap-5 items-start">
        <div className="space-y-5 min-w-0">
          <section className="card lg:!p-7">
            <h2 className="section-title mb-3">O que está pegando</h2>
            {atrasados.map(p => linhaPost(p, 'Atrasado', vermelho))}
            {pagsAtrasados.map(p => <a key={p.id} href="#pagamentos" className={linha}>{conteudo('Pagamento ' + (p.mes_referencia || ''), `${formatCurrency(p.valor)} · venceu ${formatDate(p.vencimento, 'dd/MM')}`, 'Em atraso', vermelho)}</a>)}
            {ajustes.map(p => linhaPost(p, 'Ajustar', amarelo))}
            {pedidos.map(e => <Link key={e.id} href="/dashboard/minha-agenda" className={linha}>{conteudo(e.titulo, 'Pedido pra ' + quando(e), 'Responder', amarelo)}</Link>)}
            {d.duvidas.map(q => <Link key={q.id} href="/dashboard/duvidas" className={linha}>{conteudo(q.pergunta, 'Dúvida enviada pelo portal', 'Responder', amarelo)}</Link>)}
            {esperandoNoPrazo.map(p => linhaPost(p, autonomia ? 'Finalizar' : 'Com a cliente', neutro))}
            {docsAssinar.map(x => <Link key={x.id} href={'/dashboard/docs?doc=' + x.id} className={linha}>{conteudo(x.titulo, 'Cliente assinou', 'Falta você', amarelo)}</Link>)}
            {pagsAvisados.map(p => <a key={p.id} href="#pagamentos" className={linha}>{conteudo('Pagamento ' + (p.mes_referencia || ''), 'Cliente disse que pagou', 'Conferir', amarelo)}</a>)}
            {docsEsperando.map(x => <Link key={x.id} href={'/dashboard/docs?doc=' + x.id} className={linha}>{conteudo(x.titulo, x.pede_assinatura ? 'Esperando assinatura' : 'Documento esperando aprovação', 'Com a cliente', neutro)}</Link>)}
            {nadaPegando && <p className={cn('rounded-xl px-4 py-3 text-sm', verde)}>Tudo em dia por aqui. 🎉</p>}
          </section>

          <section className="card !p-4 lg:!p-7">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="section-title">Calendário de conteúdo</h2>
              <Link href="/dashboard/kanban" className="text-sm text-vinho">Abrir Kanban →</Link>
            </div>
            <CalendarioConteudo posts={posts} onSelect={setPost} visao="agencia" />
          </section>

          <section className="card lg:!p-7">
            <h2 className="section-title mb-3">Tarefas</h2>
            {d.tarefas.length === 0 && vazio('Nenhuma tarefa aberta.')}
            {d.tarefas.map(t => <Link key={t.id} href="/dashboard/tarefas" className={linha}>{conteudo(t.titulo, t.prazo ? 'até ' + formatDate(t.prazo, 'dd/MM') : 'sem prazo', t.prazo && t.prazo < hoje ? 'Atrasada' : 'Aberta', t.prazo && t.prazo < hoje ? vermelho : neutro)}</Link>)}
          </section>

          <section className="card lg:!p-7">
            <h2 className="section-title mb-3">Últimas mensagens</h2>
            {d.mensagens.length === 0 && vazio('Nenhuma mensagem pelo portal ainda.')}
            {d.mensagens.map(m => (
              <div key={m.id} className="py-3 border-t border-vinho/10">
                <p className="text-sm whitespace-pre-line line-clamp-3">{m.conteudo}</p>
                <p className="text-[13px] text-gray-600">{m.autor_role === 'cliente' ? m.autor_nome || nome : 'BR MKT'} · {new Date(m.created_at).toLocaleDateString('pt-BR', { timeZone: TZ })}</p>
              </div>
            ))}
          </section>
        </div>

        <div className="space-y-5 min-w-0">
          <section className="card" id="pagamentos">
            <h2 className="section-title">Contrato e pagamentos</h2>
            <div className="grid grid-cols-2 gap-3 my-4">
              <div className="bg-offwhite rounded-2xl p-3.5">
                <p className="text-[13px] text-gray-600">Mensalidade</p>
                <p className="font-display text-2xl text-vinho">{formatCurrency(c.valor_mensal || 0)}</p>
                <p className="text-xs text-gray-600">todo dia {c.dia_vencimento || 10}{c.forma_pagamento ? ' · ' + c.forma_pagamento : ''}</p>
              </div>
              <div className="bg-offwhite rounded-2xl p-3.5">
                <p className="text-[13px] text-gray-600">Contrato até</p>
                <p className="font-display text-2xl text-vinho">{c.data_fim_contrato ? formatDate(c.data_fim_contrato, 'dd/MM/yy') : '—'}</p>
                {diasContrato !== null && <p className={cn('text-xs', diasContrato <= 30 ? 'text-[#8A1F1F] font-semibold' : 'text-gray-600')}>{diasContrato >= 0 ? `faltam ${diasContrato} dia(s)` : 'venceu'}</p>}
              </div>
            </div>
            {d.pagamentos.length === 0 && vazio('Nenhum lançamento ainda.')}
            {d.pagamentos.slice(0, 6).map(p => (
              <div key={p.id} className="flex items-center gap-2 py-2.5 border-t border-vinho/10 text-sm">
                <span className="flex-1 min-w-0 truncate">{p.mes_referencia || formatDate(p.vencimento, 'MM/yyyy')}</span>
                <span className="font-medium">{formatCurrency(p.valor)}</span>
                {p.status === 'pago' || p.status === 'cancelado'
                  ? <span className={cn(chip, p.status === 'pago' ? verde : neutro)}>{p.status}</span>
                  : <button onClick={() => marcarPago(p.id)} className={cn(chip, 'min-h-[34px]', pagAtrasado(p) ? vermelho : amarelo)}>{pagAtrasado(p) ? 'Atrasado' : 'Pendente'} · marcar pago</button>}
              </div>
            ))}
            <Link href="/dashboard/financeiro" className="text-sm text-vinho inline-block mt-2">Abrir Financeiro →</Link>
          </section>

          <section className="card">
            <h2 className="section-title mb-3">Próximos eventos</h2>
            {confirmados.length === 0 && vazio('Nada marcado.')}
            {confirmados.map(e => <Link key={e.id} href="/dashboard/minha-agenda" className={linha}>{conteudo(e.titulo, quando(e), 'Confirmado', verde)}</Link>)}
          </section>

          <section className="card">
            <h2 className="section-title mb-3">Documentos</h2>
            {d.docs.length === 0 && vazio('Nenhum documento ainda.')}
            {d.docs.slice(0, 6).map(x => {
              const miolo = <><span className="min-w-0"><span className="block text-sm font-medium">{x.titulo}</span><span className="block text-[13px] text-gray-600 first-letter:uppercase">{x.tipo} · {formatDate(String(x.updated_at).slice(0, 10), 'dd/MM')}</span></span></>
              return <Link key={x.id} href={'/dashboard/docs?doc=' + x.id} className={linha}>{miolo}</Link>
            })}
            <Link href="/dashboard/docs" className="text-sm text-vinho inline-block mt-2">Todos os documentos →</Link>
          </section>

          {posts.length > 0 && (
            <section>
              <h2 className="section-title mb-3">Prévia do feed</h2>
              <FeedPreview nome={nome} usuario={c.instagram} cor={tema.cores.vinho} posts={posts.filter(p => p.tipo !== 'stories').slice(0, 12)} onSelect={setPost} />
            </section>
          )}

          {(c.persona || c.tom_de_voz || c.objetivo || c.observacoes || c.servicos_contratados) && (
            <section className="card space-y-2 text-sm">
              <h2 className="section-title mb-2">Sobre a cliente</h2>
              {[['Serviços', c.servicos_contratados], ['Persona', c.persona], ['Tom de voz', c.tom_de_voz], ['Objetivo', c.objetivo], ['Observações', c.observacoes]].filter(x => x[1]).map(([k, v]) => <p key={k} className="whitespace-pre-line"><b>{k}:</b> {v}</p>)}
            </section>
          )}

          <section className="card"><ModelosEmail cliente={c} pagamentos={d.pagamentos} /></section>
        </div>
      </div>

      {post && (
        <PostModal key={post.id} post={post} userId={usuario.id} userName={usuario.nome} role="admin"
          onClose={() => setPost(null)} onAtualizado={() => { carregar(); setPost(null) }} />
      )}
    </div>
  )
}

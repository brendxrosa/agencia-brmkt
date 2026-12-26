'use client'
import { clienteDoPortal, clienteEscolhido } from '@/lib/portal'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, formatDate, formatCurrency } from '@/lib/utils'
import { MessageCircle, PauseCircle, XCircle, Check } from 'lucide-react'
import Link from 'next/link'
import { situacaoPag } from '@/lib/pagamentos'
import { situacaoDoc } from '@/lib/docs'
import { temaDoCliente } from '@/lib/temas'
import PostModal from '@/components/PostModal'
import FeedPreview from '@/components/FeedPreview'
import CalendarioConteudo, { PRECISA_CLIENTE } from '@/components/portal/CalendarioConteudo'
import PedirHorario from '@/components/portal/PedirHorario'

export default function ClienteDashboardPage() {
  const supabase = createClient()
  const [clienteId, setClienteId] = useState<string | null>(null)
  const [cliente, setCliente] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [mensagens, setMensagens] = useState<any[]>([])
  const [eventos, setEventos] = useState<any[]>([])
  const [tarefas, setTarefas] = useState<any[]>([])
  const [briefings, setBriefings] = useState<any[]>([])
  const [respostas, setRespostas] = useState<any[]>([])
  const [docsPendentes, setDocsPendentes] = useState<any[]>([])
  const [pagamentos, setPagamentos] = useState<any[]>([])
  const [userId, setUserId] = useState('')
  const [postAberto, setPostAberto] = useState<any>(null)
  const [pedindo, setPedindo] = useState(false)
  const [verFeitos, setVerFeitos] = useState(false)

  useEffect(() => {
    // Agência só entra no portal pelo botão "Ver portal da cliente" (que escolhe a cliente)
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { window.location.href = '/auth/cliente-login'; return }
      supabase.from('profiles').select('role').eq('id', user.id).single().then(({ data }) => {
        if ((data?.role === 'admin' || data?.role === 'equipe') && !clienteEscolhido()) {
          window.location.href = '/dashboard'
        }
      })
    })
  }, [])
  const [loading, setLoading] = useState(true)
  const [userName, setUserName] = useState('')
  const [statusCliente, setStatusCliente] = useState<string>('ativo')

  const init = useCallback(async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) { setLoading(false); return }

        const { data: profile } = await supabase
          .from('profiles').select('cliente_id, nome, role').eq('id', user.id).single()

        if (profile) profile.cliente_id = clienteDoPortal(profile)

        if (!profile?.cliente_id) { setLoading(false); return }

        setClienteId(profile.cliente_id)
        setUserId(user.id)
        setUserName(profile.nome || '')

        // Busca cliente primeiro pra checar status
        const { data: c } = await supabase.from('clientes').select('*').eq('id', profile.cliente_id).single()
        setCliente(c || null)
        setStatusCliente(c?.status || 'ativo')

        // Se pausado ou encerrado, não carrega o resto
        if (c?.status !== 'ativo') { setLoading(false); return }

        const [{ data: p }, { data: m }, { data: e }, { data: t }, { data: b }, { data: r }] = await Promise.all([
          supabase.from('posts').select('*').eq('cliente_id', profile.cliente_id)
            .order('data_publicacao', { ascending: false }),
          supabase.from('mensagens').select('id, conteudo, created_at')
            .eq('cliente_id', profile.cliente_id)
            .eq('lida', false)
            .neq('autor_role', 'cliente'),
          supabase.from('eventos').select('id, titulo, tipo, data_inicio, dia_todo, link_online, status')
            .eq('cliente_id', profile.cliente_id)
            .eq('visivel_cliente', true)
            .gte('data_inicio', new Date().toISOString())
            .neq('status', 'cancelado')
            .order('data_inicio').limit(6),
          supabase.from('tarefas').select('id, titulo, prazo, prioridade, status')
            .eq('cliente_id', profile.cliente_id)
            .eq('visivel_cliente', true)
            .order('prazo'),
          supabase.from('briefings').select('id, nome').eq('ativo', true).or(`cliente_id.is.null,cliente_id.eq.${profile.cliente_id},clientes_ids.cs.{${profile.cliente_id}}`),
          supabase.from('briefing_respostas').select('briefing_id, concluido')
            .eq('cliente_id', profile.cliente_id)
        ])

        setPosts(p || [])
        setMensagens(m || [])
        setEventos(e || [])
        setTarefas(t || [])
        setBriefings(b || [])
        setRespostas(r || [])

        // Docs aguardando aprovação
        const { data: docs } = await supabase
          .from('docs').select('*')
          .eq('cliente_id', profile.cliente_id)
          .eq('status_aprovacao', 'aguardando')
          .order('updated_at', { ascending: false })
        setDocsPendentes((docs || []).filter(d => situacaoDoc(d) === 'esperando'))

        const { data: pags } = await supabase
          .from('pagamentos').select('*')
          .eq('cliente_id', profile.cliente_id)
          .order('vencimento', { ascending: false })
        setPagamentos(pags || [])
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { init() }, [init])

  const briefingsPendentes = briefings.filter(b => {
    const resposta = respostas.find(r => r.briefing_id === b.id)
    return !resposta || !resposta.concluido
  })

  // Horários sempre no fuso de Salvador
  const hojeISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bahia' })
  const dataHora = (iso: string, diaTodo?: boolean) => {
    const d = new Date(iso)
    const dia = d.toLocaleDateString('pt-BR', { timeZone: 'America/Bahia', weekday: 'short', day: '2-digit', month: '2-digit' })
    return diaTodo ? dia : dia + ' às ' + d.toLocaleTimeString('pt-BR', { timeZone: 'America/Bahia', hour: '2-digit', minute: '2-digit' })
  }

  const nomeCliente = (cliente?.nome || userName || '').trim()
  // "Ana Paula Estética Avançada" vira nome + complemento; se a empresa não começa com o nome, fica só o nome
  const empresa = String(cliente?.empresa || '')
  const complemento = nomeCliente && empresa.startsWith(nomeCliente) ? empresa.slice(nomeCliente.length).trim() : ''
  const iniciais = nomeCliente.split(' ').slice(0, 2).map((n: string) => n[0]).join('').toUpperCase()
  const artigo = nomeCliente.startsWith('Shopping') ? 'do' : 'da'

  const pendentes = posts.filter(p => PRECISA_CLIENTE.includes(p.status_interno))
  const doMes = posts.filter(p => String(p.data_publicacao || '').slice(0, 7) === hojeISO.slice(0, 7))
  const publicados = doMes.filter(p => ['publicado', 'postado', 'concluido'].includes(p.status_interno))
  const tarefasAbertas = tarefas.filter(t => t.status !== 'concluida')
  const tarefasFeitas = tarefas.filter(t => t.status === 'concluida')
  const emAberto = pagamentos.filter(p => ['pendente', 'atrasado'].includes(p.status)).sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)))
  const pagos = pagamentos.filter(p => p.status === 'pago')
  const atrasado = (p: any) => situacaoPag(p, hojeISO) === 'atrasado'
  const nadaPendente = !pendentes.length && !docsPendentes.length && !briefingsPendentes.length && !mensagens.length && !tarefasAbertas.length && !emAberto.some(atrasado)

  async function alternarTarefa(t: any) {
    const status = t.status === 'concluida' ? 'pendente' : 'concluida'
    const { error } = await supabase.from('tarefas').update({ status }).eq('id', t.id)
    if (!error) setTarefas(l => l.map(x => x.id === t.id ? { ...x, status } : x))
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-vinho/30 border-t-vinho rounded-full animate-spin" />
    </div>
  )

  // Status pausado
  if (statusCliente === 'pausado') return (
    <div className="flex flex-col items-center justify-center h-96 text-center space-y-4">
      <div className="w-16 h-16 bg-yellow-100 rounded-2xl flex items-center justify-center">
        <PauseCircle size={32} className="text-yellow-500" />
      </div>
      <div>
        <h2 className="font-display text-xl font-semibold text-gray-800">Conta pausada</h2>
        <p className="text-gray-500 text-sm mt-2 max-w-sm">
          Sua conta está temporariamente pausada. Entre em contato com a agência para mais informações.
        </p>
      </div>
      <Link href="/cliente/mensagens" className="btn-primary flex items-center gap-2">
        <MessageCircle size={16} /> Falar com a agência
      </Link>
    </div>
  )

  // Status encerrado
  if (statusCliente === 'encerrado') return (
    <div className="flex flex-col items-center justify-center h-96 text-center space-y-4">
      <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center">
        <XCircle size={32} className="text-gray-400" />
      </div>
      <div>
        <h2 className="font-display text-xl font-semibold text-gray-800">Contrato encerrado</h2>
        <p className="text-gray-500 text-sm mt-2 max-w-sm">
          Seu contrato com a agência foi encerrado. Caso queira retomar a parceria, entre em contato conosco.
        </p>
      </div>
      <Link href="/cliente/mensagens" className="btn-secondary flex items-center gap-2">
        <MessageCircle size={16} /> Entrar em contato
      </Link>
    </div>
  )

  const chip = 'badge !px-3 !py-1 flex-shrink-0'
  const amarelo = 'bg-[#F6E7A8] text-[#5E4B00]'
  const verde = 'bg-[#D7E9C5] text-[#2E5314]'
  const linha = 'flex items-center justify-between gap-4 py-3.5 border-t border-vinho/10'
  const sub = 'text-sm text-gray-600 mt-1 mb-3'

  const pendencia = (key: string, titulo: string, detalhe: string, etiqueta: string, acao: string | (() => void), cor = amarelo) => {
    const miolo = (
      <>
        <span className="min-w-0 text-left">
          <span className="block font-medium">{titulo}</span>
          <span className="block text-[13px] text-gray-600">{detalhe}</span>
        </span>
        <span className={cn(chip, cor)}>{etiqueta}</span>
      </>
    )
    return typeof acao === 'string'
      ? <Link key={key} href={acao} className={cn(linha, 'hover:text-vinho')}>{miolo}</Link>
      : <button key={key} onClick={acao} className={cn(linha, 'w-full hover:text-vinho')}>{miolo}</button>
  }

  return (
    <div>
      {/* Capa com a identidade da cliente */}
      <div className="rounded-[24px] px-5 pt-7 pb-16 lg:px-12 lg:pt-12 lg:pb-20" style={{ background: 'var(--capa)', color: 'var(--capa-texto)' }}>
        <p className="font-display leading-[0.95]" style={{ fontSize: 'clamp(46px, 9vw, 88px)' }}>
          {nomeCliente}
          {complemento && (
            <span className="block italic text-[0.62em]">{complemento}</span>
          )}
        </p>
      </div>

      <div className="px-1 lg:px-12 -mt-11">
        <div className="w-[88px] h-[88px] rounded-full bg-vinho text-white border-4 border-offwhite flex items-center justify-center font-display text-4xl">{iniciais}</div>
        <h1 className="page-title mt-3">Painel {artigo} {nomeCliente.startsWith('Shopping') ? 'Shopping' : nomeCliente.split(' ')[0]}</h1>
        <div className="flex flex-wrap gap-2 my-3">
          {doMes.length > 0 && <span className={cn(chip, verde)}>{publicados.length} de {doMes.length} posts do mês publicados</span>}
          {pendentes.length > 0 && <span className={cn(chip, amarelo)}>{pendentes.length} esperando você</span>}
        </div>
        <p className="max-w-xl text-[15px] text-gray-600 mb-4">Aqui você acompanha cada post, aprova o que precisa e fala com a gente. Tudo num lugar só.</p>
        <button onClick={() => setPedindo(v => !v)} aria-expanded={pedindo}
          className="bg-lima text-lima-texto font-bold text-sm px-6 min-h-[46px] rounded-full">Agendar reunião ou captação</button>
        {pedindo && clienteId && <div className="mt-5"><PedirHorario clienteId={clienteId} userId={userId} onEnviado={init} /></div>}
      </div>

      <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 mt-8 items-start">
        <div className="space-y-6 min-w-0">
          <section className="card !p-5 lg:!p-7">
            <h2 className="section-title">O que precisa de você</h2>
            <p className={sub}>Aprovações e pendências. Toque pra resolver.</p>
            {emAberto.filter(atrasado).map(p => pendencia('pg' + p.id, 'Pagamento em atraso', `${p.mes_referencia || ''} · ${formatCurrency(p.valor)} · venceu ${formatDate(p.vencimento, 'dd/MM')}. Já pagou? Avisa por aqui`, 'Resolver', '/cliente/docs?aba=financeiro', 'bg-[#F8D7D3] text-[#8A1F1F]'))}
            {pendentes.map(p => pendencia(p.id, p.titulo, (p.status_interno === 'aprovacao_arte' ? 'Aprovar a arte final' : 'Aprovar o texto') + (p.data_publicacao ? (String(p.data_publicacao).slice(0, 10) < hojeISO ? ' · estava previsto pra ' : ' · sai ') + formatDate(String(p.data_publicacao).slice(0, 10), 'dd/MM') : ''), 'Aprovar', () => setPostAberto(p)))}
            {docsPendentes.map(d => pendencia(d.id, d.titulo, d.pede_assinatura ? 'Contrato pra ler e assinar' : 'Documento pra ler e aprovar', d.pede_assinatura ? 'Assinar' : 'Aprovar', '/cliente/aprovacoes?item=' + d.id))}
            {briefingsPendentes.map(b => pendencia(b.id, b.nome, 'Formulário rápido', 'Responder', '/cliente/briefings', 'bg-creme text-vinho-dark'))}
            {mensagens.length > 0 && pendencia('msg', `${mensagens.length} mensagem(ns) nova(s)`, 'Da equipe BR MKT', 'Ler', '/cliente/mensagens', 'bg-rosa-pale text-vinho')}
            {[...tarefasAbertas, ...(verFeitos ? tarefasFeitas : [])].map(t => {
              const feita = t.status === 'concluida'
              return (
                <div key={t.id} className={linha}>
                  <span className="flex items-center gap-3 min-w-0">
                    <button onClick={() => alternarTarefa(t)} aria-label={(feita ? 'Reabrir: ' : 'Marcar como feito: ') + t.titulo}
                      className="w-7 h-7 rounded-lg border-2 border-rosa bg-papel text-[#2E5314] flex items-center justify-center flex-shrink-0">{feita && <Check size={16} />}</button>
                    <span className="min-w-0">
                      <span className={cn('block font-medium', feita && 'line-through text-gray-600')}>{t.titulo}</span>
                      {t.prazo && <span className="block text-[13px] text-gray-600">até {formatDate(t.prazo, 'dd/MM')}</span>}
                    </span>
                  </span>
                  <span className={cn(chip, feita ? verde : 'bg-creme text-vinho-dark')}>{feita ? 'Feito' : 'Pra fazer'}</span>
                </div>
              )
            })}
            {nadaPendente && <p className={cn('rounded-xl px-4 py-3 text-sm', verde)}>Tudo em dia! Nada esperando você agora. 🎉</p>}
            {tarefasFeitas.length > 0 && (
              <button onClick={() => setVerFeitos(v => !v)} className="mt-3 text-[13px] text-gray-600 underline min-h-[40px]">
                {verFeitos ? 'Esconder concluídos' : 'Ver concluídos'} ({tarefasFeitas.length})
              </button>
            )}
          </section>

          <section className="card !p-4 lg:!p-7">
            <h2 className="section-title">Calendário de conteúdo</h2>
            <p className={sub}>Toque em um post pra ver, aprovar ou pedir ajuste.</p>
            <CalendarioConteudo posts={posts} onSelect={setPostAberto} />
          </section>

          <section className="card !p-5 lg:!p-7">
            <h2 className="section-title">Suas reuniões e próximos eventos</h2>
            <p className={sub}>O que você pediu fica “em análise” até a Brenda confirmar.</p>
            {eventos.length === 0 && <p className="text-sm text-gray-600 border-t border-vinho/10 pt-3">Nada marcado por enquanto.</p>}
            {eventos.map(e => (
              <div key={e.id} className={linha}>
                <span className="min-w-0">
                  <span className="block font-medium">{e.titulo}</span>
                  <span className="block text-[13px] text-gray-600">{dataHora(e.data_inicio, e.dia_todo)}</span>
                  {e.link_online && <a href={e.link_online} target="_blank" rel="noopener noreferrer" className="text-[13px] text-vinho underline">Entrar na reunião</a>}
                </span>
                <span className={cn(chip, e.status === 'pendente' ? 'bg-creme text-vinho-dark' : verde)}>{e.status === 'pendente' ? 'Em análise' : 'Confirmado'}</span>
              </div>
            ))}
            <Link href="/cliente/agenda" className="inline-block mt-3 text-[13px] text-vinho underline">Abrir agenda</Link>
          </section>
        </div>

        <section className="min-w-0">
          <h2 className="section-title">Prévia do feed</h2>
          <p className={sub}>Atualiza conforme as artes ficam prontas.</p>
          <FeedPreview nome={nomeCliente || 'Seu perfil'} usuario={cliente?.instagram} cor={temaDoCliente(cliente).cores.vinho}
            posts={posts.filter(p => p.tipo !== 'stories').slice(0, 12)} onSelect={setPostAberto} />
        </section>
      </div>

      <section id="financeiro" className="card !p-5 lg:!p-7 mt-6 scroll-mt-20">
        <h2 className="section-title">Plano e pagamento</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          <div className="bg-offwhite rounded-2xl p-4">
            <p className="text-[13px] text-gray-600">Mensalidade</p>
            <p className="font-display text-3xl text-vinho my-1">{formatCurrency(emAberto[0]?.valor ?? cliente?.valor_mensal ?? 0)}</p>
            {emAberto[0]
              ? <><span className={cn(chip, atrasado(emAberto[0]) ? 'bg-[#F8D7D3] text-[#8A1F1F]' : amarelo)}>{atrasado(emAberto[0]) ? 'venceu' : 'vence'} {formatDate(emAberto[0].vencimento, 'dd/MM')}</span>
                <Link href="/cliente/docs?aba=financeiro" className="block mt-2 text-sm text-vinho underline">Boleto e link de pagamento</Link></>
              : cliente?.dia_vencimento && <span className={cn(chip, 'bg-creme text-vinho-dark')}>todo dia {cliente.dia_vencimento}</span>}
          </div>
          <div className="bg-offwhite rounded-2xl p-4">
            <p className="text-[13px] text-gray-600">Pagamentos feitos</p>
            {pagos.length === 0 && <p className="mt-2 text-sm">Nenhum registrado ainda.</p>}
            {pagos.slice(0, 3).map(p => <p key={p.id} className="mt-1.5 text-sm flex justify-between gap-2"><span>{p.mes_referencia || formatDate(p.vencimento, 'MM/yyyy')}</span><span className="text-[#2E5314] font-medium">pago</span></p>)}
          </div>
          <div className="bg-offwhite rounded-2xl p-4">
            <p className="text-[13px] text-gray-600">Notas e faturas</p>
            <p className="font-medium my-2">Documentos fiscais</p>
            <Link href="/cliente/docs?aba=financeiro" className="text-sm text-vinho underline">Ver documentos</Link>
          </div>
          <div className="bg-offwhite rounded-2xl p-4">
            <p className="text-[13px] text-gray-600">Contrato</p>
            <p className="font-medium my-2">{cliente?.data_fim_contrato ? 'Vigente até ' + formatDate(cliente.data_fim_contrato) : 'Sem data de término'}</p>
            {cliente?.plano && <span className={cn(chip, verde)}>Plano {cliente.plano}</span>}
          </div>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="section-title mb-4">Tudo sobre o seu conteúdo</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ['/cliente/briefings', 'Briefing'], ['/cliente/docs', 'Contrato, estratégia e documentos'],
            ['/cliente/mensagens', 'Falar com a gente'], ['/cliente/suporte', 'Tirar uma dúvida'],
          ].map(([href, label], i) => (
            <Link key={href} href={href} className="card !p-0 overflow-hidden hover:shadow-card-hover transition-shadow">
              <div className={cn('h-20 flex items-center justify-center font-display text-4xl text-white', i % 2 ? 'bg-rosa' : 'bg-vinho')} aria-hidden>{iniciais}</div>
              <div className="px-4 py-3 text-sm font-medium">{label}</div>
            </Link>
          ))}
        </div>
      </section>

      {postAberto && (
        <PostModal post={postAberto} userId={userId} userName={userName}
          onClose={() => setPostAberto(null)} onAtualizado={() => { init(); setPostAberto(null) }} />
      )}
    </div>
  )
}

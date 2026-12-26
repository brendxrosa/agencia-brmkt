import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { formatCurrency, formatDate } from '@/lib/utils'
import { situacaoDoc } from '@/lib/docs'
import { situacaoPag } from '@/lib/pagamentos'

export const dynamic = 'force-dynamic'

// Caixa de entrada: tudo que as clientes mandaram e está esperando a agência.
export default async function CaixaDeEntradaPage() {
  const supabase = createClient()
  const seteDias = new Date(Date.now() - 7 * 86400000).toISOString()

  const [{ data: clientes }, { data: pedidos }, { data: duvidas }, { data: docs }, { data: comentarios }, { data: postsAjuste }, { data: pagamentos }] = await Promise.all([
    supabase.from('clientes').select('nome').eq('status', 'ativo'),
    supabase.from('eventos').select('id, titulo, data_inicio, tipo, clientes(nome, cor)').eq('status', 'pendente').order('data_inicio'),
    supabase.from('duvidas_clientes').select('id, pergunta, created_at, clientes(nome, cor)').eq('respondida', false).order('created_at', { ascending: false }),
    supabase.from('docs').select('*, clientes(nome, cor)').in('status_aprovacao', ['aguardando', 'reprovado']).order('updated_at', { ascending: false }),
    supabase.from('aprovacao_comentarios').select('id, doc_id, autor_nome, conteudo, created_at')
      .eq('autor_role', 'cliente').gte('created_at', seteDias).order('created_at', { ascending: false }).limit(30),
    supabase.from('posts').select('id, titulo, data_aprovacao, created_at, clientes(nome, cor)').eq('status_interno', 'alteracao').order('data_aprovacao', { ascending: false }).limit(30),
    supabase.from('pagamentos').select('*, clientes(nome, cor)').neq('status', 'pago').order('vencimento'),
  ])

  const ativos = new Set((clientes || []).map((c: any) => c.nome))
  const so = (arr: any[] | null) => (arr || []).filter((x: any) => !x.clientes?.nome || ativos.has(x.clientes.nome))

  // Comentários das clientes em posts e documentos (últimos 7 dias)
  const ids = Array.from(new Set((comentarios || []).map((c: any) => c.doc_id)))
  const [{ data: posts }, { data: docsComentados }] = ids.length
    ? await Promise.all([
        supabase.from('posts').select('id, titulo, clientes(nome, cor)').in('id', ids),
        supabase.from('docs').select('id, titulo, clientes(nome, cor)').in('id', ids),
      ])
    : [{ data: [] as any[] }, { data: [] as any[] }]
  const itemPorId = new Map<string, any>([
    ...(posts || []).map((p: any) => [p.id, { ...p, href: '/dashboard/kanban?post=' + p.id }] as [string, any]),
    ...(docsComentados || []).map((d: any) => [d.id, { ...d, href: '/dashboard/docs?doc=' + d.id }] as [string, any]),
  ])
  const msgs = (comentarios || []).map((c: any) => ({ ...c, item: itemPorId.get(c.doc_id) }))
    .filter((c: any) => c.item && (!c.item.clientes?.nome || ativos.has(c.item.clientes.nome)))

  // Pediu ajuste = é a vez da agência. Aguardando = é a vez da cliente (não conta como pendência sua).
  const ajustes = [
    ...so(docs).filter((d: any) => d.status_aprovacao === 'reprovado').map((d: any) => ({ ...d, oQue: 'Documento', em: d.updated_at, href: '/dashboard/docs?doc=' + d.id })),
    ...so(postsAjuste).map((p: any) => ({ ...p, oQue: 'Post', em: p.data_aprovacao || p.created_at, href: '/dashboard/kanban?post=' + p.id })),
  ]
  const comCliente = so(docs).filter((d: any) => situacaoDoc(d) === 'esperando')
  const pags = so(pagamentos).map((p: any) => ({ ...p, sit: situacaoPag(p) }))
  // Assinou, avisou que pagou ou passou da data: dinheiro e contrato que pedem uma ação sua.
  const contratoEDinheiro = [
    ...so(docs).filter((d: any) => situacaoDoc(d) === 'assinar').map((d: any) => ({ id: d.id, cor: d.clientes?.cor, titulo: d.titulo, sub: `${d.clientes?.nome} assinou em ${formatDate(d.assinado_cliente_em, 'dd/MM')} · falta você assinar`, href: '/dashboard/docs?doc=' + d.id })),
    ...pags.filter((p: any) => p.sit === 'avisou').map((p: any) => ({ id: p.id, cor: p.clientes?.cor, titulo: `${p.clientes?.nome} disse que pagou ${formatCurrency(p.valor)}`, sub: `${p.mes_referencia} · avisou em ${formatDate(p.cliente_informou_em, 'dd/MM')} · confere e confirma`, href: '/dashboard/financeiro' })),
    ...pags.filter((p: any) => p.sit === 'atrasado').map((p: any) => ({ id: p.id, cor: p.clientes?.cor, titulo: `Pagamento atrasado: ${p.clientes?.nome}, ${formatCurrency(p.valor)}`, sub: `${p.mes_referencia} · venceu ${formatDate(p.vencimento, 'dd/MM')}`, href: '/dashboard/financeiro' })),
  ]

  const total = so(pedidos).length + so(duvidas).length + ajustes.length + contratoEDinheiro.length

  const card = 'bg-[#FBF6EC] rounded-[22px] p-5 lg:p-7'
  const linha = 'flex items-start gap-3 py-3 border-t border-[#E3D3B6] no-underline text-[#2B1218] hover:text-[#5A1A2B]'
  const bolinha = (cor?: string) => <span className="mt-1.5 w-3 h-3 rounded-full flex-none" style={{ background: cor || '#5A1A2B' }} />
  const vazio = (t: string) => <p className="text-sm text-[#6B4A52] py-3 border-t border-[#E3D3B6] m-0">{t}</p>
  const titulo = (t: string, n: number, href: string, link: string) => (
    <div className="flex items-center justify-between gap-3 mb-2">
      <h2 className="font-display text-[24px] lg:text-[32px] text-[#5A1A2B] font-normal m-0 leading-tight">
        {t} {n > 0 && <span className="align-middle text-sm font-body font-semibold bg-[#F6E7A8] text-[#5E4B00] rounded-full px-2.5 py-0.5">{n}</span>}
      </h2>
      <Link href={href} className="text-sm text-[#B0546E] whitespace-nowrap">{link} →</Link>
    </div>
  )

  return (
    <div className="font-body text-[#2B1218] max-w-5xl mx-auto px-4 py-6 lg:py-10 space-y-5">
      <div>
        <h1 className="font-display text-[44px] lg:text-[56px] text-[#5A1A2B] font-normal m-0 leading-none">Caixa de entrada</h1>
        <p className="text-[#6B4A52] mt-2 mb-0">
          {total ? `${total} coisa(s) esperando você.` : 'Nada esperando você agora. 🎉'} O que as clientes mandaram aparece aqui.
        </p>
      </div>

      <div className={card}>
        {titulo('Pedidos de ajuste', ajustes.length, '/dashboard/docs?situacao=ajuste', 'Documentos')}
        {ajustes.length === 0 && vazio('Ninguém pediu ajuste. 🎉')}
        {ajustes.map((a: any) => (
          <Link key={a.id} href={a.href} className={linha}>
            {bolinha(a.clientes?.cor)}
            <div className="min-w-0">
              <div className="font-medium">{a.titulo}</div>
              <div className="text-[13px] text-[#6B4A52]">{a.clientes?.nome || '—'} · {a.oQue} · {formatDate(String(a.em).slice(0, 10), 'dd/MM')}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className={card}>
        {titulo('Contratos e pagamentos', contratoEDinheiro.length, '/dashboard/financeiro', 'Financeiro')}
        {contratoEDinheiro.length === 0 && vazio('Nada pra assinar nem pra cobrar. 🎉')}
        {contratoEDinheiro.map((x: any) => (
          <Link key={x.id} href={x.href} className={linha}>
            {bolinha(x.cor)}
            <div className="min-w-0"><div className="font-medium">{x.titulo}</div><div className="text-[13px] text-[#6B4A52]">{x.sub}</div></div>
          </Link>
        ))}
      </div>

      <div className={card}>
        {titulo('Pedidos de reunião ou captação', so(pedidos).length, '/dashboard/minha-agenda', 'Aprovar na agenda')}
        {so(pedidos).length === 0 && vazio('Nenhum pedido novo.')}
        {so(pedidos).map((p: any) => (
          <Link key={p.id} href="/dashboard/minha-agenda" className={linha}>
            {bolinha(p.clientes?.cor)}
            <div className="min-w-0">
              <div className="font-medium">{p.titulo}</div>
              <div className="text-[13px] text-[#6B4A52]">{p.clientes?.nome || 'BR MKT'} · {p.data_inicio ? formatDate(String(p.data_inicio).slice(0, 10), 'dd/MM') : 'sem data'}{p.tipo ? ' · ' + p.tipo : ''}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className={card}>
        {titulo('Dúvidas abertas', so(duvidas).length, '/dashboard/duvidas', 'Responder')}
        {so(duvidas).length === 0 && vazio('Nenhuma dúvida esperando resposta.')}
        {so(duvidas).map((d: any) => (
          <Link key={d.id} href="/dashboard/duvidas" className={linha}>
            {bolinha(d.clientes?.cor)}
            <div className="min-w-0">
              <div className="font-medium">{d.pergunta}</div>
              <div className="text-[13px] text-[#6B4A52]">{d.clientes?.nome || '—'}{d.created_at ? ' · ' + formatDate(String(d.created_at).slice(0, 10), 'dd/MM') : ''}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className={card}>
        {titulo('Documentos com a cliente', 0, '/dashboard/docs?situacao=esperando', 'Ver documentos')}
        {comCliente.length === 0 && vazio('Nenhum documento esperando aprovação.')}
        {comCliente.map((d: any) => (
          <Link key={d.id} href={'/dashboard/docs?doc=' + d.id} className={linha}>
            {bolinha(d.clientes?.cor)}
            <div className="min-w-0">
              <div className="font-medium">{d.titulo}</div>
              <div className="text-[13px] text-[#6B4A52]">{d.clientes?.nome || '—'} · enviado {formatDate(String(d.updated_at).slice(0, 10), 'dd/MM')}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className={card}>
        {titulo('Comentários das clientes', 0, '/dashboard/kanban', 'Abrir Kanban')}
        <p className="text-[13px] text-[#6B4A52] mt-0">Últimos 7 dias.</p>
        {msgs.length === 0 && vazio('Nenhum comentário novo das clientes.')}
        {msgs.map((c: any) => (
          <Link key={c.id} href={c.item.href} className={linha}>
            {bolinha(c.item.clientes?.cor)}
            <div className="min-w-0">
              <div className="font-medium whitespace-pre-line">{c.conteudo || '📎 Enviou um arquivo'}</div>
              <div className="text-[13px] text-[#6B4A52]">{c.autor_nome || c.item.clientes?.nome} em “{c.item.titulo}” · {formatDate(String(c.created_at).slice(0, 10), 'dd/MM')}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

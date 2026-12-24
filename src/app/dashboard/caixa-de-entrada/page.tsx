import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'

// Caixa de entrada: tudo que as clientes mandaram e está esperando a agência.
export default async function CaixaDeEntradaPage() {
  const supabase = createClient()
  const seteDias = new Date(Date.now() - 7 * 86400000).toISOString()

  const [{ data: clientes }, { data: pedidos }, { data: duvidas }, { data: docs }, { data: comentarios }] = await Promise.all([
    supabase.from('clientes').select('nome').eq('status', 'ativo'),
    supabase.from('eventos').select('id, titulo, data_inicio, tipo, clientes(nome, cor)').eq('status', 'pendente').order('data_inicio'),
    supabase.from('duvidas_clientes').select('id, pergunta, created_at, clientes(nome, cor)').eq('respondida', false).order('created_at', { ascending: false }),
    supabase.from('docs').select('id, titulo, updated_at, clientes(nome, cor)').eq('status_aprovacao', 'aguardando').order('updated_at', { ascending: false }),
    supabase.from('aprovacao_comentarios').select('id, doc_id, autor_nome, conteudo, created_at')
      .eq('autor_role', 'cliente').gte('created_at', seteDias).order('created_at', { ascending: false }).limit(30),
  ])

  const ativos = new Set((clientes || []).map((c: any) => c.nome))
  const so = (arr: any[] | null) => (arr || []).filter((x: any) => !x.clientes?.nome || ativos.has(x.clientes.nome))

  // Comentários das clientes nos posts (últimos 7 dias)
  const ids = Array.from(new Set((comentarios || []).map((c: any) => c.doc_id)))
  const { data: posts } = ids.length
    ? await supabase.from('posts').select('id, titulo, clientes(nome, cor)').in('id', ids)
    : { data: [] as any[] }
  const postPorId = new Map((posts || []).map((p: any) => [p.id, p]))
  const msgs = (comentarios || []).map((c: any) => ({ ...c, post: postPorId.get(c.doc_id) }))
    .filter((c: any) => c.post && (!c.post.clientes?.nome || ativos.has(c.post.clientes.nome)))

  const total = so(pedidos).length + so(duvidas).length + so(docs).length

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
        {titulo('Documentos aguardando a cliente', so(docs).length, '/dashboard/docs', 'Ver documentos')}
        {so(docs).length === 0 && vazio('Nenhum documento esperando aprovação.')}
        {so(docs).map((d: any) => (
          <Link key={d.id} href="/dashboard/docs" className={linha}>
            {bolinha(d.clientes?.cor)}
            <div className="min-w-0">
              <div className="font-medium">{d.titulo}</div>
              <div className="text-[13px] text-[#6B4A52]">{d.clientes?.nome || '—'} · enviado {formatDate(String(d.updated_at).slice(0, 10), 'dd/MM')}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className={card}>
        {titulo('Comentários das clientes nos posts', 0, '/dashboard/kanban', 'Abrir Kanban')}
        <p className="text-[13px] text-[#6B4A52] mt-0">Últimos 7 dias.</p>
        {msgs.length === 0 && vazio('Nenhum comentário novo das clientes.')}
        {msgs.map((c: any) => (
          <Link key={c.id} href="/dashboard/kanban" className={linha}>
            {bolinha(c.post.clientes?.cor)}
            <div className="min-w-0">
              <div className="font-medium">{c.conteudo}</div>
              <div className="text-[13px] text-[#6B4A52]">{c.autor_nome || c.post.clientes?.nome} em “{c.post.titulo}” · {formatDate(String(c.created_at).slice(0, 10), 'dd/MM')}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

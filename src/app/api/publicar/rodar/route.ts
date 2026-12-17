// Robô de publicação: chamado a cada 5 minutos (agendador da Supabase) ou pelo botão "Publicar agora".
import { NextResponse } from 'next/server'
import { motivoNegado, supabaseAdmin, usuarioDaEquipe } from '@/lib/servidor'
import { processarPost } from '@/lib/meta'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  const doAgendador = !!segredo && request.headers.get('authorization') === `Bearer ${segredo}`
  const postId = new URL(request.url).searchParams.get('post_id')
  if (!doAgendador && !(postId && await usuarioDaEquipe(request))) {
    return NextResponse.json({ error: 'Não autorizado', motivo: motivoNegado }, { status: 401 })
  }

  const db = supabaseAdmin()
  let q = db.from('posts').select('*').in('publicacao_status', ['agendado', 'publicando'])
  q = postId ? q.eq('id', postId) : q.lte('agendado_para', new Date().toISOString()).order('agendado_para').limit(5)
  const { data: fila, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const resultado: Record<string, string> = {}
  for (const post of fila || []) {
    // "Reserva" o post pra duas rodadas não publicarem o mesmo post
    const { data: reservado } = await db.from('posts')
      .update({ publicacao_status: 'publicando' })
      .eq('id', post.id).eq('publicacao_status', post.publicacao_status)
      .select('id').maybeSingle()
    if (!reservado && post.publicacao_status !== 'publicando') continue
    resultado[post.id] = await processarPost(db, { ...post, publicacao_status: 'publicando' })
  }
  return NextResponse.json({ processados: resultado })
}

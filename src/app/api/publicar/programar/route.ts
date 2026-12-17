// Programar, cancelar ou reprogramar a publicação de um post.
import { NextResponse } from 'next/server'
import { motivoNegado, supabaseAdmin, usuarioDaEquipe, momentoSalvador } from '@/lib/servidor'
import { problemasDoPost } from '@/lib/meta'

export async function POST(request: Request) {
  if (!await usuarioDaEquipe(request)) return NextResponse.json({ error: 'Não autorizado', motivo: motivoNegado }, { status: 401 })
  const { post_id, acao } = await request.json()
  const db = supabaseAdmin()
  const { data: post } = await db.from('posts').select('*').eq('id', post_id).single()
  if (!post) return NextResponse.json({ error: 'Post não encontrado' }, { status: 404 })

  if (acao === 'cancelar') {
    if (post.publicacao_status === 'publicado') return NextResponse.json({ error: 'Esse post já foi publicado.' }, { status: 400 })
    await db.from('posts').update({ publicacao_status: 'cancelado', status_interno: post.status_interno === 'agendado' ? 'aprovado' : post.status_interno }).eq('id', post_id)
    return NextResponse.json({ ok: true })
  }

  // acao === 'programar' ou 'agora'
  const problemas = problemasDoPost(post).filter(p => acao !== 'agora' || !/data|horário/.test(p))
  const { data: conta } = await db.from('contas_sociais').select('ig_username').eq('cliente_id', post.cliente_id).not('ig_user_id', 'is', null).maybeSingle()
  if (!conta) problemas.push('Essa cliente ainda não tem Instagram conectado (menu Conexões).')
  if (problemas.length) return NextResponse.json({ problemas }, { status: 400 })

  const agora = acao === 'agora'
  const quando = agora ? new Date() : momentoSalvador(post.data_publicacao, String(post.hora_publicacao))
  if (!agora && quando.getTime() < Date.now() - 60_000) {
    return NextResponse.json({ problemas: ['Esse horário já passou. Ajuste a data ou a hora.'] }, { status: 400 })
  }
  await db.from('posts').update({
    agendado_para: quando.toISOString(), publicacao_status: 'agendado', publicacao_erro: null,
    publicacao_tentativas: 0, publicacao_meta: null, status_interno: 'agendado',
  }).eq('id', post_id)
  return NextResponse.json({ ok: true, agendado_para: quando.toISOString(), conta: conta!.ig_username })
}

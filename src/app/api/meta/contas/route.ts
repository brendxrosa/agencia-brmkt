// Lista as contas conectadas (sem token) e liga cada uma a uma cliente.
import { NextResponse } from 'next/server'
import { motivoNegado, supabaseAdmin, usuarioDaEquipe } from '@/lib/servidor'

export async function GET(request: Request) {
  if (!await usuarioDaEquipe(request)) return NextResponse.json({ error: 'Não autorizado', motivo: motivoNegado }, { status: 401 })
  const { data } = await supabaseAdmin().from('contas_sociais')
    .select('id, cliente_id, fb_page_nome, ig_username, ig_user_id, conectado_em, atualizado_em').order('fb_page_nome')
  return NextResponse.json({ contas: data || [], configurado: !!process.env.META_APP_ID })
}

export async function POST(request: Request) {
  if (!await usuarioDaEquipe(request)) return NextResponse.json({ error: 'Não autorizado', motivo: motivoNegado }, { status: 401 })
  const { id, cliente_id } = await request.json()
  const db = supabaseAdmin()
  // Uma cliente = um Instagram: solta a ligação anterior dessa cliente
  if (cliente_id) await db.from('contas_sociais').update({ cliente_id: null }).eq('cliente_id', cliente_id)
  await db.from('contas_sociais').update({ cliente_id: cliente_id || null }).eq('id', id)
  return NextResponse.json({ ok: true })
}

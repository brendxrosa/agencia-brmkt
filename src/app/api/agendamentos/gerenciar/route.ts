import { NextResponse } from 'next/server'
import { supabaseAdmin, usuarioDaEquipe } from '@/lib/servidor'
import { agendaDoPeriodo, temConflito } from '@/lib/agendamentos'
import { criarNoGoogle } from '@/lib/agenda-google'
import { reais } from '@/lib/portfolio'

export const dynamic = 'force-dynamic'
const erro = (msg: string, status: number, extra = {}) => NextResponse.json({ error: msg, ...extra }, { status })

export async function GET(request: Request) {
  if (!(await usuarioDaEquipe(request))) return erro('Entre na plataforma de novo.', 401)
  const { data, error } = await supabaseAdmin().from('agendamentos').select('*').order('inicio', { ascending: true }).limit(300)
  if (error) return erro(error.message, 500)
  return NextResponse.json({ agendamentos: data })
}

export async function PATCH(request: Request) {
  if (!(await usuarioDaEquipe(request))) return erro('Entre na plataforma de novo.', 401)
  const { id, acao, forcar } = await request.json()
  const db = supabaseAdmin()
  const { data: a } = await db.from('agendamentos').select('*').eq('id', id).maybeSingle()
  if (!a) return erro('Pedido não encontrado.', 404)

  if (acao === 'sinal' || acao === 'integral' || acao === 'aguardando') {
    const { error } = await db.from('agendamentos').update({ pagamento_status: acao }).eq('id', id)
    return error ? erro(error.message, 500) : NextResponse.json({ ok: true })
  }

  if (acao === 'recusar') {
    const { data } = await db.from('agendamentos').update({ status: 'recusado', respondido_em: new Date().toISOString() })
      .eq('id', id).eq('status', 'pendente').select('id')
    return data?.length ? NextResponse.json({ ok: true }) : erro('Esse pedido já foi respondido.', 409)
  }

  if (acao === 'aprovar') {
    const inicio = new Date(a.inicio), fim = new Date(a.fim)
    const { intervalos } = await agendaDoPeriodo(inicio, fim, id)
    if (!forcar && temConflito(intervalos, inicio, fim)) return erro('Você já tem algo nesse horário.', 409, { conflito: true })
    const { data } = await db.from('agendamentos').update({ status: 'aprovado', respondido_em: new Date().toISOString() })
      .eq('id', id).eq('status', 'pendente').select('id')
    if (!data?.length) return erro('Esse pedido já foi respondido.', 409)
    const google = await criarNoGoogle({
      titulo: `Modelo: ${a.servico_nome} (${a.nome})`,
      descricao: `Telefone: ${a.telefone}\nTotal: ${reais(a.valor_total)}\nSinal: ${reais(a.valor_sinal)}${a.observacoes ? '\n' + a.observacoes : ''}`,
      local: a.local, inicio: a.inicio, fim: a.fim,
    })
    if (google) await db.from('agendamentos').update({ google_event_id: google }).eq('id', id)
    return NextResponse.json({ ok: true, naAgenda: !!google })
  }
  return erro('Ação inválida.', 400)
}

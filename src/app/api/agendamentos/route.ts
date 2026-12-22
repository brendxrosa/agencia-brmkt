import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/servidor'
import { agendaDoPeriodo, avisarBrenda, horasOcupadas, temConflito } from '@/lib/agendamentos'
import { ANTECEDENCIA_H, MAX_EXTRAS, MESES_A_FRENTE, cabe, calcular, diaBonito, instante, servicoPorId } from '@/lib/portfolio'

export const dynamic = 'force-dynamic'

// Público: quais horas do mês estão ocupadas (sem dizer com o quê).
export async function GET(request: Request) {
  const mes = new URL(request.url).searchParams.get('mes') || ''
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return NextResponse.json({ error: 'Mês inválido' }, { status: 400 })
  const [ano, m] = mes.split('-').map(Number)
  const longe = (ano - new Date().getFullYear()) * 12 + m - 1 - new Date().getMonth()
  if (longe < -1 || longe > MESES_A_FRENTE + 1) return NextResponse.json({ error: 'Mês fora do período' }, { status: 400 })
  const de = instante(`${mes}-01`, 0)
  const ate = new Date(Date.UTC(ano, m, 1, 3))
  try {
    const { conectada, intervalos } = await agendaDoPeriodo(de, ate)
    return NextResponse.json({ conectada, ocupadas: horasOcupadas(intervalos, de, ate) })
  } catch (e) {
    console.error('Disponibilidade:', e)
    return NextResponse.json({ error: 'Agenda indisponível' }, { status: 503 })
  }
}

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const erro = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status })

// Público: envia o pedido de agendamento. Preço e duração são sempre recalculados aqui.
export async function POST(request: Request) {
  try {
    const b = await request.json().catch(() => null)
    if (!b || typeof b !== 'object') return erro('Pedido inválido.')
    if (b.site) return erro('Pedido inválido.') // campo escondido: só robô preenche

    const servico = servicoPorId(String(b.servico))
    const extras = Number(b.extras)
    const hora = Number(b.hora)
    const dia = String(b.dia)
    const nome = texto(b.nome, 120), local = texto(b.local, 300), obs = texto(b.observacoes, 1000)
    const telefone = texto(b.telefone, 30).replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
    if (!servico) return erro('Escolha o serviço.')
    if (!Number.isInteger(extras) || extras < 0 || extras > MAX_EXTRAS) return erro('Quantidade de horas inválida.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || isNaN(instante(dia, 0).getTime()) || !Number.isInteger(hora)) return erro('Escolha o dia e o horário.')
    if (nome.length < 3) return erro('Preencha seu nome.')
    if (!/^\d{10,11}$/.test(telefone)) return erro('Confira o telefone, com DDD.')
    if (local.length < 5) return erro('Preencha o endereço do trabalho.')
    if (b.aceite !== true) return erro('Confirme que leu as regras.')

    const conta = calcular(servico, extras)
    if (!cabe([], hora, conta.horas)) return erro('Esse horário não comporta a quantidade de horas.')
    const inicio = instante(dia, hora)
    const fim = new Date(inicio.getTime() + conta.horas * 3600000)
    if (inicio.getTime() < Date.now() + ANTECEDENCIA_H * 3600000) return erro('Escolha um horário com pelo menos 24h de antecedência.')
    if (inicio.getTime() > Date.now() + (MESES_A_FRENTE + 1) * 31 * 86400000) return erro('Essa data ainda não abriu.')

    // Freio contra pedidos em massa
    const db = supabaseAdmin()
    const umDia = new Date(Date.now() - 86400000).toISOString()
    const umaHora = new Date(Date.now() - 3600000).toISOString()
    const [{ count: doTelefone }, { count: daHora }] = await Promise.all([
      db.from('agendamentos').select('id', { count: 'exact', head: true }).eq('telefone', telefone).gte('created_at', umDia),
      db.from('agendamentos').select('id', { count: 'exact', head: true }).gte('created_at', umaHora),
    ])
    if ((doTelefone || 0) >= 3 || (daHora || 0) >= 15) return erro('Muitos pedidos seguidos. Me chama no WhatsApp que a gente resolve.', 429)

    const { conectada, intervalos } = await agendaDoPeriodo(inicio, fim)
    if (temConflito(intervalos, inicio, fim)) return erro('Esse horário acabou de ser ocupado. Escolhe outro?', 409)

    const { data, error } = await db.from('agendamentos').insert({
      nome, telefone, local, observacoes: obs || null,
      servico: servico.id, servico_nome: servico.nome, horas: conta.horas,
      inicio: inicio.toISOString(), fim: fim.toISOString(),
      valor_total: conta.total, valor_sinal: conta.sinal,
      forma_pagamento: b.pagamento === 'integral' ? 'integral' : 'sinal',
      agenda_conferida: conectada,
    }).select('codigo').single()
    if (error) throw new Error(error.message)

    await avisarBrenda('Novo pedido de agendamento', `${nome}: ${servico.nome}, ${diaBonito(dia)} às ${hora}h`)
    return NextResponse.json({ codigo: data.codigo })
  } catch (e) {
    console.error('Agendamento:', e)
    return erro('Não consegui enviar agora. Tenta de novo ou me chama no WhatsApp.', 500)
  }
}

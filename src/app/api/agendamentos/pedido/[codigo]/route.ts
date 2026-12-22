import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/servidor'

export const dynamic = 'force-dynamic'

// Público, pelo código do link: andamento do pedido. Sem telefone nem endereço.
export async function GET(_: Request, { params }: { params: { codigo: string } }) {
  if (!/^[0-9a-f-]{36}$/i.test(params.codigo)) return NextResponse.json({ error: 'Pedido não encontrado' }, { status: 404 })
  const { data, error } = await supabaseAdmin().from('agendamentos')
    .select('nome, servico_nome, horas, inicio, valor_total, valor_sinal, forma_pagamento, pagamento_status, status')
    .eq('codigo', params.codigo).maybeSingle()
  if (error) return NextResponse.json({ error: 'Não consegui abrir agora' }, { status: 503 })
  if (!data) return NextResponse.json({ error: 'Pedido não encontrado' }, { status: 404 })
  return NextResponse.json({ ...data, nome: data.nome.split(' ')[0] })
}

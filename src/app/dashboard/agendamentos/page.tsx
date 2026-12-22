'use client'
import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { diaBonito, emSalvador, reais } from '@/lib/portfolio'

type A = { id: string; codigo: string; nome: string; telefone: string; local: string; observacoes: string | null; servico_nome: string; horas: number; inicio: string; fim: string; valor_total: number; valor_sinal: number; forma_pagamento: string; pagamento_status: string; status: string; agenda_conferida: boolean; google_event_id: string | null }

export default function AgendamentosPage() {
  const [lista, setLista] = useState<A[] | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [conflito, setConflito] = useState('')

  async function carregar() {
    try {
      const res = await apiFetch('/api/agendamentos/gerenciar', { cache: 'no-store' })
      const r = await res.json()
      if (!res.ok) throw new Error(r.error)
      setLista(r.agendamentos); setErro('')
    } catch (e: any) { setErro(e.message || 'Não consegui abrir os agendamentos.') }
  }
  useEffect(() => { carregar() }, [])

  async function agir(a: A, acao: string, forcar = false) {
    setOcupado(a.id); setErro(''); setAviso('')
    try {
      const res = await apiFetch('/api/agendamentos/gerenciar', { method: 'PATCH', body: JSON.stringify({ id: a.id, acao, forcar }) })
      const r = await res.json()
      if (r.conflito) setConflito(a.id)
      else if (!res.ok) setErro(r.error)
      else {
        setConflito('')
        if (acao === 'aprovar') setAviso(r.naAgenda ? 'Aprovado e já está no seu Google Agenda. Agora avise a pessoa pelo WhatsApp.' : 'Aprovado, mas não entrou no Google Agenda porque ele está desconectado. Anote lá e avise a pessoa.')
        await carregar()
      }
    } catch { setErro('Sem conexão. Tente de novo.') }
    setOcupado('')
  }

  function zap(a: A) {
    const { dia, hora } = emSalvador(new Date(a.inicio))
    const link = `${window.location.origin}/brenda-rosa/pedido/${a.codigo}`
    const quando = `${diaBonito(dia)} às ${hora}h`
    const nome = a.nome.split(' ')[0]
    const msg = a.status === 'aprovado'
      ? `Oi, ${nome}! Seu agendamento está confirmado: ${a.servico_nome}, ${quando}. Detalhes e Pix: ${link}`
      : a.status === 'recusado'
        ? `Oi, ${nome}! Não consigo atender ${quando}. Vamos ver outra data?`
        : `Oi, ${nome}! Recebi seu pedido de ${a.servico_nome}, ${quando}.`
    return `https://wa.me/55${a.telefone}?text=${encodeURIComponent(msg)}`
  }

  const agora = Date.now()
  const grupos: [string, A[]][] = lista ? [
    ['Esperando você', lista.filter(a => a.status === 'pendente')],
    ['Confirmados', lista.filter(a => a.status === 'aprovado' && new Date(a.fim).getTime() >= agora)],
    ['Anteriores e recusados', lista.filter(a => a.status === 'recusado' || (a.status === 'aprovado' && new Date(a.fim).getTime() < agora)).reverse()],
  ] : []
  const b = 'min-h-[44px] px-5 rounded-full font-semibold text-[15px] cursor-pointer inline-flex items-center no-underline disabled:opacity-50 '

  return (
    <div className="font-body text-[#2B1218] max-w-5xl mx-auto py-4 lg:py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[44px] lg:text-[56px] text-vinho font-normal m-0 leading-none">Agendamentos</h1>
          <p className="mt-2 mb-0 text-[#6B4A52]">Pedidos que chegam pelo seu portfólio de modelo.</p>
        </div>
        <a href="/brenda-rosa" target="_blank" className={b + 'bg-vinho text-offwhite'}>Ver meu portfólio</a>
      </div>
      {erro && <p role="alert" className="bg-rosa-pale text-vinho rounded-2xl px-5 py-3">{erro}</p>}
      {aviso && <p role="status" className="bg-lima text-[#2B3A00] rounded-2xl px-5 py-3">{aviso}</p>}
      {!lista && !erro && <p>Abrindo…</p>}
      {grupos.map(([t, itens]) => (
        <section key={t} className="bg-papel rounded-[22px] p-5 lg:p-7">
          <h2 className="font-display text-[30px] text-vinho font-normal m-0">{t}{itens.length > 0 && ` (${itens.length})`}</h2>
          {itens.length === 0 && <p className="text-[#6B4A52] mb-0">Nada por aqui.</p>}
          {itens.map(a => {
            const { dia, hora } = emSalvador(new Date(a.inicio))
            return (
              <article key={a.id} className="border-t border-[#E3D3B6] mt-4 pt-4">
                <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
                  <div className="min-w-0">
                    <p className="m-0 font-semibold text-[18px]">{a.nome}{a.status === 'recusado' && ' (recusado)'}</p>
                    <p className="m-0">{a.servico_nome}, {diaBonito(dia)}, das {hora}h às {hora + a.horas}h</p>
                    <p className="m-0 text-[#6B4A52]">{a.local} · {a.telefone}</p>
                    {a.observacoes && <p className="mt-2 mb-0">“{a.observacoes}”</p>}
                  </div>
                  <div className="sm:text-right">
                    <p className="m-0 font-display text-[28px] leading-none text-vinho">{reais(a.valor_total)}</p>
                    <p className="m-0 mt-1 text-[14px] text-[#6B4A52]">Escolheu pagar {a.forma_pagamento === 'integral' ? 'o total' : `o sinal de ${reais(a.valor_sinal)}`}</p>
                  </div>
                </div>
                {a.status === 'pendente' && !a.agenda_conferida && <p className="bg-rosa-pale rounded-xl px-4 py-2 text-[15px] mb-0">O Google estava desconectado quando esse pedido chegou. Confira sua agenda antes de aprovar.</p>}
                {conflito === a.id && (
                  <div className="bg-rosa-pale rounded-xl px-4 py-3 mt-3 flex flex-wrap items-center gap-3">
                    <span>Você já tem algo nesse horário.</span>
                    <button className={b + 'bg-vinho text-offwhite border-0'} disabled={ocupado === a.id} onClick={() => agir(a, 'aprovar', true)}>Aprovar mesmo assim</button>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2.5 mt-4">
                  {a.status === 'pendente' && <>
                    <button className={b + 'bg-lima text-[#2B3A00] border-0'} disabled={ocupado === a.id} onClick={() => agir(a, 'aprovar')}>Aprovar</button>
                    <button className={b + 'bg-transparent text-vinho border border-vinho/40'} disabled={ocupado === a.id} onClick={() => agir(a, 'recusar')}>Recusar</button>
                  </>}
                  <a className={b + 'bg-vinho text-offwhite'} href={zap(a)} target="_blank" rel="noreferrer">{a.status === 'pendente' ? 'Chamar no WhatsApp' : 'Avisar no WhatsApp'}</a>
                  {a.status !== 'recusado' && (
                    <label className="text-[15px] flex items-center gap-2">Pix
                      <select className="min-h-[44px] rounded-xl border border-vinho/30 bg-white px-3 text-[16px]" value={a.pagamento_status} disabled={ocupado === a.id} onChange={e => agir(a, e.target.value)}>
                        <option value="aguardando">Ainda não caiu</option><option value="sinal">Sinal recebido</option><option value="integral">Total recebido</option>
                      </select>
                    </label>
                  )}
                </div>
              </article>
            )
          })}
        </section>
      ))}
    </div>
  )
}

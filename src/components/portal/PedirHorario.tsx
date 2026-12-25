'use client'
// Pedido de reunião ou captação. Entra na agenda como pendente até a Brenda aprovar.
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

export default function PedirHorario({ clienteId, userId, onEnviado }: { clienteId: string; userId: string; onEnviado: () => void }) {
  const supabase = createClient()
  const [tipo, setTipo] = useState<'reuniao' | 'captacao'>('reuniao')
  const [data, setData] = useState('')
  const [hora, setHora] = useState('')
  const [obs, setObs] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bahia' })

  async function enviar() {
    setErro(''); setOk('')
    if (!data || !hora) return setErro('Escolha o dia e o horário que você prefere.')
    const inicio = new Date(`${data}T${hora}:00-03:00`)
    if (inicio.getTime() < Date.now()) return setErro('Esse horário já passou. Escolha outro.')
    if (new Date(data + 'T12:00:00').getDay() === 0) return setErro('Domingo a gente não atende. Escolha outro dia.')
    setEnviando(true)
    const { data: ocupada } = await supabase.rpc('agenda_ocupada', { de: data, ate: data })
    if ((ocupada || []).some((o: any) => o.bloqueado)) { setEnviando(false); return setErro('Esse dia não está disponível. Escolha outro.') }
    const nome = tipo === 'reuniao' ? 'Reunião' : 'Captação'
    const { error } = await supabase.from('eventos').insert({
      titulo: nome, tipo, cliente_id: clienteId, descricao: obs.trim() || null,
      data_inicio: inicio.toISOString(), data_fim: new Date(inicio.getTime() + 3600000).toISOString(),
      dia_todo: false, visivel_cliente: true, status: 'pendente', solicitado_por: userId,
    })
    setEnviando(false)
    if (error) return setErro('Não consegui enviar o pedido. Tente de novo ou mande uma mensagem pra gente.')
    setOk(`Pedido enviado: ${nome} em ${data.split('-').reverse().join('/')} às ${hora}. A Brenda vai te responder em breve.`)
    setData(''); setHora(''); setObs('')
    onEnviado()
  }

  const campo = 'rounded-xl border border-vinho/20 bg-papel px-3 min-h-[44px] text-[15px] w-full focus:outline-none focus:ring-2 focus:ring-vinho/30'
  return (
    <div className="card !p-6">
      <h2 className="section-title">Pedir um horário</h2>
      <p className="text-sm text-gray-600 mt-1 mb-4">
        Escolha o tipo e o dia que prefere. Nada fica marcado até a Brenda aprovar.{' '}
        <Link href="/cliente/agenda" className="text-vinho underline">Ver dias livres</Link>
      </p>
      <div className="flex gap-2 mb-4">
        {([['reuniao', 'Reunião'], ['captacao', 'Captação']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTipo(k)} aria-pressed={tipo === k}
            className={cn('px-5 min-h-[44px] rounded-full text-sm font-medium border',
              tipo === k ? 'bg-vinho text-white border-vinho' : 'border-vinho/25 text-vinho')}>{l}</button>
        ))}
      </div>
      <div className="grid sm:grid-cols-[180px_140px_1fr] gap-3 mb-4">
        <label className="text-sm space-y-1"><span>Dia sugerido</span><input type="date" min={hoje} value={data} onChange={e => setData(e.target.value)} className={campo} /></label>
        <label className="text-sm space-y-1"><span>Horário</span><input type="time" value={hora} onChange={e => setHora(e.target.value)} className={campo} /></label>
        <label className="text-sm space-y-1"><span>Observação</span><input value={obs} onChange={e => setObs(e.target.value)} placeholder="Ex.: prefiro de manhã" className={campo} /></label>
      </div>
      <button onClick={enviar} disabled={enviando} className="btn-primary min-h-[44px] !px-6 !rounded-full disabled:opacity-60">{enviando ? 'Enviando...' : 'Enviar pedido'}</button>
      {erro && <p role="alert" className="mt-3 text-sm bg-red-50 text-red-800 rounded-xl px-4 py-3">{erro}</p>}
      {ok && <p role="status" className="mt-3 text-sm bg-[#D7E9C5] text-[#2E5314] rounded-xl px-4 py-3">{ok}</p>}
    </div>
  )
}

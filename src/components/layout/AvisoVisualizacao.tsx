'use client'
// Faixa no topo do portal quando é a agência vendo o portal de uma cliente.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { clienteEscolhido, escolherClienteDoPortal } from '@/lib/portal'

export default function AvisoVisualizacao() {
  const supabase = createClient()
  const [ehAgencia, setEhAgencia] = useState(false)
  const [clientes, setClientes] = useState<{ id: string; nome: string }[]>([])
  const [atual, setAtual] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return
      const { data } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (!['admin', 'equipe'].includes(data?.role || '')) return
      setEhAgencia(true)
      setAtual(clienteEscolhido())
      const { data: c } = await supabase.from('clientes').select('id, nome').eq('status', 'ativo').neq('tipo', 'terceirizado').order('nome')
      setClientes(c || [])
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!ehAgencia) return null
  return (
    <div className="bg-[#5A1A2B] text-[#F1E6D2] text-sm px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
      <span>👀 Você está vendo o portal como a cliente vê:</span>
      <select value={atual || ''} onChange={e => { escolherClienteDoPortal(e.target.value); window.location.reload() }}
        className="bg-[#F1E6D2] text-[#5A1A2B] rounded-full px-3 py-1 text-sm font-semibold border-0">
        {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
      <Link href="/dashboard" className="underline text-[#D4F25A]">Voltar ao painel</Link>
      <span className="w-full text-center text-[11px] text-[#F5CFC8]">É só pra olhar: o que você aprovar ou escrever aqui entra como se fosse a cliente.</span>
    </div>
  )
}

'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { formatDate } from '@/lib/utils'
import { situacaoPag } from '@/lib/pagamentos'

// Faixa em todas as páginas do portal quando um pagamento passou da data e ninguém marcou como pago.
export default function AvisoPagamento({ clienteId }: { clienteId: string }) {
  const [vencidos, setVencidos] = useState<any[]>([])
  const rota = usePathname()
  useEffect(() => {
    createClient().from('pagamentos').select('*').eq('cliente_id', clienteId).neq('status', 'pago').order('vencimento')
      .then(({ data }) => setVencidos((data || []).filter(p => situacaoPag(p) === 'atrasado')))
  }, [clienteId, rota])
  if (!vencidos.length || rota === '/cliente/docs') return null
  const p = vencidos[0]
  return (
    <div role="status" className="bg-[#F8D7D3] text-[#8A1F1F]">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3 text-sm">
        <span>{vencidos.length > 1 ? `Você tem ${vencidos.length} pagamentos que passaram da data.` : `O pagamento de ${p.mes_referencia || 'um mês'} venceu em ${formatDate(p.vencimento, 'dd/MM')}.`} Se já pagou, é só avisar.</span>
        <Link href="/cliente/docs?aba=financeiro" className="font-bold underline whitespace-nowrap">Resolver</Link>
      </div>
    </div>
  )
}

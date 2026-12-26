'use client'
// Casca do portal: descobre de qual cliente é e veste a identidade dela em todas as páginas.
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { clienteDoPortal } from '@/lib/portal'
import { temaDoCliente, variaveisDoTema } from '@/lib/temas'
import AvisoPagamento from '@/components/financeiro/AvisoPagamento'
import ClienteNav from '@/components/layout/ClienteNav'

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const [profile, setProfile] = useState<any>(null)
  const [pronto, setPronto] = useState(false)

  useEffect(() => {
    async function init() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single()
        const id = clienteDoPortal(p)
        const { data: c } = id ? await supabase.from('clientes').select('*').eq('id', id).single() : { data: null }
        setProfile({ ...p, clientes: c })
      } finally { setPronto(true) }
    }
    init()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const vars = variaveisDoTema(temaDoCliente(profile?.clientes))
  return (
    // Fica transparente até saber a cliente, pra não piscar a cor da agência
    <div className="portal min-h-screen bg-offwhite transition-opacity duration-200"
      style={{ ...vars, opacity: pronto ? 1 : 0 } as React.CSSProperties}>
      <ClienteNav profile={profile} />
      {profile?.clientes?.status === 'ativo' && <AvisoPagamento clienteId={profile.clientes.id} />}
      {children}
    </div>
  )
}

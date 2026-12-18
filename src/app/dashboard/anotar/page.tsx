'use client'

// Página do celular: abre direto no campo de anotar. O atalho do iPhone abre
// /dashboard/anotar?texto=<o que ela ditou> e a tarefa é salva sozinha.
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import CapturaRapida, { type ClienteCaptura } from '@/components/home/CapturaRapida'

function Anotar() {
  const supabase = createClient()
  const router = useRouter()
  const params = useSearchParams()
  const textoUrl = params.get('texto') || ''
  const [clientes, setClientes] = useState<ClienteCaptura[] | null>(null)
  const [logada, setLogada] = useState<boolean | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setLogada(!!data.session))
    supabase.from('clientes').select('id, nome, cor').eq('status', 'ativo').order('nome')
      .then(({ data }) => setClientes((data as ClienteCaptura[]) || []))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (logada === false) {
    return (
      <div className="hm-card" style={{ background: '#FBF6EC', borderRadius: 22, padding: 24 }}>
        <p>Entre na plataforma neste navegador uma vez, e o atalho passa a funcionar.</p>
        <Link href="/auth/login" className="font-bold">Entrar</Link>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      <h1 className="font-display" style={{ fontSize: 40, color: '#5A1A2B', margin: '8px 0 4px', fontWeight: 400 }}>Anotar</h1>
      <p style={{ margin: '0 0 16px', color: '#6B4A52', fontSize: 15 }}>Vai direto pra sua lista de hoje.</p>
      <div style={{ background: '#FBF6EC', borderRadius: 22, padding: 18 }}>
        {clientes && (
          <CapturaRapida grande clientes={clientes} textoInicial={textoUrl} salvarSozinho={!!textoUrl}
            aoSalvar={() => { if (textoUrl) router.replace('/dashboard/anotar') }} />
        )}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
        <Link href="/dashboard" className="hm-chip" style={{ background: '#5A1A2B', color: '#F1E6D2', padding: '10px 18px', borderRadius: 999, textDecoration: 'none' }}>Ver o meu dia</Link>
        <Link href="/dashboard/kanban" style={{ background: '#E9DCC4', color: '#4A3A3F', padding: '10px 18px', borderRadius: 999, textDecoration: 'none' }}>Kanban</Link>
        <Link href="/dashboard/financeiro" style={{ background: '#E9DCC4', color: '#4A3A3F', padding: '10px 18px', borderRadius: 999, textDecoration: 'none' }}>Financeiro</Link>
      </div>
    </div>
  )
}

export default function AnotarPage() {
  return <Suspense><Anotar /></Suspense>
}

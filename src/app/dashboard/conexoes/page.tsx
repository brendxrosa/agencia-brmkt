'use client'

// Conexões: liga a plataforma às páginas/Instagrams que a Brenda gerencia e diz qual é de qual cliente.
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { apiFetch } from '@/lib/api'
import { Instagram, Link2, CheckCircle2, AlertCircle } from 'lucide-react'

type Conta = { id: string; cliente_id: string | null; fb_page_nome: string; ig_username: string | null; ig_user_id: string | null; atualizado_em: string }

export default function ConexoesPage() {
  return <Suspense><Conexoes /></Suspense>
}

function Conexoes() {
  const supabase = createClient()
  const msg = useSearchParams().get('msg')
  const [contas, setContas] = useState<Conta[]>([])
  const [clientes, setClientes] = useState<{ id: string; nome: string }[]>([])
  const [configurado, setConfigurado] = useState(true)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  async function carregar() {
    const [r, { data: c }] = await Promise.all([
      apiFetch('/api/meta/contas').then(r => r.json()),
      supabase.from('clientes').select('id, nome').eq('status', 'ativo').order('nome'),
    ])
    setContas(r.contas || []); setConfigurado(!!r.configurado); setErro(r.error ? `${r.error}${r.motivo ? ` (${r.motivo})` : ''}` : ''); setClientes(c || []); setCarregando(false)
  }
  useEffect(() => { carregar() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function ligar(id: string, cliente_id: string) {
    await apiFetch('/api/meta/contas', { method: 'POST', body: JSON.stringify({ id, cliente_id }) })
    carregar()
  }

  const comInstagram = contas.filter(c => c.ig_user_id)
  const semInstagram = contas.filter(c => !c.ig_user_id)

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-3xl text-vinho">Conexões</h1>
        <p className="text-sm text-gray-500 mt-1">Liga a plataforma ao Instagram das clientes, pra programar os posts daqui.</p>
      </div>

      {erro && <div className="rounded-xl bg-red-50 text-red-700 text-sm px-4 py-3">{erro}</div>}
      {msg && <div className="rounded-xl bg-lima/30 text-musgo text-sm px-4 py-3">{msg}</div>}

      <div className="rounded-2xl bg-white border border-gray-100 p-5 space-y-3">
        <p className="text-sm text-gray-700">Você entra com o seu Facebook (o mesmo do Business Suite) e escolhe as páginas das clientes. A plataforma só ganha permissão de <strong>publicar</strong>, nada mais.</p>
        {configurado ? (
          <a href="#" onClick={async e => { e.preventDefault(); const r = await apiFetch('/api/meta/conectar', { method: 'POST' }); const j = await r.json(); if (j.url) window.location.href = j.url; else alert(j.error || 'Não deu certo') }} className="inline-flex items-center gap-2 bg-vinho text-white text-sm font-medium px-4 py-2.5 rounded-xl hover:bg-vinho/90">
            <Link2 size={16} /> {contas.length ? 'Atualizar conexão com a Meta' : 'Conectar com a Meta'}
          </a>
        ) : (
          <p className="text-sm text-amber-700 flex gap-1.5"><AlertCircle size={16} className="shrink-0" /> Falta terminar o app da Meta. Assim que ele estiver pronto, esse botão aparece.</p>
        )}
      </div>

      {carregando ? <p className="text-sm text-gray-400">Carregando…</p> : (
        <>
          {comInstagram.length > 0 && (
            <div className="space-y-2">
              <h2 className="font-semibold text-vinho text-sm">Instagrams conectados</h2>
              {comInstagram.map(c => (
                <div key={c.id} className="rounded-2xl bg-white border border-gray-100 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Instagram size={18} className="text-vinho shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">@{c.ig_username}</p>
                      <p className="text-xs text-gray-400 truncate">Página: {c.fb_page_nome}</p>
                    </div>
                    {c.cliente_id && <CheckCircle2 size={16} className="text-musgo shrink-0" />}
                  </div>
                  <select className="input sm:w-56" value={c.cliente_id || ''} onChange={e => ligar(c.id, e.target.value)}>
                    <option value="">De qual cliente é?</option>
                    {clientes.map(cl => <option key={cl.id} value={cl.id}>{cl.nome}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
          {semInstagram.length > 0 && (
            <div className="space-y-1">
              <h2 className="font-semibold text-gray-500 text-sm">Páginas sem Instagram comercial ligado</h2>
              <p className="text-xs text-gray-400">Pra publicar, o Instagram precisa ser conta profissional e estar ligado a essa página do Facebook.</p>
              <ul className="text-sm text-gray-500 list-disc pl-5">{semInstagram.map(c => <li key={c.id}>{c.fb_page_nome}</li>)}</ul>
            </div>
          )}
          {!contas.length && configurado && <p className="text-sm text-gray-400">Nenhuma conta conectada ainda.</p>}
        </>
      )}
    </div>
  )
}

'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { clienteDoPortal } from '@/lib/portal'
import { cn, formatDate } from '@/lib/utils'
import { situacaoDoc, tipoDoc } from '@/lib/docs'
import PostModal from '@/components/PostModal'
import DocCliente from '@/components/docs/DocCliente'
import { CheckCircle, ChevronRight } from 'lucide-react'

const FORMATOS: Record<string, string> = { reels: 'Reels', carrossel: 'Carrossel', feed: 'Feed', stories: 'Stories', tiktok: 'TikTok' }
type Item = { tipo: 'post' | 'doc'; dado: any }

export default function ClienteAprovacoesPage() {
  const supabase = createClient()
  const [userId, setUserId] = useState('')
  const [userName, setUserName] = useState('')
  const [aba, setAba] = useState<'pendentes' | 'respondidos'>('pendentes')
  const [pendentes, setPendentes] = useState<Item[]>([])
  const [respondidos, setRespondidos] = useState<Item[]>([])
  const [aberto, setAberto] = useState<Item | null>(null)
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(true)

  const carregar = useCallback(async (): Promise<Item[]> => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setErro('Seu acesso expirou. Entre de novo no portal.'); return [] }
      const { data: perfil } = await supabase.from('profiles').select('cliente_id, nome, role').eq('id', user.id).single()
      const cid = clienteDoPortal(perfil)
      if (!cid) { setErro('Seu acesso ainda não está ligado a uma empresa. Fale com a agência.'); return [] }
      setUserId(user.id); setUserName(perfil?.nome || 'Cliente')
      const [p, d, hd, hp] = await Promise.all([
        supabase.from('posts').select('*').eq('cliente_id', cid).in('status_interno', ['aguardando_cliente', 'aprovacao_arte']).order('data_publicacao', { nullsFirst: false }),
        supabase.from('docs').select('*').eq('cliente_id', cid).eq('visivel_cliente', true).eq('status_aprovacao', 'aguardando').order('updated_at'),
        supabase.from('docs').select('*').eq('cliente_id', cid).eq('visivel_cliente', true).in('status_aprovacao', ['aprovado', 'reprovado']).order('data_aprovacao', { ascending: false, nullsFirst: false }).limit(50),
        supabase.from('posts').select('*').eq('cliente_id', cid).in('status_cliente', ['aprovado', 'reprovado']).order('data_aprovacao', { ascending: false, nullsFirst: false }).limit(50),
      ])
      if (p.error || d.error) setErro('Não consegui carregar tudo. Atualize a página.')
      const assinados: Item[] = (d.data || []).filter(x => situacaoDoc(x) === 'assinar').map(x => ({ tipo: 'doc', dado: x }))
      const docs: Item[] = (d.data || []).filter(x => situacaoDoc(x) === 'esperando').map(x => ({ tipo: 'doc', dado: x }))
      const posts: Item[] = (p.data || []).map(x => ({ tipo: 'post', dado: x }))
      const novos = [...docs, ...posts]
      const idsPendentes = new Set(novos.map(i => i.dado.id))
      const quando = (i: Item) => String(i.dado.data_aprovacao || i.dado.updated_at || i.dado.created_at)
      const feitos: Item[] = [...assinados, ...(hd.data || []).map(x => ({ tipo: 'doc' as const, dado: x })), ...(hp.data || []).map(x => ({ tipo: 'post' as const, dado: x }))]
        .filter(i => !idsPendentes.has(i.dado.id)).sort((a, b) => quando(b).localeCompare(quando(a)))
      setPendentes(novos); setRespondidos(feitos)
      const alvo = new URLSearchParams(window.location.search).get('item')
      if (alvo) {
        const achado = [...novos, ...feitos].find(i => i.dado.id === alvo)
        if (achado) setAberto(achado)
        window.history.replaceState(null, '', window.location.pathname)
      }
      return novos
    } finally { setLoading(false) }
  }, [])
  useEffect(() => { carregar() }, [carregar])

  async function respondido(aprovado: boolean) {
    setAberto(null)
    const restam = (await carregar()).length
    setAviso((aprovado ? (aberto?.dado.pede_assinatura ? 'Assinado, obrigada! A agência já foi avisada. ' : 'Aprovado, obrigada! ') : 'Pedido de ajuste enviado. A gente te avisa quando a nova versão chegar. ')
      + (restam ? `Falta${restam > 1 ? 'm' : ''} ${restam}.` : 'Era o último, tudo em dia por aqui 🎉'))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function linha(i: Item) {
    const x = i.dado
    const pendente = pendentes.includes(i)
    const ok = (i.tipo === 'doc' ? x.status_aprovacao : x.status_cliente) === 'aprovado' || (i.tipo === 'doc' && situacaoDoc(x) === 'assinar')
    const oQue = i.tipo === 'doc' ? tipoDoc(x.tipo).label : FORMATOS[x.tipo] || 'Post'
    const pedido = i.tipo === 'doc' ? (x.pede_assinatura ? 'Ler e assinar' : 'Ler e aprovar') : x.status_interno === 'aprovacao_arte' ? 'Aprovar a arte final' : 'Aprovar o texto'
    const data = i.tipo === 'post' && x.data_publicacao ? ' · previsto pra ' + formatDate(String(x.data_publicacao).slice(0, 10), 'dd/MM') : ''
    const capa = i.tipo === 'post' ? [...(x.midias_urls || []), x.link_midia].find((u: string) => u && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u)) : null
    return (
      <button key={x.id} onClick={() => { setAviso(''); setAberto(i) }} className="card w-full text-left flex items-center gap-4 hover:shadow-card-hover transition-all">
        {capa && <img src={capa} alt="" className="w-14 h-14 rounded-xl object-cover flex-shrink-0 bg-creme" />}
        <span className="flex-1 min-w-0">
          <span className="block font-semibold text-gray-800 break-words">{x.titulo}</span>
          <span className="block text-[13px] text-gray-600 mt-0.5">{oQue}{pendente ? ' · ' + pedido + data : x.data_aprovacao ? ' · ' + formatDate(x.data_aprovacao, 'dd/MM/yyyy') : ''}</span>
          {!pendente && <span className={cn('badge text-xs mt-2 inline-block', ok ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800')}>{ok ? (i.tipo === 'doc' && x.pede_assinatura ? 'Você assinou' : 'Você aprovou') : 'Você pediu ajuste'}</span>}
        </span>
        {pendente ? <span className="btn-primary text-sm py-2 px-4 flex-shrink-0">Ver</span> : <ChevronRight size={18} className="text-gray-400 flex-shrink-0" />}
      </button>
    )
  }

  const lista = aba === 'pendentes' ? pendentes : respondidos
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Aprovações</h1>
        <p className="text-gray-600 text-sm mt-1">{loading ? 'Carregando...' : pendentes.length ? 'Abra, dê uma olhada e escolha: aprovar ou pedir ajuste.' : 'Nada esperando você agora.'}</p>
      </div>
      {aviso && <p className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm" role="status">{aviso}</p>}
      {erro && <p className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm" role="alert">{erro}</p>}

      <div className="flex gap-1 bg-creme rounded-xl p-1">
        {([['pendentes', 'Pra aprovar', pendentes.length], ['respondidos', 'Já respondidos', 0]] as const).map(([k, t, n]) => (
          <button key={k} onClick={() => setAba(k)} aria-pressed={aba === k}
            className={cn('flex-1 py-2.5 rounded-lg text-sm font-medium transition-all', aba === k ? 'bg-white shadow-card text-vinho' : 'text-gray-600')}>
            {t}{n > 0 && <span className="ml-2 badge bg-orange-100 text-orange-800 text-xs">{n}</span>}
          </button>
        ))}
      </div>

      {loading ? <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="card h-20 animate-pulse bg-creme" />)}</div>
        : lista.length ? <div className="space-y-3">{lista.map(linha)}</div>
        : !erro && (
          <div className="card text-center py-14">
            <CheckCircle size={36} className="mx-auto mb-3 text-gray-300" />
            <p className="text-gray-600">{aba === 'pendentes' ? 'Tudo aprovado por aqui 🎉' : 'O que você responder fica guardado aqui.'}</p>
          </div>
        )}

      {aberto?.tipo === 'doc' && <DocCliente doc={aberto.dado} onClose={() => setAberto(null)} onRespondido={respondido} />}
      {aberto?.tipo === 'post' && <PostModal post={aberto.dado} userId={userId} userName={userName} onClose={() => setAberto(null)} onAtualizado={respondido} />}
    </div>
  )
}

'use client'

// Caixinha de programação do post (só para a agência): programar, cancelar, publicar agora e ver o resultado.
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { CalendarClock, CheckCircle2, AlertCircle, Loader2, ExternalLink, Send } from 'lucide-react'

function quandoFmt(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Bahia', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function ProgramarPost({ post: postInicial, onAtualizado }: { post: any; onAtualizado: () => void }) {
  const [post, setPost] = useState<any>(postInicial)
  async function recarregar() {
    const { data } = await createClient().from('posts').select('*').eq('id', post.id).single()
    if (data) setPost(data)
    onAtualizado()
  }
  const [carregando, setCarregando] = useState<string | null>(null)
  const [problemas, setProblemas] = useState<string[]>([])
  const status: string | null = post.publicacao_status || null
  const podeProgramar = ['aprovado', 'agendado'].includes(post.status_interno) || status === 'falhou' || status === 'cancelado'

  async function chamar(acao: 'programar' | 'cancelar') {
    setCarregando(acao); setProblemas([])
    const r = await fetch('/api/publicar/programar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ post_id: post.id, acao }) })
    const j = await r.json().catch(() => ({}))
    setCarregando(null)
    if (!r.ok) return setProblemas(j.problemas || [j.error || 'Não deu certo, tente de novo.'])
    recarregar()
  }

  async function publicarAgora() {
    if (!confirm('Publicar esse post agora no Instagram?')) return
    setCarregando('agora'); setProblemas([])
    // Programa pra já e chama o robô só pra este post
    const r = await fetch('/api/publicar/programar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ post_id: post.id, acao: 'agora' }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { setCarregando(null); return setProblemas(j.problemas || [j.error || 'Não deu certo.']) }
    await fetch(`/api/publicar/rodar?post_id=${post.id}`)
    setCarregando(null)
    recarregar()
  }

  if (!podeProgramar && !status) return null

  return (
    <div className="rounded-2xl border border-gray-100 bg-creme/60 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <CalendarClock size={16} className="text-vinho" />
        <p className="font-semibold text-sm text-vinho">Publicação no Instagram</p>
      </div>

      {status === 'agendado' && post.agendado_para && (
        <p className="text-sm text-gray-700 flex items-center gap-1.5"><CheckCircle2 size={15} className="text-musgo" />
          Programado para <strong>{quandoFmt(post.agendado_para)}</strong>
          {post.publicacao_erro && <span className="text-xs text-amber-700"> · tentativa anterior falhou, vou tentar de novo</span>}
        </p>
      )}
      {status === 'publicando' && <p className="text-sm text-gray-700 flex items-center gap-1.5"><Loader2 size={15} className="animate-spin" /> Publicando… (vídeo pode levar alguns minutos)</p>}
      {status === 'publicado' && (
        <p className="text-sm text-gray-700 flex flex-wrap items-center gap-1.5"><CheckCircle2 size={15} className="text-musgo" />
          Publicado {post.publicado_em ? `em ${quandoFmt(post.publicado_em)}` : ''}
          {post.publicado_link && <a href={post.publicado_link} target="_blank" rel="noopener noreferrer" className="text-vinho underline inline-flex items-center gap-1">ver no Instagram <ExternalLink size={12} /></a>}
        </p>
      )}
      {status === 'falhou' && (
        <p className="text-sm text-red-700 flex gap-1.5"><AlertCircle size={15} className="shrink-0 mt-0.5" /> Não publicou: {post.publicacao_erro || 'erro desconhecido'}</p>
      )}

      {problemas.length > 0 && (
        <ul className="space-y-1">
          {problemas.map((p, i) => <li key={i} className="text-xs text-red-700 flex gap-1"><AlertCircle size={13} className="shrink-0 mt-0.5" />{p}</li>)}
        </ul>
      )}

      {status !== 'publicado' && status !== 'publicando' && (
        <div className="flex flex-wrap gap-2">
          {status === 'agendado' ? (
            <button onClick={() => chamar('cancelar')} disabled={!!carregando} className="btn-ghost text-sm px-3 py-2 rounded-xl border border-gray-200">
              {carregando === 'cancelar' ? 'Cancelando…' : 'Cancelar programação'}
            </button>
          ) : (
            <button onClick={() => chamar('programar')} disabled={!!carregando} className="bg-vinho text-white text-sm font-medium px-4 py-2 rounded-xl hover:bg-vinho/90 flex items-center gap-1.5">
              <CalendarClock size={15} /> {carregando === 'programar' ? 'Conferindo…' : status === 'falhou' ? 'Programar de novo' : 'Programar'}
            </button>
          )}
          <button onClick={publicarAgora} disabled={!!carregando} className="text-sm px-3 py-2 rounded-xl border border-vinho/30 text-vinho flex items-center gap-1.5">
            <Send size={14} /> {carregando === 'agora' ? 'Publicando…' : 'Publicar agora'}
          </button>
        </div>
      )}
      {!status && <p className="text-xs text-gray-500">Usa a data, o horário, a arte e a legenda do post. Antes de programar, eu confiro se está tudo certo.</p>}
    </div>
  )
}

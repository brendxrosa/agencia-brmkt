'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn, formatDate, STATUS_POST_LABELS, STATUS_POST_CORES, ETIQUETA_LABELS, ETIQUETA_CORES } from '@/lib/utils'
import { X, Paperclip, Tag, ExternalLink } from 'lucide-react'
import Conversa, { quemSou } from '@/components/Conversa'
import ResponderAprovacao from '@/components/ResponderAprovacao'
import AnexosPost, { ehVideo } from '@/components/posts/AnexosPost'
import ProgramarPost from '@/components/posts/ProgramarPost'

const PEDIDOS_AJUSTE = [
  { key: 'ajuste_copy', label: 'Texto' },
  { key: 'ajuste_arte', label: 'Arte' },
  { key: 'ajuste_roteiro', label: 'Roteiro' },
  { key: 'ajuste_data', label: 'Data' },
  { key: 'reprovado', label: 'Refazer tudo' },
]

const isImage = (url: string) => /\.(png|jpg|jpeg|gif|webp)(\?|$)/i.test(url)
const isVideo = (url: string) => /\.(mp4|mov|m4v|webm)(\?|$)/i.test(url)

interface Props {
  post: any
  userId: string
  userName: string
  role?: 'admin' | 'cliente'
  onClose: () => void
  onAtualizado: (aprovado: boolean) => void
}

export default function PostModal({ post, userId, userName, role = 'cliente', onClose, onAtualizado }: Props) {
  const supabase = createClient()
  const etiquetaSelecionada: string = post.etiqueta_cliente || ''
  const [modoEditar, setModoEditar] = useState(false)
  const [formEdit, setFormEdit] = useState({
    titulo: post.titulo || '',
    copy: post.copy || '',
    legenda: post.legenda || '',
    direcionamento: post.direcionamento || '',
    data_publicacao: post.data_publicacao || '',
    hora_publicacao: (post.hora_publicacao || '').slice(0, 5),
    tipo: post.tipo || 'feed',
    midias_urls: (post.midias_urls || []) as string[],
  })
  const [salvandoEdit, setSalvandoEdit] = useState(false)

  async function salvarEdicao() {
    setSalvandoEdit(true)
    const m = formEdit.midias_urls
    const { error } = await supabase.from('posts').update({
      ...formEdit,
      data_publicacao: formEdit.data_publicacao || null,
      hora_publicacao: formEdit.hora_publicacao || null,
      link_midia: m[0] || post.link_midia || null,
      tipo_midia: m[0] ? (ehVideo(m[0]) ? 'video' : 'imagem') : post.tipo_midia,
    }).eq('id', post.id)
    setSalvandoEdit(false)
    if (error) return alert('Não salvou: ' + error.message)
    setModoEditar(false)
    onAtualizado(false)
  }

  // Resposta da cliente. Aprovar o texto (etapa 1) manda pra arte; aprovar a arte (etapa 2) fecha.
  async function responder(etiqueta: string, motivo: string) {
    const aprovado = etiqueta === 'aprovado'
    const arte = post.status_interno === 'aprovacao_arte'
    const autor = await quemSou()
    const { data, error } = await supabase.from('posts').update({
      etiqueta_cliente: etiqueta,
      status_cliente: aprovado ? (arte ? 'aprovado' : 'pendente') : 'reprovado',
      status_interno: aprovado ? (arte ? 'aprovado' : 'aprovacao_arte') : 'alteracao',
      data_aprovacao: new Date().toISOString(),
    }).eq('id', post.id).eq('status_interno', post.status_interno).select('id')
    if (error) throw new Error('Não consegui salvar sua resposta. Tente de novo.')
    if (!data?.length) throw new Error('Esse post mudou agora há pouco. Feche e abra de novo pra ver a versão atual.')
    const { error: erroTexto } = await supabase.from('aprovacao_comentarios').insert({
      doc_id: post.id, ...autor, autor_role: role,
      conteudo: aprovado ? (arte ? '✅ Arte aprovada.' : '✅ Texto aprovado.') : `🏷️ ${ETIQUETA_LABELS[etiqueta] || etiqueta}\n${motivo}`,
    })
    if (erroTexto && !aprovado) alert('O pedido de ajuste foi, mas o texto não. Escreva o motivo na conversa do post, por favor.')
    onAtualizado(aprovado)
  }

  const aguardando = ['aguardando_cliente', 'aprovacao_arte'].includes(post.status_interno)
  const isAprovacaoArte = post.status_interno === 'aprovacao_arte'
  const concluido = post.status_interno === 'concluido'
  const midia = post.link_midia

  return (
    <div className="!m-0 fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className={cn('relative bg-white rounded-3xl shadow-modal w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slide-up', concluido && 'opacity-80')}>
        <div className="p-6 space-y-4">

          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className={cn('font-semibold text-gray-800 leading-tight', concluido && 'text-gray-400')}>{post.titulo}</p>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="badge bg-gray-100 text-gray-500 text-xs capitalize">{post.tipo}</span>
                <span className={cn('badge text-xs', STATUS_POST_CORES[post.status_interno])}>
                  {STATUS_POST_LABELS[post.status_interno]}
                </span>
                {post.status_interno === 'aguardando_cliente' && (
                  <span className="badge bg-orange-50 text-orange-600 text-xs border border-orange-200">Etapa 1 de 2 · Conteúdo</span>
                )}
                {post.status_interno === 'aprovacao_arte' && (
                  <span className="badge bg-violet-50 text-violet-600 text-xs border border-violet-200">Etapa 2 de 2 · Arte</span>
                )}
                {post.data_publicacao && <span className="text-xs text-gray-400">📅 {formatDate(post.data_publicacao)}{post.hora_publicacao ? ` · ${String(post.hora_publicacao).slice(0, 5)}` : ''}</span>}
                {etiquetaSelecionada && ETIQUETA_LABELS[etiquetaSelecionada] && (
                  <span className={cn('badge text-xs flex items-center gap-1', ETIQUETA_CORES[etiquetaSelecionada])}>
                    <Tag size={9} /> {ETIQUETA_LABELS[etiquetaSelecionada]}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              {role === 'admin' && !modoEditar && (
                <button onClick={() => setModoEditar(true)} className="btn-ghost p-1.5 text-xs flex items-center gap-1">
                  ✏️ Editar
                </button>
              )}
              {role === 'admin' && modoEditar && (
                <button onClick={salvarEdicao} disabled={salvandoEdit} className="btn-primary py-1 px-3 text-xs">
                  {salvandoEdit ? 'Salvando...' : '💾 Salvar'}
                </button>
              )}
              {modoEditar && (
                <button onClick={() => setModoEditar(false)} className="btn-ghost p-1.5 text-xs">Cancelar</button>
              )}
              <button onClick={onClose} className="btn-ghost p-1.5"><X size={18} /></button>
            </div>
          </div>

          {/* Conteúdo */}
          {modoEditar ? (
            <div className="space-y-3">
              <div>
                <label className="label">Título</label>
                <input className="input" value={formEdit.titulo} onChange={e => setFormEdit(f => ({...f, titulo: e.target.value}))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Tipo</label>
                  <select className="input" value={formEdit.tipo} onChange={e => setFormEdit(f => ({...f, tipo: e.target.value}))}>
                    <option value="reels">Reels</option>
                    <option value="carrossel">Carrossel</option>
                    <option value="feed">Feed</option>
                    <option value="stories">Stories</option>
                    <option value="tiktok">TikTok</option>
                  </select>
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <div>
                    <label className="label">Data</label>
                    <input className="input" type="date" value={formEdit.data_publicacao} onChange={e => setFormEdit(f => ({...f, data_publicacao: e.target.value}))} />
                  </div>
                  <div>
                    <label className="label">Horário</label>
                    <input className="input w-[7.5rem]" type="time" value={formEdit.hora_publicacao} onChange={e => setFormEdit(f => ({...f, hora_publicacao: e.target.value}))} />
                  </div>
                </div>
              </div>
              <AnexosPost urls={formEdit.midias_urls} tipo={formEdit.tipo} onChange={urls => setFormEdit(f => ({ ...f, midias_urls: urls }))} />
              <div>
                <label className="label">Copy / Roteiro</label>
                <textarea className="input resize-none" rows={4} value={formEdit.copy} onChange={e => setFormEdit(f => ({...f, copy: e.target.value}))} />
              </div>
              <div>
                <label className="label">Legenda</label>
                <textarea className="input resize-none" rows={3} value={formEdit.legenda} onChange={e => setFormEdit(f => ({...f, legenda: e.target.value}))} />
              </div>
              <div>
                <label className="label">Direcionamento</label>
                <textarea className="input resize-none" rows={2} value={formEdit.direcionamento} onChange={e => setFormEdit(f => ({...f, direcionamento: e.target.value}))} />
              </div>
            </div>
          ) : (
            <>
          {post.tema && <div><p className="label">Tema</p><p className="text-sm text-gray-700">{post.tema}</p></div>}
          {post.abordagem && <div><p className="label">Abordagem</p><p className="text-sm text-gray-600">{post.abordagem}</p></div>}
          {post.copy && (
            <div className="bg-creme rounded-xl p-3">
              <p className="label mb-1">Copy / Roteiro</p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{post.copy}</p>
            </div>
          )}
          {post.legenda && (
            <div className="bg-creme rounded-xl p-3">
              <p className="label mb-1">Legenda</p>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{post.legenda}</p>
            </div>
          )}
          {post.direcionamento && <div><p className="label">Direcionamento</p><p className="text-sm text-gray-500 italic">{post.direcionamento}</p></div>}
            </>
          )}

          {/* Link externo */}
          {post.link_externo && (
            <div>
              <p className="label mb-1">Link</p>
              <a href={post.link_externo} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-100 rounded-xl hover:bg-creme text-sm text-vinho truncate">
                <ExternalLink size={15} /> {post.link_externo}
              </a>
            </div>
          )}

          {role === 'admin' && !modoEditar && <ProgramarPost key={post.id} post={post} onAtualizado={() => onAtualizado(false)} />}

          {/* Galeria de arquivos */}
          {!modoEditar && (post.midias_urls || []).length > 0 && (
            <div>
              <p className="label mb-1.5">Arte / Arquivos</p>
              <div className={(post.midias_urls || []).length === 1 ? 'flex flex-col gap-2' : 'grid grid-cols-2 gap-2'}>
                {(post.midias_urls as string[]).map((url: string, i: number) => (
                  <div key={i} className="rounded-xl overflow-hidden border border-gray-100 bg-gray-50">
                    {isImage(url) ? (
                      <img src={url} alt={`Arte ${i+1}`} className="w-full max-h-64 object-contain" />
                    ) : isVideo(url) ? (
                      <video src={url} controls className="w-full max-h-64" />
                    ) : (
                      <a href={url} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2 p-3 text-sm text-vinho hover:underline">
                        <Paperclip size={14} /> Arquivo {i + 1}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Fallback link_midia */}
          {midia && !(post.midias_urls || []).length && !post.link_externo && (
            <div>
              <p className="label mb-1.5">Arte / Arquivo</p>
              {isImage(midia) ? (
                <img src={midia} alt="Arte" className="w-full max-h-64 object-contain rounded-xl border border-gray-100 bg-gray-50" />
              ) : isVideo(midia) ? (
                <video src={midia} controls className="w-full max-h-64 rounded-xl" />
              ) : (
                <a href={midia} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-vinho hover:underline">
                  <Paperclip size={14} /> Ver arquivo
                </a>
              )}
            </div>
          )}

          {/* Resposta da cliente */}
          {aguardando && role === 'cliente' && (
            <div className="pt-4 border-t border-gray-100">
              <ResponderAprovacao textoAprovar={isAprovacaoArte ? 'Aprovar arte' : 'Aprovar texto'} opcoes={PEDIDOS_AJUSTE}
                onAprovar={() => responder('aprovado', '')} onAjuste={(motivo, opcao) => responder(opcao, motivo)} />
            </div>
          )}

          <div className="pt-4 border-t border-gray-100"><Conversa itemId={post.id} papel={role} /></div>
        </div>
      </div>
    </div>
  )
}

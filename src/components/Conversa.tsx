'use client'
import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { ehImagem, enviarArquivo, nomeDoArquivo } from '@/lib/arquivos'
import { format, parseISO } from 'date-fns'
import { Paperclip, Send, X } from 'lucide-react'

// Conversa de um post ou documento, igual pra agência e pra cliente. "versao" muda pra recarregar.
export default function Conversa({ itemId, papel, versao = 0 }: { itemId: string; papel: 'admin' | 'cliente'; versao?: number }) {
  const supabase = createClient()
  const [lista, setLista] = useState<any[] | null>(null)
  const [texto, setTexto] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const fim = useRef<HTMLDivElement>(null)

  async function carregar() {
    const { data, error } = await supabase.from('aprovacao_comentarios').select('*').eq('doc_id', itemId).order('created_at')
    if (error) setErro('Não consegui carregar a conversa. Atualize a página.')
    setLista(data || [])
  }
  useEffect(() => { carregar() }, [itemId, versao])
  useEffect(() => { fim.current?.parentElement?.scrollTo({ top: 1e6 }) }, [lista])

  async function enviar() {
    if (enviando || (!texto.trim() && !arquivo)) return
    setEnviando(true); setErro('')
    try {
      const url = arquivo ? await enviarArquivo(arquivo, 'comentarios') : null
      const autor = await quemSou()
      const { error } = await supabase.from('aprovacao_comentarios').insert({
        doc_id: itemId, ...autor, autor_role: papel, conteudo: texto.trim() || null, arquivo_url: url,
      })
      if (error) throw new Error('A mensagem não foi. Tente de novo.')
      setTexto(''); setArquivo(null)
      await carregar()
    } catch (e: any) { setErro(e.message) }
    setEnviando(false)
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-gray-700">Conversa</p>
      {lista?.length === 0 && <p className="text-sm text-gray-500">{papel === 'cliente' ? 'Ficou com dúvida? Escreve aqui que a gente responde.' : 'Ninguém comentou ainda.'}</p>}
      {!!lista?.length && (
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
          {lista.map(c => {
            const meu = c.autor_role === papel
            return (
              <div key={c.id} className={cn('flex flex-col', meu ? 'items-end' : 'items-start')}>
                <div className={cn('max-w-[85%] rounded-2xl px-3.5 py-2 text-sm', meu ? 'bg-vinho text-white rounded-tr-sm' : 'bg-creme text-gray-800 rounded-tl-sm')}>
                  {c.conteudo && <p className="whitespace-pre-wrap break-words">{c.conteudo}</p>}
                  {c.arquivo_url && (
                    <a href={c.arquivo_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs mt-1 underline break-all">
                      {ehImagem(c.arquivo_url) ? <img src={c.arquivo_url} alt="Anexo" className="max-h-40 rounded-lg" /> : <><Paperclip size={12} className="flex-shrink-0" /> {nomeDoArquivo(c.arquivo_url)}</>}
                    </a>
                  )}
                </div>
                <p className="text-xs text-gray-500 px-1 mt-0.5">{c.autor_role === 'cliente' ? c.autor_nome || 'Cliente' : 'Agência'} · {format(parseISO(c.created_at), "dd/MM 'às' HH:mm")}</p>
              </div>
            )
          })}
          <div ref={fim} />
        </div>
      )}
      {arquivo && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs text-emerald-800">
          <Paperclip size={13} /> <span className="flex-1 truncate">{arquivo.name}</span>
          <button onClick={() => setArquivo(null)} aria-label="Tirar anexo"><X size={14} /></button>
        </div>
      )}
      <div className="flex gap-2 items-center">
        <input className="input flex-1 text-sm" value={texto} onChange={e => setTexto(e.target.value)} aria-label="Escrever mensagem"
          onKeyDown={e => e.key === 'Enter' && enviar()} placeholder={papel === 'cliente' ? 'Escreva pra agência...' : 'Responder a cliente...'} />
        <label className="btn-ghost p-2.5 cursor-pointer" title="Anexar arquivo">
          <Paperclip size={16} /><input type="file" className="hidden" aria-label="Anexar arquivo" onChange={e => { setArquivo(e.target.files?.[0] || null); e.target.value = '' }} />
        </label>
        <button onClick={enviar} disabled={enviando || (!texto.trim() && !arquivo)} className="btn-primary p-2.5 disabled:opacity-40" aria-label="Enviar"><Send size={16} /></button>
      </div>
      {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}
    </div>
  )
}

export async function quemSou() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Seu acesso expirou. Entre de novo no portal.')
  const { data } = await supabase.from('profiles').select('nome').eq('id', user.id).maybeSingle()
  return { autor_id: user.id, autor_nome: data?.nome || 'Portal' }
}

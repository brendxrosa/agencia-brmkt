'use client'

// Espaço de anexar arte do post: foto única, carrossel (várias fotos e vídeos) ou vídeo.
// As fotos são convertidas para JPEG, que é o formato que o Instagram aceita na publicação.
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ArrowLeft, ArrowRight, FileText, Upload, X, AlertCircle } from 'lucide-react'

const BUCKET = 'docs'
const PASTA = 'midias'
const LIMITE_MB = 50 // limite por arquivo do plano gratuito da Supabase
const LADO_MAX = 2160 // px; acima disso a foto é reduzida (o Instagram não usa mais que isso)

export const LIMITES_POR_TIPO: Record<string, { max: number; dica: string }> = {
  carrossel: { max: 10, dica: 'Carrossel: até 10 fotos ou vídeos, na ordem em que vão aparecer.' },
  feed: { max: 1, dica: 'Feed: 1 foto.' },
  reels: { max: 1, dica: 'Reels: 1 vídeo vertical (9:16). A música precisa já estar no vídeo.' },
  stories: { max: 1, dica: 'Stories: 1 foto ou vídeo vertical.' },
  tiktok: { max: 1, dica: 'TikTok: 1 vídeo vertical.' },
}

export const ehVideo = (url: string) => /\.(mp4|mov|m4v|webm)(\?|$)/i.test(url)
const ehDoc = (url: string) => /\.(pdf|docx?)(\?|$)/i.test(url)

// Converte qualquer foto para JPEG e reduz se for gigante. JPEG já pequeno passa direto.
async function prepararFoto(file: File): Promise<File> {
  if (file.type === 'image/jpeg' && file.size < 8 * 1024 * 1024) return file
  const bitmap = await createImageBitmap(file)
  const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * escala)
  canvas.height = Math.round(bitmap.height * escala)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff' // PNG transparente vira fundo branco, não preto
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob: Blob = await new Promise(res => canvas.toBlob(b => res(b!), 'image/jpeg', 0.92))
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
}

export default function AnexosPost({ urls, onChange, tipo }: {
  urls: string[]
  onChange: (urls: string[]) => void
  tipo?: string
}) {
  const supabase = createClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [progresso, setProgresso] = useState<{ atual: number; total: number } | null>(null)
  const [avisos, setAvisos] = useState<string[]>([])
  const regra = LIMITES_POR_TIPO[tipo || ''] || null

  async function enviar(lista: FileList | null) {
    if (!lista || lista.length === 0) return
    const arquivos = Array.from(lista)
    const novos: string[] = []
    const erros: string[] = []
    setAvisos([])
    for (let i = 0; i < arquivos.length; i++) {
      setProgresso({ atual: i + 1, total: arquivos.length })
      let f = arquivos[i]
      try {
        if (f.type.startsWith('image/')) f = await prepararFoto(f)
      } catch {
        erros.push(`${f.name}: não consegui ler essa foto (formato HEIC? exporte como JPG).`)
        continue
      }
      if (f.size > LIMITE_MB * 1024 * 1024) {
        erros.push(`${f.name}: tem ${(f.size / 1024 / 1024).toFixed(0)} MB, o limite é ${LIMITE_MB} MB. Exporte o vídeo mais leve.`)
        continue
      }
      const ext = (f.name.split('.').pop() || 'bin').toLowerCase()
      const caminho = `${PASTA}/post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
      const { error } = await supabase.storage.from(BUCKET).upload(caminho, f, { contentType: f.type || undefined })
      if (error) { erros.push(`${f.name}: falhou ao enviar (${error.message}).`); continue }
      novos.push(supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl)
    }
    setProgresso(null)
    if (novos.length) onChange([...urls, ...novos])
    setAvisos(erros)
    if (inputRef.current) inputRef.current.value = ''
  }

  function mover(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= urls.length) return
    const nova = [...urls]
    ;[nova[i], nova[j]] = [nova[j], nova[i]]
    onChange(nova)
  }

  const passou = regra && urls.length > regra.max

  return (
    <div>
      <label className="label flex items-center gap-1.5"><Upload size={13} /> Arte do post</label>
      {regra && <p className="text-xs text-gray-500 mb-2">{regra.dica}</p>}

      {urls.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-2">
          {urls.map((url, i) => (
            <div key={url + i} className="relative aspect-[4/5] rounded-xl overflow-hidden border border-gray-100 bg-gray-50">
              {ehVideo(url) ? (
                <video src={url + '#t=0.1'} className="w-full h-full object-cover" muted playsInline preload="metadata" />
              ) : ehDoc(url) ? (
                <div className="w-full h-full flex items-center justify-center"><FileText size={24} className="text-gray-400" /></div>
              ) : url.includes('supabase.co') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url) ? (
                <img src={url} alt={`Arte ${i + 1}`} className="w-full h-full object-cover" />
              ) : (
                <a href={url} target="_blank" rel="noopener noreferrer" className="w-full h-full flex items-center justify-center p-2 text-[10px] text-gray-500 break-all text-center">link externo</a>
              )}
              <span className="absolute top-1 left-1 text-[11px] font-semibold bg-black/60 text-white rounded-md px-1.5">{i + 1}{ehVideo(url) ? ' · vídeo' : ''}</span>
              {/* Botões sempre visíveis: no celular não existe "passar o mouse" */}
              <button type="button" aria-label="Remover" onClick={() => onChange(urls.filter((_, k) => k !== i))}
                className="absolute top-1 right-1 w-7 h-7 bg-white/90 text-vinho rounded-full flex items-center justify-center shadow">
                <X size={14} />
              </button>
              {urls.length > 1 && (
                <div className="absolute bottom-1 inset-x-1 flex justify-between">
                  <button type="button" aria-label="Mover para antes" disabled={i === 0} onClick={() => mover(i, -1)}
                    className="w-7 h-7 bg-white/90 rounded-full flex items-center justify-center shadow disabled:opacity-0"><ArrowLeft size={14} /></button>
                  <button type="button" aria-label="Mover para depois" disabled={i === urls.length - 1} onClick={() => mover(i, 1)}
                    className="w-7 h-7 bg-white/90 rounded-full flex items-center justify-center shadow disabled:opacity-0"><ArrowRight size={14} /></button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {passou && (
        <p className="text-xs text-amber-700 flex items-center gap-1 mb-2"><AlertCircle size={13} />
          {tipo === 'carrossel' ? 'O Instagram aceita no máximo 10 itens no carrossel.' : `Esse formato leva só ${regra!.max} arquivo. Mude pra Carrossel se forem vários.`}
        </p>
      )}

      <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-vinho/40 hover:bg-rosa-pale/10 transition-all">
        {progresso
          ? <div className="w-4 h-4 border-2 border-vinho/30 border-t-vinho rounded-full animate-spin" />
          : <Upload size={16} className="text-gray-400" />}
        <span className="text-sm text-gray-500">
          {progresso
            ? `Enviando ${progresso.atual} de ${progresso.total}...`
            : urls.length ? 'Adicionar mais arquivos' : 'Escolher fotos ou vídeo (pode marcar vários)'}
        </span>
        <input ref={inputRef} type="file" multiple accept="image/*,video/*,.pdf,.doc,.docx" className="hidden"
          disabled={!!progresso} onChange={e => enviar(e.target.files)} />
      </label>

      {avisos.length > 0 && (
        <ul className="mt-2 space-y-1">
          {avisos.map((a, i) => <li key={i} className="text-xs text-red-600 flex gap-1"><AlertCircle size={13} className="shrink-0 mt-0.5" />{a}</li>)}
        </ul>
      )}
    </div>
  )
}

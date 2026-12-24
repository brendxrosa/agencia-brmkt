'use client'
// Calendário de conteúdo do portal: mensal, semanal ou lista.
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {
  addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format,
  isSameMonth, parseISO, startOfMonth, startOfWeek,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { cn } from '@/lib/utils'

export const PRECISA_CLIENTE = ['aguardando_cliente', 'aprovacao_arte']
const TIPO: Record<string, string> = { feed: 'Feed', carrossel: 'Carrossel', reels: 'Reels', stories: 'Stories', tiktok: 'TikTok' }
const CURTO: Record<string, string> = { feed: 'Feed', carrossel: 'Carr.', reels: 'Reels', stories: 'Story', tiktok: 'TikTok' }
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

// Status nas palavras da cliente, sem as etapas internas da agência
export function statusPraCliente(p: any): { texto: string; classe: string } {
  const s = p.status_interno
  if (['publicado', 'postado', 'concluido'].includes(s)) return { texto: 'Publicado', classe: 'bg-[#D7E9C5] text-[#2E5314]' }
  if (s === 'agendado') return { texto: 'Agendado', classe: 'bg-[#D7E9C5] text-[#2E5314]' }
  if (s === 'aprovado') return { texto: 'Aprovado', classe: 'bg-[#D7E9C5] text-[#2E5314]' }
  if (PRECISA_CLIENTE.includes(s)) return { texto: 'Esperando você', classe: 'bg-[#F6E7A8] text-[#5E4B00]' }
  if (['alteracao', 'reprovado'].includes(s)) return { texto: 'Em ajuste', classe: 'bg-rosa-pale text-vinho' }
  return { texto: 'Em produção', classe: 'bg-creme text-vinho-dark' }
}

const iso = (d: Date) => format(d, 'yyyy-MM-dd')
const diaDe = (p: any) => String(p.data_publicacao || '').slice(0, 10)

export default function CalendarioConteudo({ posts, onSelect, visao = 'cliente' }: { posts: any[]; onSelect: (p: any) => void; visao?: 'cliente' | 'agencia' }) {
  // Mesmas cores pros dois lados; só muda de quem é a vez
  const status = (p: any) => {
    const st = statusPraCliente(p)
    return visao === 'agencia' && st.texto === 'Esperando você' ? { ...st, texto: 'Com a cliente' } : st
  }
  const [ver, setVer] = useState<'mes' | 'semana' | 'lista'>('mes')
  const [ref, setRef] = useState(new Date())
  const hoje = iso(new Date())

  const inicio = ver === 'semana' ? startOfWeek(ref) : startOfMonth(ref)
  const fim = ver === 'semana' ? addDays(inicio, 6) : endOfMonth(ref)
  const dias = eachDayOfInterval({ start: startOfWeek(inicio), end: endOfWeek(fim) })
  const doPeriodo = posts
    .filter(p => diaDe(p) >= iso(inicio) && diaDe(p) <= iso(fim))
    .sort((a, b) => diaDe(a).localeCompare(diaDe(b)))
  const mover = (n: number) => setRef(r => ver === 'semana' ? addWeeks(r, n) : addMonths(startOfMonth(r), n))
  const titulo = ver === 'semana'
    ? `${format(inicio, 'dd/MM')} a ${format(fim, 'dd/MM')}`
    : format(ref, 'MMMM yyyy', { locale: ptBR })

  const linha = (p: any) => {
    const st = status(p)
    return (
      <button key={p.id} onClick={() => onSelect(p)}
        className="w-full text-left flex items-center justify-between gap-3 py-3 border-t border-vinho/10 first:border-0 hover:text-vinho">
        <span className="min-w-0">
          <span className="block font-medium text-sm">{p.titulo}</span>
          <span className="block text-xs text-gray-600">
            {format(parseISO(diaDe(p)), "EEE, dd/MM", { locale: ptBR })} · {TIPO[p.tipo] || p.tipo || 'Post'}
          </span>
        </span>
        <span className={cn('badge flex-shrink-0', st.classe)}>{st.texto}</span>
      </button>
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex gap-2">
          {([['mes', 'Mensal'], ['semana', 'Semanal'], ['lista', 'Lista']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setVer(k)} aria-pressed={ver === k}
              className={cn('px-4 min-h-[40px] rounded-full text-sm font-medium border transition-colors',
                ver === k ? 'bg-vinho text-white border-vinho' : 'border-vinho/25 text-vinho hover:bg-creme')}>{l}</button>
          ))}
        </div>
        <div className="flex items-center gap-1 text-vinho">
          <button onClick={() => mover(-1)} aria-label="Anterior" className="w-10 h-10 rounded-full hover:bg-creme flex items-center justify-center"><ChevronLeft size={18} /></button>
          <span className="text-sm font-semibold min-w-[120px] text-center first-letter:uppercase">{titulo}</span>
          <button onClick={() => mover(1)} aria-label="Próximo" className="w-10 h-10 rounded-full hover:bg-creme flex items-center justify-center"><ChevronRight size={18} /></button>
        </div>
      </div>

      {ver === 'lista' ? (
        <div>{doPeriodo.length ? doPeriodo.map(linha) : <p className="text-sm text-gray-600 py-4">Nenhum post neste mês.</p>}</div>
      ) : (
        <>
          {/* Semana no celular vira lista: sete colunas ficam apertadas demais */}
          {ver === 'semana' && (
            <div className="sm:hidden">{doPeriodo.length ? doPeriodo.map(linha) : <p className="text-sm text-gray-600 py-4">Nenhum post nesta semana.</p>}</div>
          )}
          <div className={cn('grid grid-cols-7 gap-1 sm:gap-1.5', ver === 'semana' && 'hidden sm:grid')}>
            {DIAS.map(d => <div key={d} className="text-xs text-gray-600 text-center">{d}</div>)}
            {dias.map(d => {
              const k = iso(d)
              const ps = posts.filter(p => diaDe(p) === k)
              const fora = ver === 'mes' && !isSameMonth(d, ref)
              return (
                <div key={k} className={cn('rounded-[10px] p-1 sm:p-1.5 min-w-0 bg-offwhite',
                  ver === 'semana' ? 'min-h-[180px]' : 'min-h-[58px] sm:min-h-[84px]',
                  fora && 'opacity-35', k === hoje && 'ring-2 ring-rosa')}>
                  <div className="text-xs text-gray-600">{format(d, 'd')}</div>
                  {ps.map(p => {
                    const st = status(p)
                    return (
                      <button key={p.id} onClick={() => onSelect(p)} title={`${p.titulo} · ${st.texto}`}
                        className={cn('mt-1 w-full rounded-md px-0 sm:px-1 py-0.5 text-left text-[10px] sm:text-[11px] font-medium leading-tight', st.classe)}>
                        <span className="hidden sm:block truncate">{TIPO[p.tipo] || 'Post'}</span>
                        <span className="sm:hidden block text-center text-[9px]">{CURTO[p.tipo] || 'Post'}</span>
                        {ver === 'semana' && <span className="block font-normal line-clamp-3">{p.titulo}</span>}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {[['aprovado', 'Aprovado ou publicado'], ['aguardando_cliente', visao === 'agencia' ? 'Com a cliente' : 'Esperando você'], ['alteracao', 'Em ajuste'], ['design', 'Em produção']].map(([s, l]) => (
              <span key={s} className={cn('badge', statusPraCliente({ status_interno: s }).classe)}>{l}</span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

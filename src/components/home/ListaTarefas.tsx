'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

// O que gravar no banco quando o quadradinho é marcado, e o que gravar se ela desfizer.
export type Acao = {
  tabela: 'tarefas' | 'posts' | 'docs' | 'pagamentos'
  id: string
  feito: Record<string, any>
  volta: Record<string, any>
  aviso: string
} | {
  tabela: 'rotinas_mensais'
  rotina: string
  mes: string
  feito: Record<string, any>
  volta: Record<string, any>
  aviso: string
}

export type ItemLista = {
  key: string
  titulo: string
  quando: string
  area: string
  grupo: 'late' | 'today' | 'week' | 'wait'
  href?: string
  acao?: Acao // sem ação = precisa abrir pra resolver (aparece a seta no lugar do quadradinho)
  cor?: string
}

const CHIP: Record<ItemLista['grupo'], { txt: string; cls: string }> = {
  late: { txt: 'Atrasada', cls: 'red' },
  today: { txt: 'Hoje', cls: 'yel' },
  week: { txt: 'Esta semana', cls: 'gry' },
  wait: { txt: 'Em espera', cls: 'gry' },
}

export default function ListaTarefas({ itens, concluidas, limite = 6 }: { itens: ItemLista[]; concluidas: ItemLista[]; limite?: number }) {
  const supabase = createClient()
  const router = useRouter()
  const [verConcluidas, setVerConcluidas] = useState(false)
  const [verTudo, setVerTudo] = useState(false)
  const [marcados, setMarcados] = useState<string[]>([]) // somem na hora, antes de a página recarregar
  const [feito, setFeito] = useState<{ texto: string; acao: Acao } | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => { setMarcados([]) }, [itens, concluidas])
  useEffect(() => { if (!feito) return; const t = setTimeout(() => setFeito(null), 12000); return () => clearTimeout(t) }, [feito])

  async function gravar(acao: Acao, dados: Record<string, any>) {
    const { data, error } = acao.tabela === 'rotinas_mensais'
      ? await supabase.from('rotinas_mensais').upsert({ rotina: acao.rotina, mes: acao.mes, ...dados }, { onConflict: 'rotina,mes' }).select('mes')
      : await supabase.from(acao.tabela).update(dados).eq('id', acao.id).select('id')
    if (error || !data?.length) throw new Error('Não consegui salvar. Atualize a página e tente de novo.')
  }

  async function marcar(i: ItemLista) {
    if (!i.acao || marcados.includes(i.key)) return
    setErro(''); setMarcados(m => [...m, i.key])
    try {
      await gravar(i.acao, i.acao.feito)
      setFeito({ texto: i.titulo + ': ' + i.acao.aviso, acao: i.acao })
      router.refresh()
    } catch (e: any) { setErro(e.message); setMarcados(m => m.filter(k => k !== i.key)) }
  }

  async function desfazer() {
    if (!feito) return
    const { acao } = feito
    setFeito(null); setErro('')
    try {
      await gravar(acao, acao.volta)
      // O banco limpa a etiqueta da cliente quando o post volta pra aprovação: a segunda gravação devolve ela.
      if (acao.tabela === 'posts') await gravar(acao, acao.volta)
      router.refresh()
    } catch (e: any) { setErro(e.message) }
  }

  const linha = (i: ItemLista, pronto?: boolean) => {
    const saindo = marcados.includes(i.key)
    const riscado = pronto ? !saindo : saindo
    const texto = (
      <>
        <span style={{ display: 'block', fontWeight: 500, ...(riscado ? { textDecoration: 'line-through', color: '#6B4A52' } : {}) }}>{i.titulo}</span>
        <span style={{ display: 'block', fontSize: 13, color: '#6B4A52' }}>{i.quando} · {i.area}</span>
      </>
    )
    return (
      <div key={i.key} className="hm-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          {i.acao ? (
            <button className="hm-chk" disabled={saindo} onClick={() => marcar(i)}
              aria-label={(pronto ? 'Reabrir: ' : 'Marcar como feito: ') + i.titulo} title={pronto ? 'Reabrir' : 'Marcar como feito'}>
              {riscado ? '✓' : ''}
            </button>
          ) : (
            <Link href={i.href || '#'} aria-label={'Abrir: ' + i.titulo} title="Abrir pra resolver"
              style={{ width: 26, flex: 'none', textAlign: 'center', textDecoration: 'none', fontSize: 18 }}>→</Link>
          )}
          {i.href ? <Link href={i.href} style={{ minWidth: 0, textDecoration: 'none', color: 'inherit' }}>{texto}</Link> : <div style={{ minWidth: 0 }}>{texto}</div>}
        </div>
        <span className={'hm-chip ' + (riscado ? 'grn' : CHIP[i.grupo].cls)}>{riscado ? 'Feito' : CHIP[i.grupo].txt}</span>
      </div>
    )
  }

  return (
    <div>
      {feito && (
        <p role="status" style={{ background: '#D7E9C5', color: '#2E5314', borderRadius: 12, padding: '10px 14px', margin: '0 0 10px', fontSize: 14 }}>
          {feito.texto} <button onClick={desfazer} style={{ background: 'none', border: 0, padding: '4px 6px', font: 'inherit', fontWeight: 700, color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>Desfazer</button>
        </p>
      )}
      {erro && <p role="alert" style={{ background: '#F8D7D3', color: '#8A1F1F', borderRadius: 12, padding: '10px 14px', margin: '0 0 10px', fontSize: 14 }}>{erro}</p>}

      {itens.length === 0 && <p className="hm-sub" style={{ margin: 0 }}>Nada pendente. Tudo em dia.</p>}
      {(verTudo ? itens : itens.slice(0, limite)).map(i => linha(i))}

      <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {itens.length > limite && (
          <button className="hm-tabbtn" style={{ background: '#5A1A2B', color: '#F1E6D2', borderColor: '#5A1A2B', fontSize: 13 }}
            onClick={() => setVerTudo(v => !v)}>
            {verTudo ? 'Mostrar menos' : 'Ver tudo (' + itens.length + ')'}
          </button>
        )}
        <button className="hm-tabbtn" style={{ background: 'transparent', color: '#6B4A52', fontSize: 13 }}
          onClick={() => setVerConcluidas(v => !v)}>
          {verConcluidas ? 'Esconder concluídas' : 'Ver concluídas'} ({concluidas.length})
        </button>
      </div>
      {verConcluidas && concluidas.map(i => linha(i, true))}
    </div>
  )
}

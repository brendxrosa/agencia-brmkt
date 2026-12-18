'use client'

// Anotar rápido: escreve ou fala, escolhe o cliente (ou deixa a plataforma achar pelo nome) e o prazo.
// Vira uma linha em `tarefas` e aparece em "O que tem que fazer".
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { format, addDays } from 'date-fns'

export type ClienteCaptura = { id: string; nome: string; cor?: string | null }

const hojeBahia = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bahia' })
const curto = (n: string) => n.replace(/^Cl[ií]nica\s+/i, '').trim().split(' ')[0]
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// "Colibri: mandar a arte" ou "mandar a arte pra Colibri" -> acha a Colibri.
export function acharCliente(texto: string, clientes: ClienteCaptura[]) {
  const t = semAcento(texto)
  return clientes.find(c => {
    const palavras = [curto(c.nome), c.nome.trim()].map(semAcento).filter(p => p.length >= 3)
    return palavras.some(p => new RegExp('(^|[^a-z])' + p + '([^a-z]|$)').test(t))
  })
}

type Prazo = 'hoje' | 'amanha' | 'sem'

export default function CapturaRapida({
  clientes, textoInicial = '', salvarSozinho = false, grande = false, aoSalvar,
}: {
  clientes: ClienteCaptura[]
  textoInicial?: string
  salvarSozinho?: boolean
  grande?: boolean
  aoSalvar?: () => void
}) {
  const supabase = createClient()
  const router = useRouter()
  const [texto, setTexto] = useState(textoInicial)
  const [clienteId, setClienteId] = useState<string | null | undefined>(undefined) // undefined = deixar a plataforma achar
  const [prazo, setPrazo] = useState<Prazo>('hoje')
  const [ouvindo, setOuvindo] = useState(false)
  const [temVoz, setTemVoz] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [aviso, setAviso] = useState('')
  const rec = useRef<any>(null)
  const jaSalvou = useRef(false)

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    setTemVoz(!!SR)
  }, [])

  const achado = clienteId === undefined && texto ? acharCliente(texto, clientes) : undefined
  const escolhido = clienteId === undefined ? (achado?.id ?? null) : clienteId

  async function salvar(txt = texto) {
    const titulo = txt.trim()
    if (!titulo || salvando) return
    setSalvando(true)
    setAviso('')
    const cid = clienteId === undefined ? (acharCliente(titulo, clientes)?.id ?? null) : clienteId
    const hoje = hojeBahia()
    const data = prazo === 'hoje' ? hoje : prazo === 'amanha' ? format(addDays(new Date(hoje + 'T12:00:00'), 1), 'yyyy-MM-dd') : null
    const { error } = await supabase.from('tarefas').insert({
      titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
      cliente_id: cid, prazo: data, status: 'pendente', prioridade: 'media',
    })
    setSalvando(false)
    if (error) { setAviso('Não salvou: ' + error.message); return }
    const nomeCli = clientes.find(c => c.id === cid)?.nome
    setAviso('Anotado' + (nomeCli ? ' para ' + curto(nomeCli) : '') + (data ? (prazo === 'hoje' ? ', para hoje.' : ', para amanhã.') : ', sem prazo.'))
    setTexto('')
    setClienteId(undefined)
    router.refresh()
    aoSalvar?.()
  }

  // Veio do atalho do iPhone já com o texto ditado: salva uma vez só.
  useEffect(() => {
    if (salvarSozinho && textoInicial && !jaSalvou.current) { jaSalvou.current = true; salvar(textoInicial) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function falar() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) return
    if (ouvindo) { rec.current?.stop(); return }
    const r = new SR()
    r.lang = 'pt-BR'
    r.interimResults = true
    r.continuous = false
    const antes = texto ? texto.trim() + ' ' : ''
    r.onresult = (e: any) => {
      let frase = ''
      for (let i = 0; i < e.results.length; i++) frase += e.results[i][0].transcript
      setTexto(antes + frase)
    }
    r.onend = () => setOuvindo(false)
    r.onerror = () => { setOuvindo(false); setAviso('Não deu pra ouvir. Use o microfone do teclado.') }
    rec.current = r
    setOuvindo(true)
    r.start()
  }

  const chip = (ativo: boolean, cor?: string | null) => ({
    padding: '8px 14px', borderRadius: 999, fontSize: 14, minHeight: 40, cursor: 'pointer', fontFamily: 'inherit',
    border: '1px solid ' + (ativo ? (cor || '#5A1A2B') : '#D9C7A6'),
    background: ativo ? (cor || '#5A1A2B') : '#fff', color: ativo ? '#fff' : '#2B1218',
  })

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'stretch' }}>
        <textarea
          value={texto} onChange={e => setTexto(e.target.value)} rows={grande ? 3 : 1} autoFocus={grande}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); salvar() } }}
          placeholder={grande ? 'Fala ou escreve. Ex.: "Colibri, mandar o roteiro do reels"' : 'Anotar uma tarefa…'}
          style={{ flex: '1 1 260px', minWidth: 0, minHeight: 48, resize: 'none', borderRadius: 14, border: '1px solid #D9C7A6', padding: '12px 14px', fontSize: grande ? 18 : 16, fontFamily: 'inherit', background: '#fff', color: '#2B1218' }}
        />
        {temVoz && (
          <button type="button" onClick={falar} aria-label={ouvindo ? 'Parar de ouvir' : 'Falar'}
            style={{ width: 52, minHeight: 48, borderRadius: 14, border: 0, cursor: 'pointer', fontSize: 22, background: ouvindo ? '#B0546E' : '#F5CFC8', color: ouvindo ? '#fff' : '#5A1A2B' }}>
            {ouvindo ? '■' : '🎙'}
          </button>
        )}
        <button type="button" onClick={() => salvar()} disabled={!texto.trim() || salvando}
          style={{ flex: '1 0 90px', minHeight: 48, padding: '0 18px', borderRadius: 14, border: 0, cursor: 'pointer', fontWeight: 700, fontSize: 15, fontFamily: 'inherit', background: '#D4F25A', color: '#2B3A00', opacity: !texto.trim() || salvando ? 0.5 : 1 }}>
          {salvando ? '…' : 'Anotar'}
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        <button type="button" style={chip(clienteId === null)} onClick={() => setClienteId(clienteId === null ? undefined : null)}>BR MKT</button>
        {clientes.map(c => (
          <button key={c.id} type="button" style={chip(escolhido === c.id, c.cor)} onClick={() => setClienteId(clienteId === c.id ? undefined : c.id)}>
            {curto(c.nome)}
          </button>
        ))}
        <span style={{ width: 8 }} />
        {([['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['sem', 'Sem prazo']] as const).map(([v, t]) => (
          <button key={v} type="button" style={chip(prazo === v, '#4F5A2B')} onClick={() => setPrazo(v)}>{t}</button>
        ))}
      </div>
      <p style={{ fontSize: 13, color: '#6B4A52', margin: '8px 0 0' }}>
        {aviso || (achado ? 'Vai para ' + curto(achado.nome) + ' (achei pelo nome).' : !temVoz ? 'Pra falar, toque no microfone do teclado do celular.' : 'Diga o nome do cliente na frase que eu acho sozinha.')}
      </p>
    </div>
  )
}

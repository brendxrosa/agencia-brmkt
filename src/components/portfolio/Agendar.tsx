'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ABRE, ANTECEDENCIA_H, FECHA, HORA_EXTRA, MAX_EXTRAS, MESES_A_FRENTE, SERVICOS, WHATSAPP, cabe, calcular, diaBonito, emSalvador, instante, reais, servicoPorId } from '@/lib/portfolio'

type Mes = { conectada: boolean; ocupadas: Record<string, number[]> } | 'erro'
const p2 = (n: number) => String(n).padStart(2, '0')
const HORAS = Array.from({ length: FECHA - ABRE }, (_, i) => ABRE + i)
const campo = 'w-full min-h-[48px] rounded-[14px] border border-vinho/30 bg-papel px-4 py-3 text-[16px] text-tinta font-body focus:outline focus:outline-2 focus:outline-vinho'
const passo = 'font-display text-[32px] leading-none text-vinho m-0 mb-5'

export default function Agendar({ visivel, servicoId, setServicoId, verRegras }: { visivel: boolean; servicoId: string; setServicoId: (s: string) => void; verRegras: () => void }) {
  const router = useRouter()
  const [extras, setExtras] = useState(0)
  const [hoje, setHoje] = useState('')
  const [desloc, setDesloc] = useState(0)
  const [meses, setMeses] = useState<Record<string, Mes>>({})
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState<number | null>(null)
  const [f, setF] = useState({ nome: '', telefone: '', local: '', observacoes: '', site: '' })
  const [pagamento, setPagamento] = useState<'sinal' | 'integral'>('sinal')
  const [aceite, setAceite] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  const servico = servicoPorId(servicoId)!
  const conta = calcular(servico, extras)

  useEffect(() => { setHoje(emSalvador(new Date()).dia) }, [])
  const base = useMemo(() => {
    if (!hoje) return null
    const [a, m] = hoje.split('-').map(Number)
    const d = new Date(a, m - 1 + desloc, 1)
    return { ano: d.getFullYear(), mes: d.getMonth(), chave: `${d.getFullYear()}-${p2(d.getMonth() + 1)}`, vazios: d.getDay(), dias: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), nome: d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) }
  }, [hoje, desloc])

  async function carregar(chave: string) {
    let r: Mes = 'erro'
    try { const res = await fetch('/api/agendamentos?mes=' + chave, { cache: 'no-store' }); if (res.ok) r = await res.json() } catch {}
    setMeses(m => ({ ...m, [chave]: r }))
  }
  useEffect(() => {
    if (visivel && base && !meses[base.chave]) carregar(base.chave)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, base])

  const mesAtual = base ? meses[base.chave] : undefined
  const pronto = !!mesAtual && mesAtual !== 'erro'
  const ocupadasDe = (d: string) => { const m = meses[d.slice(0, 7)]; return m && m !== 'erro' ? m.ocupadas[d] || [] : [] }
  const cedo = (d: string, h: number) => instante(d, h).getTime() < Date.now() + ANTECEDENCIA_H * 3600000
  const serve = (d: string, h: number) => !cedo(d, h) && cabe(ocupadasDe(d), h, conta.horas)
  const horaValida = !!dia && hora !== null && serve(dia, hora)

  function escolherServico(id: string) { setServicoId(id) }

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    if (!horaValida) { setErro('Escolha um dia e um horário livre.'); return }
    setEnviando(true); setErro('')
    try {
      const res = await fetch('/api/agendamentos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, servico: servicoId, extras, dia, hora, pagamento, aceite }) })
      const r = await res.json()
      if (res.ok) { router.push('/brenda-rosa/pedido/' + r.codigo); return }
      setErro(r.error || 'Não consegui enviar agora.')
      if (res.status === 409) { setHora(null); carregar(dia.slice(0, 7)) }
    } catch { setErro('Sem conexão. Confira a internet e tente de novo.') }
    setEnviando(false)
  }

  const muda = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const redondo = 'w-12 h-12 rounded-full border border-vinho/40 bg-transparent text-vinho text-[24px] leading-none cursor-pointer disabled:opacity-30 disabled:cursor-default hover:bg-rosa-pale'

  return (
    <form onSubmit={enviar} className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_360px] gap-10 lg:gap-16 items-start">
      <div className="space-y-12 min-w-0">
        <fieldset className="border-0 p-0 m-0 min-w-0">
          <legend className={passo + ' p-0'}>O que você precisa?</legend>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {SERVICOS.map(s => (
              <label key={s.id} className={'flex items-center justify-between gap-3 rounded-[16px] border px-4 py-3.5 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-vinho ' + (s.id === servicoId ? 'bg-vinho text-offwhite border-vinho' : 'bg-papel border-vinho/20 hover:border-vinho')}>
                <input type="radio" name="servico" className="sr-only" checked={s.id === servicoId} onChange={() => escolherServico(s.id)} />
                <span><span className="block font-semibold leading-snug">{s.nome}</span><span className="block text-[14px] opacity-80">{s.detalhe}</span></span>
                <span className="font-display text-[23px] whitespace-nowrap">{reais(s.preco).replace(',00', '')}</span>
              </label>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-4">
              <button type="button" aria-label="Menos uma hora" className={redondo} disabled={extras === 0} onClick={() => setExtras(extras - 1)}>−</button>
              <span aria-live="polite" className="font-display text-[32px] min-w-[104px] text-center">{conta.horas} horas</span>
              <button type="button" aria-label="Mais uma hora" className={redondo} disabled={extras === MAX_EXTRAS} onClick={() => setExtras(extras + 1)}>+</button>
            </div>
            <span className="text-[15px]">Cada hora além das {servico.horas} soma {reais(HORA_EXTRA)}.</span>
          </div>
          {servicoId === 'combo-mes' && <p className="mt-4 mb-0 text-[15px]">Escolha a data da primeira produção. As outras três a gente combina depois.</p>}
        </fieldset>

        <section aria-label="Dia e horário">
          <h2 className={passo}>Quando?</h2>
          {base && (
            <div className="grid md:grid-cols-2 gap-8">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <button type="button" aria-label="Mês anterior" className={redondo} disabled={desloc === 0} onClick={() => setDesloc(desloc - 1)}>‹</button>
                  <strong className="text-[17px] text-vinho first-letter:uppercase">{base.nome}</strong>
                  <button type="button" aria-label="Próximo mês" className={redondo} disabled={desloc >= MESES_A_FRENTE} onClick={() => setDesloc(desloc + 1)}>›</button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(d => <span key={d} className="text-[13px] py-1">{d}</span>)}
                  {Array.from({ length: base.vazios }, (_, i) => <span key={'v' + i} />)}
                  {Array.from({ length: base.dias }, (_, i) => {
                    const d = `${base.chave}-${p2(i + 1)}`
                    const livre = pronto && HORAS.some(h => serve(d, h))
                    return (
                      <button key={d} type="button" disabled={!livre} aria-pressed={d === dia} aria-label={diaBonito(d) + (livre ? '' : ', sem horário')} onClick={() => { setDia(d); setHora(null) }}
                        className={'aspect-square min-h-[42px] w-full rounded-full border-0 text-[16px] ' + (d === dia ? 'bg-vinho text-offwhite font-semibold' : livre ? 'bg-papel text-vinho font-semibold cursor-pointer hover:bg-rosa-pale' : 'bg-transparent text-tinta/40 line-through')}>
                        {i + 1}
                      </button>
                    )
                  })}
                </div>
                {!mesAtual && <p role="status" className="text-[15px]">Abrindo a agenda…</p>}
              </div>

              <div>
                {mesAtual === 'erro' ? (
                  <div role="alert" className="bg-rosa-pale rounded-[18px] p-5">
                    <p className="m-0">A agenda não abriu agora.</p>
                    <div className="flex flex-wrap gap-4 mt-3">
                      <button type="button" className="min-h-[44px] px-5 rounded-full bg-vinho text-offwhite border-0 cursor-pointer" onClick={() => { setMeses(m => { const n = { ...m }; delete n[base.chave]; return n }); carregar(base.chave) }}>Tentar de novo</button>
                      <a className="text-vinho py-2.5" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>
                    </div>
                  </div>
                ) : !dia ? <p className="m-0 md:pt-14 text-[17px] max-w-[30ch]">Toque em um dia para ver os horários. Os riscados não têm vaga para {conta.horas} horas.</p> : (
                  <>
                    <p className="font-semibold text-vinho text-[17px] mt-0 mb-1 first-letter:uppercase">{diaBonito(dia)}</p>
                    <p className="text-[15px] mt-0 mb-3">A que horas começa?</p>
                    <div className="grid grid-cols-3 gap-2">
                      {HORAS.map(h => {
                        const ocupado = ocupadasDe(dia).indexOf(h) >= 0
                        const ok = serve(dia, h)
                        const dentro = horaValida && hora !== null && h >= hora && h < hora + conta.horas
                        return (
                          <button key={h} type="button" disabled={!ok} aria-pressed={hora === h} onClick={() => { setHora(h); setErro('') }}
                            className={'min-h-[56px] rounded-[14px] border-0 leading-tight ' + (hora === h && horaValida ? 'bg-vinho text-offwhite' : dentro ? 'bg-rosa-pale text-vinho' : ok ? 'bg-papel text-vinho cursor-pointer hover:bg-rosa-pale' : 'bg-transparent text-tinta/55')}>
                            <span className={'block text-[17px] font-semibold ' + (ocupado ? 'line-through' : '')}>{h}h</span>
                            <span className="block text-[13px]">{hora === h && horaValida ? 'início' : dentro ? 'reservado' : ocupado ? 'ocupado' : ok ? 'livre' : 'não cabe'}</span>
                          </button>
                        )
                      })}
                    </div>
                  </>
                )}
                {pronto && mesAtual && !mesAtual.conectada && <p className="text-[15px] bg-rosa-pale rounded-[14px] px-4 py-3">Minha agenda está sem sincronizar neste momento. Pode pedir o horário que eu confirmo se está livre.</p>}
              </div>
            </div>
          )}
        </section>

        <section>
          <h2 className={passo}>Seus dados</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">Nome<input id="nome" required minLength={3} maxLength={120} autoComplete="name" className={campo + ' mt-1'} value={f.nome} onChange={muda('nome')} /></label>
            <label className="block">Telefone com DDD<input id="telefone" required type="tel" inputMode="tel" maxLength={20} autoComplete="tel" className={campo + ' mt-1'} value={f.telefone} onChange={muda('telefone')} /></label>
            <label className="block sm:col-span-2">Endereço do trabalho<input id="local" required minLength={5} maxLength={300} autoComplete="street-address" className={campo + ' mt-1'} value={f.local} onChange={muda('local')} /></label>
            <label className="block sm:col-span-2">Algo que eu precise saber? (opcional)<textarea id="observacoes" rows={3} maxLength={1000} className={campo + ' mt-1'} value={f.observacoes} onChange={muda('observacoes')} /></label>
            <input name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={f.site} onChange={muda('site')} />
          </div>
        </section>
      </div>

      <aside className="lg:sticky lg:top-24 bg-vinho text-offwhite rounded-[28px] p-6 sm:p-7">
        <p className="font-display text-[29px] leading-tight m-0">{servico.nome}</p>
        <p className="mt-2 mb-0">{conta.horas} horas</p>
        <p className="m-0">{horaValida ? `${diaBonito(dia)}, das ${hora}h às ${hora! + conta.horas}h` : 'Escolha o dia e o horário'}</p>
        <div className="flex items-baseline justify-between gap-3 border-t border-offwhite/25 mt-5 pt-4"><span>Total</span><span className="font-display text-[42px] leading-none">{reais(conta.total)}</span></div>
        <fieldset className="border-0 p-0 mt-5 mb-0 min-w-0">
          <legend className="p-0 mb-2">Pagar por Pix</legend>
          <div className="grid grid-cols-2 gap-2">
            {([['sinal', 'Sinal de 30%', conta.sinal], ['integral', 'Valor total', conta.total]] as const).map(([id, nome, v]) => (
              <label key={id} className={'rounded-[14px] border px-3 py-3 cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 ' + (pagamento === id ? 'bg-rosa-pale text-vinho border-rosa-pale' : 'border-offwhite/40')}>
                <input type="radio" name="pagamento" className="sr-only" checked={pagamento === id} onChange={() => setPagamento(id)} />
                <span className="block text-[14px]">{nome}</span><span className="block font-semibold">{reais(v)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-start gap-3 mt-5 text-[15px] cursor-pointer">
          <input id="aceite" type="checkbox" required checked={aceite} onChange={e => setAceite(e.target.checked)} className="mt-0.5 w-5 h-5 flex-none accent-[#D4F25A]" />
          <span>Li os combinados: o sinal dá direito a uma remarcação, e na segunda é cobrado de novo.</span>
        </label>
        <button type="button" onClick={verRegras} className="bg-transparent border-0 p-0 min-h-[44px] text-offwhite underline underline-offset-4 cursor-pointer text-[15px]">Ver todos os combinados</button>
        {erro && <p role="alert" className="bg-rosa-pale text-vinho rounded-[12px] px-4 py-3 my-2">{erro}</p>}
        <button type="submit" disabled={enviando} className="w-full min-h-[52px] mt-2 rounded-full bg-lima text-[#2B3A00] font-semibold text-[17px] border-0 cursor-pointer disabled:opacity-60">{enviando ? 'Enviando…' : 'Enviar pedido'}</button>
        <p className="text-[14px] mt-3 mb-0 opacity-90">A chave Pix aparece em seguida. Seus dados são usados só para este agendamento.</p>
      </aside>
    </form>
  )
}

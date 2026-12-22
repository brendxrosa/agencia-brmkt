'use client'
import { useEffect, useState } from 'react'
import Pix from '@/components/portfolio/Pix'
import { WHATSAPP, diaBonito, emSalvador } from '@/lib/portfolio'

type Pedido = { nome: string; servico_nome: string; horas: number; inicio: string; valor_total: number; valor_sinal: number; forma_pagamento: string; pagamento_status: string; status: 'pendente' | 'aprovado' | 'recusado' }
const TEXTO = {
  pendente: ['Pedido enviado', 'Vou conferir e te aviso no telefone que você deixou. Esta página também mostra a resposta: guarde o link.'],
  aprovado: ['Agendamento confirmado', 'Está na minha agenda. Até lá!'],
  recusado: ['Não consigo nesse horário', 'Me chama no WhatsApp para a gente achar outra data.'],
}

export default function Acompanhar({ codigo }: { codigo: string }) {
  const [p, setP] = useState<Pedido | null>(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    let vivo = true
    const ler = async () => {
      try {
        const res = await fetch('/api/agendamentos/pedido/' + encodeURIComponent(codigo), { cache: 'no-store' })
        const r = await res.json()
        if (!vivo) return
        if (res.ok) { setP(r); setErro('') } else setErro(r.error)
      } catch { if (vivo) setErro('Sem conexão. Tente atualizar a página.') }
    }
    ler()
    const t = setInterval(ler, 30000)
    return () => { vivo = false; clearInterval(t) }
  }, [codigo])

  const quando = p && emSalvador(new Date(p.inicio))
  const integral = p?.forma_pagamento === 'integral'
  const zap = p && quando ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Oi, Brenda! Fiz um pedido pelo site: ${p.servico_nome}, ${diaBonito(quando.dia)} às ${quando.hora}h. Segue o comprovante do Pix.`)}` : `https://wa.me/${WHATSAPP}`

  return (
    <div className="min-h-screen bg-offwhite text-tinta font-body">
      <header className="bg-vinho"><a href="/brenda-rosa" className="block max-w-[720px] mx-auto px-5 py-4 font-display text-[26px] text-offwhite no-underline">Brenda Rosa</a></header>
      <main className="max-w-[720px] mx-auto px-5 py-10 sm:py-14">
        {!p ? <p role="status" className="text-[18px]">{erro || 'Abrindo seu pedido…'}</p> : (
          <>
            <h1 className="font-display text-[46px] sm:text-[60px] leading-[1] text-vinho m-0">{TEXTO[p.status][0]}</h1>
            <p className="text-[18px] mt-4 mb-7 max-w-[52ch]">{p.nome}, {TEXTO[p.status][1].charAt(0).toLowerCase() + TEXTO[p.status][1].slice(1)}</p>
            <div className="border-y border-vinho/25 py-5 mb-7">
              <p className="font-display text-[30px] leading-tight text-vinho m-0">{p.servico_nome}</p>
              <p className="m-0 mt-1 text-[17px]">{quando && `${diaBonito(quando.dia)}, das ${quando.hora}h às ${quando.hora + p.horas}h`}</p>
            </div>
            {p.status !== 'recusado' && (p.pagamento_status === 'aguardando' ? (
              <>
                <Pix valor={integral ? p.valor_total : p.valor_sinal} rotulo={integral ? 'Valor total' : 'Sinal de 30%'} />
                <p className="mt-5">Após realizar o pagamento, gentileza enviar o comprovante <a className="text-vinho font-semibold" href={zap} target="_blank" rel="noreferrer">via WhatsApp</a>. Obrigada!</p>
              </>
            ) : <p className="bg-rosa-pale rounded-[18px] px-5 py-4 text-vinho font-semibold">{p.pagamento_status === 'integral' ? 'Pagamento total recebido.' : 'Sinal recebido.'}</p>)}
            {p.status === 'recusado' && <a className="inline-flex items-center min-h-[48px] px-7 rounded-full bg-vinho text-offwhite no-underline" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Chamar no WhatsApp</a>}
          </>
        )}
      </main>
    </div>
  )
}
